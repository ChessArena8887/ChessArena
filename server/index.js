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
const waitingQueues = { 60: [], 180: [], 600: [] };
const lastChatBySocket = new Map();

// Severe words/slurs & external links that get completely blocked
const BLOCKED_PATTERNS = [
  /\b(kys|kill\s*yourself|nigger|nigga|faggot|fag|retard|retarded|tranny|kike|spic|chink|wetback|rape)\b/i,
  /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i,
];

// Milder profanity / trash-talk that gets masked with ***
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
  if (!clean) return { blocked: true, reason: 'Empty message.' };

  const normalized = normalizeLeetspeak(clean);
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(clean) || pattern.test(normalized)) {
      return {
        blocked: true,
        reason: 'Message blocked by ChessArena Chat Filter (keep chat respectful & no links).',
      };
    }
  }

  let censored = clean;
  for (const word of MASKED_WORDS) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    censored = censored.replace(regex, (m) => '*'.repeat(m.length));
  }

  return { blocked: false, text: censored };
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

function createMatchRoom(roomId, whiteEntry, blackEntry, tc) {
  const chess = new Chess();
  const room = {
    id: roomId,
    chess,
    timeControl: tc,
    time: { w: tc, b: tc },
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
        rooms.delete(roomId);
      }
    } catch (e) {}
  });

  socket.on('chatMessage', ({ roomId, text, sender }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    // Anti-spam cooldown (1 message per 1.2 seconds)
    const now = Date.now();
    const lastSent = lastChatBySocket.get(socket.id) || 0;
    if (now - lastSent < 1200) {
      socket.emit('chatBlocked', 'Slow down! Please wait a moment between messages.');
      return;
    }

    const filtered = filterChatMessage(text);
    if (filtered.blocked) {
      socket.emit('chatBlocked', filtered.reason);
      return;
    }

    lastChatBySocket.set(socket.id, now);
    io.to(roomId).emit('chatMessage', {
      sender: String(sender || 'Player').slice(0, 24),
      text: filtered.text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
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
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Chess server running on port ${PORT}`));
