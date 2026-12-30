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
const finishedRooms = new Map();
const tournaments = new Map();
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

function getPublicLiveGames() {
  const list = [];
  for (const [id, room] of rooms.entries()) {
    const specCount = Math.max(0, (io.sockets.adapter.rooms.get(id)?.size || 2) - 2);
    list.push({
      roomId: id,
      tournamentId: room.tournamentId || null,
      timeControl: room.timeControl,
      moveCount: room.chess.history().length,
      spectators: specCount,
      white: {
        username: room.players.w.username,
        elo: room.players.w.elo,
        avatar_url: room.players.w.avatar_url,
        country: room.players.w.country,
        role: room.players.w.role,
      },
      black: {
        username: room.players.b.username,
        elo: room.players.b.elo,
        avatar_url: room.players.b.avatar_url,
        country: room.players.b.country,
        role: room.players.b.role,
      },
    });
  }
  return list;
}

function broadcastLiveGames() {
  io.emit('liveGamesList', getPublicLiveGames());
}

function serializeTournament(t) {
  const standings = Array.from(t.players.values())
    .map((p) => ({
      playerKey: p.playerKey,
      userId: p.userId,
      username: p.username,
      avatar_url: p.avatar_url,
      country: p.country,
      elo: p.elo,
      points: p.points,
      wins: p.wins,
      draws: p.draws,
      losses: p.losses,
      streak: p.streak,
      seeking: p.seeking,
      inGame: Boolean(p.activeRoomId),
    }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || b.elo - a.elo);

  return {
    id: t.id,
    title: t.title,
    timeControl: t.timeControl,
    durationMinutes: t.durationMinutes,
    status: t.status, // 'active' | 'finished'
    endsAt: t.endsAt,
    createdBy: t.createdBy,
    playerCount: standings.length,
    standings,
  };
}

function getPublicTournaments() {
  return Array.from(tournaments.values())
    .sort((a, b) => (a.status === b.status ? b.endsAt - a.endsAt : a.status === 'active' ? -1 : 1))
    .map(serializeTournament);
}

function broadcastTournaments() {
  io.emit('tournamentsList', getPublicTournaments());
}

function recordTournamentGameResult(tournamentId, whiteKey, blackKey, winnerSide) {
  const t = tournaments.get(tournamentId);
  if (!t) return;
  const wPlayer = t.players.get(whiteKey);
  const bPlayer = t.players.get(blackKey);

  if (wPlayer) wPlayer.activeRoomId = null;
  if (bPlayer) bPlayer.activeRoomId = null;

  if (winnerSide === 'abort') {
    broadcastTournaments();
    return;
  }

  if (winnerSide === 'draw') {
    if (wPlayer) { wPlayer.points += 1; wPlayer.draws += 1; wPlayer.streak = 0; }
    if (bPlayer) { bPlayer.points += 1; bPlayer.draws += 1; bPlayer.streak = 0; }
  } else if (winnerSide === 'w') {
    if (wPlayer) {
      const bonus = wPlayer.streak >= 2 ? 1 : 0; // +1 streak bonus on 3rd+ consecutive win
      wPlayer.points += 2 + bonus;
      wPlayer.wins += 1;
      wPlayer.streak += 1;
    }
    if (bPlayer) { bPlayer.losses += 1; bPlayer.streak = 0; }
  } else if (winnerSide === 'b') {
    if (bPlayer) {
      const bonus = bPlayer.streak >= 2 ? 1 : 0;
      bPlayer.points += 2 + bonus;
      bPlayer.wins += 1;
      bPlayer.streak += 1;
    }
    if (wPlayer) { wPlayer.losses += 1; wPlayer.streak = 0; }
  }

  broadcastTournaments();
}

function tryPairTournamentPlayers(tournamentId) {
  const t = tournaments.get(tournamentId);
  if (!t || t.status !== 'active') return;

  const ready = Array.from(t.players.values()).filter((p) => {
    const sock = io.sockets.sockets.get(p.socketId);
    return sock && sock.connected && p.seeking && !p.activeRoomId;
  });

  if (ready.length < 2) return;

  // Sort by points so top contenders pair against each other
  ready.sort((a, b) => b.points - a.points || Math.random() - 0.5);

  while (ready.length >= 2) {
    const p1 = ready.shift();
    let oppIdx = ready.findIndex((cand) => cand.playerKey !== p1.lastOpponentKey);
    if (oppIdx === -1) oppIdx = 0;
    const p2 = ready.splice(oppIdx, 1)[0];

    const s1 = io.sockets.sockets.get(p1.socketId);
    const s2 = io.sockets.sockets.get(p2.socketId);
    if (!s1 || !s2) continue;

    p1.seeking = false;
    p2.seeking = false;
    p1.lastOpponentKey = p2.playerKey;
    p2.lastOpponentKey = p1.playerKey;

    const roomId = `arena_${t.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    p1.activeRoomId = roomId;
    p2.activeRoomId = roomId;

    const whiteFirst = Math.random() < 0.5;
    if (whiteFirst) {
      createMatchRoom(
        roomId,
        { socket: s1, meta: p1.meta, playerKey: p1.playerKey },
        { socket: s2, meta: p2.meta, playerKey: p2.playerKey },
        t.timeControl,
        t.id
      );
    } else {
      createMatchRoom(
        roomId,
        { socket: s2, meta: p2.meta, playerKey: p2.playerKey },
        { socket: s1, meta: p1.meta, playerKey: p1.playerKey },
        t.timeControl,
        t.id
      );
    }
  }
  broadcastTournaments();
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
  if (!room || room.tournamentId) return;
  finishedRooms.set(roomId, {
    timeControl: room.timeControl,
    players: room.players,
    rematchOfferedBy: null,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
}

function createMatchRoom(roomId, whiteEntry, blackEntry, tc, tournamentId = null) {
  const chess = new Chess();
  const room = {
    id: roomId,
    tournamentId,
    chess,
    timeControl: tc,
    time: { w: tc, b: tc },
    chatLog: [],
    pendingDrawFrom: null,
    players: {
      w: { socketId: whiteEntry.socket.id, playerKey: whiteEntry.playerKey || whiteEntry.meta.userId || whiteEntry.socket.id, ...whiteEntry.meta },
      b: { socketId: blackEntry.socket.id, playerKey: blackEntry.playerKey || blackEntry.meta.userId || blackEntry.socket.id, ...blackEntry.meta },
    },
    interval: null,
  };

  rooms.set(roomId, room);
  whiteEntry.socket.join(roomId);
  blackEntry.socket.join(roomId);

  whiteEntry.socket.emit('matchStarted', {
    roomId,
    tournamentId,
    color: 'w',
    fen: chess.fen(),
    time: room.time,
    opponentElo: blackEntry.meta.elo,
    opponentProfile: blackEntry.meta,
  });

  blackEntry.socket.emit('matchStarted', {
    roomId,
    tournamentId,
    color: 'b',
    fen: chess.fen(),
    time: room.time,
    opponentElo: whiteEntry.meta.elo,
    opponentProfile: whiteEntry.meta,
  });

  broadcastLiveGames();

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
      if (room.tournamentId) {
        recordTournamentGameResult(room.tournamentId, room.players.w.playerKey, room.players.b.playerKey, winner);
      }
      archiveRoomForRematch(roomId, room);
      rooms.delete(roomId);
      broadcastLiveGames();
    }
  }, 1000);
}

function handlePlayerForfeitOrAbort(roomId, quittingSide, reasonPrefix) {
  const room = rooms.get(roomId);
  if (!room) return;

  const movesPlayed = room.chess.history().length;
  if (movesPlayed === 0) {
    io.to(roomId).emit('gameAborted', `${quittingSide === 'w' ? 'White' : 'Black'} aborted the game before the first move.`);
    if (room.tournamentId) {
      recordTournamentGameResult(room.tournamentId, room.players.w.playerKey, room.players.b.playerKey, 'abort');
    }
  } else {
    const winner = quittingSide === 'w' ? 'b' : 'w';
    io.to(roomId).emit('matchResult', {
      winner,
      elos: { w: room.players.w.elo, b: room.players.b.elo },
    });
    io.to(roomId).emit('gameOver', `${reasonPrefix} ${winner === 'w' ? 'White' : 'Black'} wins!`);
    if (room.tournamentId) {
      recordTournamentGameResult(room.tournamentId, room.players.w.playerKey, room.players.b.playerKey, winner);
    }
  }

  clearInterval(room.interval);
  archiveRoomForRematch(roomId, room);
  rooms.delete(roomId);
  broadcastLiveGames();
}

// Seed a default active Arena Tournament so players can jump right in anytime
function ensureActiveFeaturedTournament() {
  const hasActive = Array.from(tournaments.values()).some((t) => t.status === 'active');
  if (!hasActive) {
    const id = `tourney_${Date.now()}`;
    const durationMinutes = 30;
    const t = {
      id,
      title: 'ChessArena Hourly Blitz Arena',
      timeControl: 180,
      durationMinutes,
      status: 'active',
      endsAt: Date.now() + durationMinutes * 60 * 1000,
      createdBy: 'ChessArena System',
      players: new Map(),
      timer: null,
    };
    t.timer = setTimeout(() => {
      t.status = 'finished';
      broadcastTournaments();
      ensureActiveFeaturedTournament();
    }, durationMinutes * 60 * 1000);
    tournaments.set(id, t);
  }
}

ensureActiveFeaturedTournament();

io.on('connection', (socket) => {
  socket.emit('liveGamesList', getPublicLiveGames());
  socket.emit('tournamentsList', getPublicTournaments());

  socket.on('getLiveGames', () => {
    socket.emit('liveGamesList', getPublicLiveGames());
  });

  socket.on('getTournaments', () => {
    ensureActiveFeaturedTournament();
    socket.emit('tournamentsList', getPublicTournaments());
  });

  socket.on('createTournament', (payload = {}) => {
    const title = String(payload.title || 'Community Blitz Arena').trim().slice(0, 48) || 'Community Blitz Arena';
    const tc = [60, 180, 600].includes(payload.timeControl) ? payload.timeControl : 180;
    const durationMinutes = [10, 15, 30, 60].includes(Number(payload.durationMinutes)) ? Number(payload.durationMinutes) : 20;
    const id = `tourney_${Date.now()}_${Math.floor(Math.random() * 500)}`;

    const t = {
      id,
      title,
      timeControl: tc,
      durationMinutes,
      status: 'active',
      endsAt: Date.now() + durationMinutes * 60 * 1000,
      createdBy: String(payload.createdBy || 'Player').slice(0, 24),
      players: new Map(),
      timer: null,
    };

    t.timer = setTimeout(() => {
      t.status = 'finished';
      broadcastTournaments();
    }, durationMinutes * 60 * 1000);

    tournaments.set(id, t);
    broadcastTournaments();
  });

  socket.on('joinTournament', (payload = {}) => {
    const t = tournaments.get(payload.tournamentId);
    if (!t || t.status !== 'active') return;

    removeFromQueues(socket.id);
    const meta = buildPlayerMeta(payload, 'Player');
    const playerKey = meta.userId || socket.id;

    let entry = t.players.get(playerKey);
    if (!entry) {
      entry = {
        playerKey,
        socketId: socket.id,
        userId: meta.userId,
        username: meta.username,
        avatar_url: meta.avatar_url,
        country: meta.country,
        elo: meta.elo,
        meta,
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        streak: 0,
        seeking: true,
        activeRoomId: null,
        lastOpponentKey: null,
      };
      t.players.set(playerKey, entry);
    } else {
      entry.socketId = socket.id;
      entry.meta = meta;
      entry.username = meta.username;
      entry.elo = meta.elo;
      if (!entry.activeRoomId) entry.seeking = true;
    }

    broadcastTournaments();
    tryPairTournamentPlayers(t.id);
  });

  socket.on('leaveTournamentQueue', ({ tournamentId, userId }) => {
    const t = tournaments.get(tournamentId);
    if (!t) return;
    const playerKey = userId || socket.id;
    const entry = t.players.get(playerKey);
    if (entry) {
      entry.seeking = false;
      broadcastTournaments();
    }
  });

  socket.on('spectateRoom', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room) {
      socket.emit('spectateError', 'That match has already ended.');
      return;
    }
    socket.join(roomId);
    const specCount = Math.max(0, (io.sockets.adapter.rooms.get(roomId)?.size || 2) - 2);
    socket.emit('spectateStarted', {
      roomId,
      fen: room.chess.fen(),
      history: room.chess.history(),
      time: room.time,
      timeControl: room.timeControl,
      white: room.players.w,
      black: room.players.b,
      spectators: specCount,
    });
    io.to(roomId).emit('spectatorCount', specCount);
    broadcastLiveGames();
  });

  socket.on('leaveSpectate', ({ roomId }) => {
    if (!roomId) return;
    socket.leave(roomId);
    const specCount = Math.max(0, (io.sockets.adapter.rooms.get(roomId)?.size || 2) - 2);
    io.to(roomId).emit('spectatorCount', specCount);
    broadcastLiveGames();
  });

  socket.on('resetChatStrikes', ({ userId }) => {
    if (userId) chatOffensesByUser.delete(userId);
  });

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
      room.pendingDrawFrom = null;
      io.to(roomId).emit('drawCleared');
      io.to(roomId).emit('boardState', room.chess.fen());
      broadcastLiveGames();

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
        if (room.tournamentId) {
          recordTournamentGameResult(room.tournamentId, room.players.w.playerKey, room.players.b.playerKey, winner);
        }
        archiveRoomForRematch(roomId, room);
        rooms.delete(roomId);
        broadcastLiveGames();
      }
    } catch (e) {}
  });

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
      if (room.tournamentId) {
        recordTournamentGameResult(room.tournamentId, room.players.w.playerKey, room.players.b.playerKey, 'draw');
      }
      archiveRoomForRematch(roomId, room);
      rooms.delete(roomId);
      broadcastLiveGames();
    } else {
      const offererSide = responderSide === 'w' ? 'b' : 'w';
      io.to(room.players[offererSide].socketId).emit('drawDeclined');
    }
  });

  socket.on('requestRematch', ({ roomId }) => {
    const archived = finishedRooms.get(roomId);
    if (!archived) {
      socket.emit('rematchUnavailable');
      return;
    }
    const senderSide = archived.players.w.socketId === socket.id ? 'w' : archived.players.b.socketId === socket.id ? 'b' : null;
    if (!senderSide) return;

    const oppSide = senderSide === 'w' ? 'b' : 'w';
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
    for (const t of tournaments.values()) {
      for (const p of t.players.values()) {
        if (p.socketId === socket.id) p.seeking = false;
      }
    }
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
    broadcastLiveGames();
    broadcastTournaments();
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Chess server running on port ${PORT}`));
