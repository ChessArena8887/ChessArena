const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { Chess } = require('chess.js');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

const rooms = new Map();
const finishedRooms = new Map(); // Stores ended matches briefly for instant Rematch
const waitingQueues = { 60: [], 180: [], 600: [] };
const lastChatBySocket = new Map();
const chatOffensesByUser = new Map();

const BLOCKED_TERMS = [
  'kys',
  'kill yourself',
  'restrictedslur1',
  'restrictedslur2',
];

const LINK_PATTERN = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i;

const MASKED_WORDS = [
  'fuck', 'fucking', 'fucker', 'shit', 'shitty', 'bitch', 'asshole',
  'bastard', 'dick', 'pussy', 'cunt', 'whore', 'slut', 'stfu', 'bullshit',
];

function normalizeLeetspeak(str) {
  return str
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/(.)\1{2,}/g, '$1$1');
}

function filterChatMessage(rawText) {
  const clean = String(rawText || '').trim().slice(0, 180);
  if (!clean) return { blocked: true, violation: false, reason: 'Empty message.' };

  if (LINK_PATTERN.test(clean)) {
    return {
      blocked: true,
      violation: true,
      category: 'Unauthorized Link Spam',
      reason: 'Message blocked by ChessArena Chat Filter (external links are not allowed).',
    };
  }

  const normalized = normalizeLeetspeak(clean);
  for (const term of BLOCKED_TERMS) {
    const pattern = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (pattern.test(clean) || pattern.test(normalized)) {
      return {
        blocked: true,
        violation: true,
        category: 'Severe Harassment / Restricted Language',
        reason: 'Message blocked by ChessArena Chat Filter (keep chat respectful).',
      };
    }
  }

  let censored = clean;
  let hadProfanity = false;
  for (const word of MASKED_WORDS) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    if (regex.test(censored)) {
      hadProfanity = true;
      censored = censored.replace(regex, (m) => '*'.repeat(m.length));
    }
  }

  return {
    blocked: false,
    violation: hadProfanity,
    category: hadProfanity ? 'Repeated Profanity / Toxicity' : null,
    text: censored,
  };
}

function removeFromQueues(socketId) {
  for (const tc of Object.keys(waitingQueues)) {
    waitingQueues[tc] = waitingQueues[tc].filter((entry) => entry.socket.id !== socketId);
  }
}

function buildPlayerMeta(payload = {}, fallbackName = 'Player') {
  return {
    userId: payload.userId || null,
    username: payload.username || fallbackName,
    avatar_url: payload.avatar_url || '♟',
    country: payload.country || '🇺🇸',
    role: payload.role || 'player',
    elo: Number(payload.elo) || 800,
  };
}

function archiveRoomForRematch(roomId, room) {
  if (!room) return;
  finishedRooms.set(roomId, {
    timeControl: room.timeControl,
    players: room.players,
    rematchOfferedBy: null,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
}

function createMatchRoom(roomId, whiteEntry, blackEntry, tc) {
  const chess = new Chess();
  const room = {
    id: roomId,
    chess,
    timeControl: tc,
    time: { w: tc, b: tc },
    chatLog: [],
    pendingDrawFrom: null,
    players: {
      w: { socketId: whiteEntry.socket.id, ...whiteEntry.meta },
      b: { socketId: blackEntry.socket.id, ...blackEntry.meta },
    },
    interval: null,
  };

  rooms.set(roomId, room);
  whiteEntry.socket.join(roomId);
  blackEntry.socket.join(roomId);

  whiteEntry.socket.emit('matchStarted', {
    roomId,
    color: 'w',
    fen: chess.fen(),
    time: room.time,
    opponentElo: blackEntry.meta.elo,
    opponentProfile: blackEntry.meta,
  });

  blackEntry.socket.emit('matchStarted', {
    roomId,
    color: 'b',
    fen: chess.fen(),
    time: room.time,
    opponentElo: whiteEntry.meta.elo,
    opponentProfile: whiteEntry.meta,
  });

  room.interval = setInterval(() => {
    if (!rooms.has(roomId)) return;
    if (chess.history().length === 0) return;

    const turn = chess.turn();
    room.time[turn] = Math.max(0, room.time[turn] - 1);
    io.to(roomId).emit('clockUpdate', room.time);

    if (room.time[turn] === 0) {
      const winner = turn === 'w' ? 'b' : 'w';
      io.to(roomId).emit('matchResult', {
        winner,
        elos: { w: room.players.w.elo, b: room.players.b.elo },
      });
      io.to(roomId).emit('gameOver', `Time out! ${winner === 'w' ? 'White' : 'Black'} wins!`);
      clearInterval(room.interval);
      archiveRoomForRematch(roomId, room);
      rooms.delete(roomId);
    }
  }, 1000);
}

function handlePlayerForfeitOrAbort(roomId, quittingSide, reasonPrefix) {
  const room = rooms.get(roomId);
  if (!room) return;

  const movesPlayed = room.chess.history().length;
  if (movesPlayed === 0) {
    io.to(roomId).emit('gameAborted', `${quittingSide === 'w' ? 'White' : 'Black'} aborted the game before the first move.`);
  } else {
    const winner = quittingSide === 'w' ? 'b' : 'w';
    io.to(roomId).emit('matchResult', {
      winner,
      elos: { w: room.players.w.elo, b: room.players.b.elo },
    });
    io.to(roomId).emit('gameOver', `${reasonPrefix} ${winner === 'w' ? 'White' : 'Black'} wins!`);
  }

  clearInterval(room.interval);
  archiveRoomForRematch(roomId, room);
  rooms.delete(roomId);
}

io.on('connection', (socket) => {
  socket.on('findRandom', (payload = {}) => {
    removeFromQueues(socket.id);
    const tc = [60, 180, 600].includes(payload.timeControl) ? payload.timeControl : 180;
    const meta = buildPlayerMeta(payload, 'Player');

    const queue = waitingQueues[tc];
    if (queue.length > 0) {
      const opponent = queue.shift();
      const roomId = `match_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const whiteFirst = Math.random() < 0.5;
      if (whiteFirst) {
        createMatchRoom(roomId, { socket, meta }, opponent, tc);
      } else {
        createMatchRoom(roomId, opponent, { socket, meta }, tc);
      }
    } else {
      queue.push({ socket, meta });
      socket.emit('searching');
    }
  });

  socket.on('resetChatStrikes', ({ userId }) => { if (userId) chatOffensesByUser.delete(userId); });

  socket.on('cancelRandom', () => {
    removeFromQueues(socket.id);
  });

  socket.on('joinRoom', (payload = {}) => {
    const roomId = (payload.roomId || '').trim();
    if (!roomId) return;
    const tc = [60, 180, 600].includes(payload.timeControl) ? payload.timeControl : 180;
    const meta = buildPlayerMeta(payload, 'Friend');

    const existing = rooms.get(roomId);
    if (existing && existing.players.w && existing.players.b) {
      socket.emit('roomFull');
      return;
    }

    const waitKey = `private_${roomId}`;
    if (!waitingQueues[waitKey]) waitingQueues[waitKey] = [];
    waitingQueues[waitKey] = waitingQueues[waitKey].filter((e) => e.socket.id !== socket.id);

    if (waitingQueues[waitKey].length > 0) {
      const host = waitingQueues[waitKey].shift();
      delete waitingQueues[waitKey];
      createMatchRoom(roomId, host, { socket, meta }, tc);
    } else {
      waitingQueues[waitKey].push({ socket, meta });
      socket.emit('searching');
    }
  });

  socket.on('makeMove', ({ roomId, move }) => {
    const room = rooms.get(roomId);
    if (!room) return;
    const turn = room.chess.turn();
    if (room.players[turn]?.socketId !== socket.id) return;

    try {
      const result = room.chess.move(move);
      if (!result) return;
      room.pendingDrawFrom = null;
      io.to(roomId).emit('drawCleared');
      io.to(roomId).emit('boardState', room.chess.fen());

      if (room.chess.isGameOver()) {
        const winner = room.chess.isCheckmate() ? turn : 'draw';
        io.to(roomId).emit('matchResult', {
          winner,
          elos: { w: room.players.w.elo, b: room.players.b.elo },
        });
        const msg = room.chess.isCheckmate()
          ? `Checkmate! ${turn === 'w' ? 'White' : 'Black'} wins!`
          : 'Draw!';
        io.to(roomId).emit('gameOver', msg);
        clearInterval(room.interval);
        archiveRoomForRematch(roomId, room);
        rooms.delete(roomId);
      }
    } catch (e) {}
  });

  // --- DRAW OFFER & RESPONSE ---
  socket.on('offerDraw', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room || room.chess.history().length === 0) return;
    const senderSide = room.players.w.socketId === socket.id ? 'w' : room.players.b.socketId === socket.id ? 'b' : null;
    if (!senderSide || room.pendingDrawFrom === senderSide) return;

    room.pendingDrawFrom = senderSide;
    const oppSide = senderSide === 'w' ? 'b' : 'w';
    io.to(room.players[oppSide].socketId).emit('drawOffered', { fromSide: senderSide });
  });

  socket.on('respondDraw', ({ roomId, accept }) => {
    const room = rooms.get(roomId);
    if (!room || !room.pendingDrawFrom) return;
    const responderSide = room.players.w.socketId === socket.id ? 'w' : room.players.b.socketId === socket.id ? 'b' : null;
    if (!responderSide || responderSide === room.pendingDrawFrom) return;

    room.pendingDrawFrom = null;
    io.to(roomId).emit('drawCleared');

    if (accept) {
      io.to(roomId).emit('matchResult', {
        winner: 'draw',
        elos: { w: room.players.w.elo, b: room.players.b.elo },
      });
      io.to(roomId).emit('gameOver', 'Draw agreed by mutual consent!');
      clearInterval(room.interval);
      archiveRoomForRematch(roomId, room);
      rooms.delete(roomId);
    } else {
      const offererSide = responderSide === 'w' ? 'b' : 'w';
      io.to(room.players[offererSide].socketId).emit('drawDeclined');
    }
  });

  // --- INSTANT REMATCH (SWAPS COLORS) ---
  socket.on('requestRematch', ({ roomId }) => {
    const archived = finishedRooms.get(roomId);
    if (!archived) {
      socket.emit('rematchUnavailable');
      return;
    }
    const senderSide = archived.players.w.socketId === socket.id ? 'w' : archived.players.b.socketId === socket.id ? 'b' : null;
    if (!senderSide) return;

    const oppSide = senderSide === 'w' ? 'b' : 'w';
    // If opponent already requested rematch, start immediately!
    if (archived.rematchOfferedBy === oppSide) {
      finishedRooms.delete(roomId);
      const wSock = io.sockets.sockets.get(archived.players.b.socketId);
      const bSock = io.sockets.sockets.get(archived.players.w.socketId);
      if (wSock && bSock) {
        const newRoomId = `rematch_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        createMatchRoom(
          newRoomId,
          { socket: wSock, meta: archived.players.b },
          { socket: bSock, meta: archived.players.w },
          archived.timeControl
        );
      } else {
        socket.emit('rematchUnavailable');
      }
      return;
    }

    archived.rematchOfferedBy = senderSide;
    io.to(archived.players[oppSide].socketId).emit('rematchRequested', { fromSide: senderSide });
  });

  socket.on('acceptRematch', ({ roomId }) => {
    const archived = finishedRooms.get(roomId);
    if (!archived) {
      socket.emit('rematchUnavailable');
      return;
    }
    finishedRooms.delete(roomId);
    const wSock = io.sockets.sockets.get(archived.players.b.socketId);
    const bSock = io.sockets.sockets.get(archived.players.w.socketId);
    if (!wSock || !bSock) {
      socket.emit('rematchUnavailable');
      return;
    }
    const newRoomId = `rematch_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    createMatchRoom(
      newRoomId,
      { socket: wSock, meta: archived.players.b },
      { socket: bSock, meta: archived.players.w },
      archived.timeControl
    );
  });

  socket.on('chatMessage', ({ roomId, text, sender, userId }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const now = Date.now();
    const lastSent = lastChatBySocket.get(socket.id) || 0;
    if (now - lastSent < 1200) {
      socket.emit('chatBlocked', 'Slow down! Please wait a moment between messages.');
      return;
    }

    const playerObj = room.players.w.socketId === socket.id ? room.players.w : room.players.b;
    const accountKey = userId || playerObj?.userId || socket.id;
    const cleanSender = String(sender || playerObj?.username || 'Player').slice(0, 24);
    const rawClean = String(text || '').trim().slice(0, 180);
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const filtered = filterChatMessage(rawClean);

    if (filtered.violation) {
      room.chatLog.push(`[${timeStr}] ${cleanSender} (FLAGGED): ${rawClean}`);
      const nextStrikes = (chatOffensesByUser.get(accountKey) || 0) + 1;
      chatOffensesByUser.set(accountKey, nextStrikes);

      if (nextStrikes >= 2) {
        socket.emit('autoChatReport', {
          reportedUserId: userId || playerObj?.userId || null,
          reportedUsername: cleanSender,
          category: filtered.category || 'Automated Chat Filter Violation',
          strikeCount: nextStrikes,
          chatLogs: room.chatLog.slice(-25).join('\n'),
        });
      }
    }

    if (filtered.blocked) {
      socket.emit('chatBlocked', filtered.reason);
      return;
    }

    if (!filtered.violation) {
      room.chatLog.push(`[${timeStr}] ${cleanSender}: ${filtered.text}`);
    }

    lastChatBySocket.set(socket.id, now);
    io.to(roomId).emit('chatMessage', {
      sender: cleanSender,
      text: filtered.text,
      time: timeStr,
    });
  });

  socket.on('abortGame', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room) return;
    const side = room.players.w.socketId === socket.id ? 'w' : 'b';
    handlePlayerForfeitOrAbort(roomId, side, `${side === 'w' ? 'White' : 'Black'} resigned.`);
  });

  socket.on('resignGame', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room) return;
    const side = room.players.w.socketId === socket.id ? 'w' : 'b';
    handlePlayerForfeitOrAbort(roomId, side, `${side === 'w' ? 'White' : 'Black'} resigned.`);
  });

  socket.on('disconnect', () => {
    lastChatBySocket.delete(socket.id);
    removeFromQueues(socket.id);
    for (const [rId, room] of rooms.entries()) {
      if (room.players.w.socketId === socket.id || room.players.b.socketId === socket.id) {
        const quittingSide = room.players.w.socketId === socket.id ? 'w' : 'b';
        handlePlayerForfeitOrAbort(rId, quittingSide, 'Opponent closed tab / disconnected (auto-resign).');
      }
    }
    for (const [fId, archived] of finishedRooms.entries()) {
      if (archived.players.w.socketId === socket.id || archived.players.b.socketId === socket.id) {
        io.to(fId).emit('rematchUnavailable');
        finishedRooms.delete(fId);
      }
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Chess server running on port ${PORT}`));
