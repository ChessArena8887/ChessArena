import { Chess } from 'chess.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const BOARD_THEMES = {
  green: { id: 'green', name: 'Tournament', light: '#ebecd0', dark: '#739552' },
  walnut: { id: 'walnut', name: 'Walnut', light: '#f0d9b5', dark: '#b58863' },
  ocean: { id: 'ocean', name: 'Ocean', light: '#dee3e6', dark: '#5c8bb0' },
  midnight: { id: 'midnight', name: 'Midnight', light: '#c3cbd6', dark: '#4b5563' },
};

export const BOTS = [
  { id: 'martin', name: 'Martin', elo: 250, depth: 0, blunderChance: 0.65, avatar: '🙂', bio: 'Friendly beginner who hangs pieces often.' },
  { id: 'elena', name: 'Elena', elo: 550, depth: 1, blunderChance: 0.35, avatar: '👩', bio: 'Plays basic openings and occasionally misses tactics.' },
  { id: 'liam', name: 'Liam', elo: 850, depth: 1, blunderChance: 0.15, avatar: '🧑', bio: 'Solid club novice who spots 1-move captures.' },
  { id: 'sophia', name: 'Sophia', elo: 1150, depth: 2, blunderChance: 0.06, avatar: '👩‍🎓', bio: 'Tactical intermediate player who punishes blunders.' },
  { id: 'magnus_bot', name: 'Stockfish Lite', elo: 1500, depth: 2, blunderChance: 0.0, avatar: '🤖', bio: 'Calculates ahead and plays sharp positional chess.' },
];

export const PIECE_ICONS = {
  w: { q: '♕', r: '♖', b: '♗', n: '♘' },
  b: { q: '♛', r: '♜', b: '♝', n: '♞' },
};

const START_COUNTS = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const SYMBOLS_FOR_WHITE = { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const SYMBOLS_FOR_BLACK = { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' };

export function getMaterialStats(fenStr) {
  const boardPart = (fenStr || START_FEN).split(' ')[0];
  const alive = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    if (START_COUNTS[lower] !== undefined) {
      if (ch === lower) alive.b[lower] += 1;
      else alive.w[lower] += 1;
    }
  }
  const capturedBy = { w: [], b: [] };
  let whiteScore = 0;
  let blackScore = 0;
  for (const type of ['q', 'r', 'b', 'n', 'p']) {
    const lostByBlack = Math.max(0, START_COUNTS[type] - alive.b[type]);
    const lostByWhite = Math.max(0, START_COUNTS[type] - alive.w[type]);
    for (let i = 0; i < lostByBlack; i++) {
      capturedBy.w.push(SYMBOLS_FOR_WHITE[type]);
      whiteScore += PIECE_VALUES[type];
    }
    for (let i = 0; i < lostByWhite; i++) {
      capturedBy.b.push(SYMBOLS_FOR_BLACK[type]);
      blackScore += PIECE_VALUES[type];
    }
  }
  const diff = whiteScore - blackScore;
  return {
    capturedBy,
    advantage: { w: diff > 0 ? `+${diff}` : '', b: diff < 0 ? `+${Math.abs(diff)}` : '' },
  };
}

const PST_PAWN = [
  [0,  0,  0,  0,  0,  0,  0,  0],
  [5,  5,  5,  5,  5,  5,  5,  5],
  [1,  1,  2,  3,  3,  2,  1,  1],
  [0.5,0.5,1,  2.5,2.5,1,  0.5,0.5],
  [0,  0,  0,  2,  2,  0,  0,  0],
  [0.5,-0.5,-1,0,  0, -1, -0.5,0.5],
  [0.5,1,  1, -2, -2,  1,  1,  0.5],
  [0,  0,  0,  0,  0,  0,  0,  0],
];

const PST_KNIGHT = [
  [-5,-4,-3,-3,-3,-3,-4,-5],
  [-4,-2, 0, 0, 0, 0,-2,-4],
  [-3, 0, 1, 1.5,1.5,1, 0,-3],
  [-3, 0.5,1.5,2,2,1.5,0.5,-3],
  [-3, 0, 1.5,2,2,1.5, 0,-3],
  [-3, 0.5,1, 1.5,1.5,1,0.5,-3],
  [-4,-2, 0, 0.5,0.5,0,-2,-4],
  [-5,-4,-3,-3,-3,-3,-4,-5],
];

export function evaluateBoard(game) {
  if (game.isCheckmate()) return game.turn() === 'w' ? -9999 : 9999;
  if (game.isDraw()) return 0;

  const board = game.board();
  let total = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      const base = PIECE_VALUES[sq.type] ? PIECE_VALUES[sq.type] * 10 : 0;
      const rowIdx = sq.color === 'w' ? r : 7 - r;
      let pos = 0;
      if (sq.type === 'p') pos = PST_PAWN[rowIdx][c] * 0.15;
      else if (sq.type === 'n') pos = PST_KNIGHT[rowIdx][c] * 0.15;
      total += sq.color === 'w' ? (base + pos) : -(base + pos);
    }
  }
  return Number(total.toFixed(1));
}

export function getEvalScore(fenStr) {
  try {
    const g = new Chess(fenStr || START_FEN);
    return evaluateBoard(g);
  } catch (e) {
    return 0;
  }
}

export function playSound(type) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;

    if (type === 'capture') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
      osc.start(now); osc.stop(now + 0.12);
    } else if (type === 'check') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(740, now + 0.08);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
      osc.start(now); osc.stop(now + 0.22);
    } else if (type === 'gameOver') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(330, now + 0.14);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.32);
      osc.start(now); osc.stop(now + 0.32);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.07);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.07);
      osc.start(now); osc.stop(now + 0.07);
    }
  } catch (e) {}
}

function minimax(game, depth, alpha, beta, isMaximizing) {
  if (depth === 0 || game.isGameOver()) return evaluateBoard(game);
  const legal = game.moves({ verbose: true });

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const m of legal) {
      game.move(m);
      const ev = minimax(game, depth - 1, alpha, beta, false);
      game.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const m of legal) {
      game.move(m);
      const ev = minimax(game, depth - 1, alpha, beta, true);
      game.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export function chooseBotMove(game, bot) {
  const legal = game.moves({ verbose: true });
  if (legal.length === 0) return null;

  if (Math.random() < (bot?.blunderChance ?? 0.15) || (bot?.depth ?? 1) === 0) {
    return legal[Math.floor(Math.random() * legal.length)];
  }

  const botIsWhite = game.turn() === 'w';
  const searchDepth = Math.max(1, bot?.depth ?? 1);
  let bestMoves = [];
  let bestScore = botIsWhite ? -Infinity : Infinity;

  for (const m of legal) {
    game.move(m);
    const score = minimax(game, searchDepth - 1, -Infinity, Infinity, !botIsWhite);
    game.undo();

    if (botIsWhite) {
      if (score > bestScore + 0.05) { bestScore = score; bestMoves = [m]; }
      else if (Math.abs(score - bestScore) <= 0.05) bestMoves.push(m);
    } else {
      if (score < bestScore - 0.05) { bestScore = score; bestMoves = [m]; }
      else if (Math.abs(score - bestScore) <= 0.05) bestMoves.push(m);
    }
  }
  const pool = bestMoves.length > 0 ? bestMoves : legal;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function calculateNewElo(myElo = 800, oppElo = 800, resultScore = 0.5, kFactor = 24) {
  const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
  const delta = Math.round(kFactor * (resultScore - expected));
  const newElo = Math.max(100, myElo + delta);
  return { newElo, delta };
}
export const MOVE_BADGES = {
  brilliant: { key: 'brilliant', symbol: '!!', label: 'Brilliant', color: '#1baca6', bg: 'rgba(27, 172, 166, 0.25)' },
  great:     { key: 'great',     symbol: '!',  label: 'Great Move', color: '#5c8bb0', bg: 'rgba(92, 139, 176, 0.25)' },
  best:      { key: 'best',      symbol: '★',  label: 'Best Move', color: '#81b64c', bg: 'rgba(129, 182, 76, 0.25)' },
  book:      { key: 'book',      symbol: '📖', label: 'Book Move', color: '#a88865', bg: 'rgba(168, 136, 101, 0.22)' },
  good:      { key: 'good',      symbol: '✓',  label: 'Good', color: '#96bc4b', bg: 'rgba(150, 188, 75, 0.2)' },
  inaccuracy:{ key: 'inaccuracy',symbol: '?!', label: 'Inaccuracy', color: '#f7c631', bg: 'rgba(247, 198, 49, 0.25)' },
  mistake:   { key: 'mistake',   symbol: '?',  label: 'Mistake', color: '#e6912c', bg: 'rgba(230, 145, 44, 0.25)' },
  miss:      { key: 'miss',      symbol: '✕',  label: 'Miss', color: '#ff7b54', bg: 'rgba(255, 123, 84, 0.25)' },
  blunder:   { key: 'blunder',   symbol: '??', label: 'Blunder', color: '#ca3431', bg: 'rgba(202, 52, 49, 0.28)' },
};

function findBestReplyScore(game) {
  const legal = game.moves({ verbose: true });
  if (legal.length === 0) return { bestScore: evaluateBoard(game), bestSan: '' };
  const isWhite = game.turn() === 'w';
  let bestScore = isWhite ? -Infinity : Infinity;
  let bestSan = legal[0].san;

  for (const m of legal) {
    game.move(m);
    const sc = minimax(game, 1, -Infinity, Infinity, !isWhite);
    game.undo();
    if (isWhite ? sc > bestScore : sc < bestScore) {
      bestScore = sc;
      bestSan = m.san;
    }
  }
  return { bestScore, bestSan };
}

export function evaluateSingleMove(beforeFen, moveInput, priorSans = [], actualGameSan = null) {
  try {
    const gBefore = new Chess(beforeFen);
    const side = gBefore.turn();
    const { bestScore, bestSan } = findBestReplyScore(gBefore);

    const played = gBefore.move(moveInput);
    if (!played) return null;

    const afterFen = gBefore.fen();
    const playedEval = minimax(gBefore, 1, -Infinity, Infinity, gBefore.turn() === 'w');

    const perspectiveBest = side === 'w' ? bestScore : -bestScore;
    const perspectivePlayed = side === 'w' ? playedEval : -playedEval;
    const cpLoss = Math.max(0, Number((perspectiveBest - perspectivePlayed).toFixed(2)));

    const isSacrifice =
      played.piece !== 'p' &&
      !played.captured &&
      gBefore.isAttacked(played.to, side === 'w' ? 'b' : 'w') &&
      cpLoss <= 0.35;

    let badge = MOVE_BADGES.good;
    let note = '';

    if (priorSans.length < 4 && cpLoss <= 0.45 && !actualGameSan) {
      badge = MOVE_BADGES.book;
      note = 'Standard opening development.';
    } else if (isSacrifice && perspectivePlayed >= 1.5) {
      badge = MOVE_BADGES.brilliant;
      note = 'Brilliant piece sacrifice that keeps a winning attack!';
    } else if (cpLoss <= 0.15 && perspectivePlayed >= 2.5 && played.san === bestSan) {
      badge = MOVE_BADGES.great;
      note = `Found the critical move (${played.san}) to press the advantage!`;
    } else if (cpLoss <= 0.25 || played.san === bestSan) {
      badge = MOVE_BADGES.best;
      note = `${played.san} is the strongest move in this position.`;
    } else if (cpLoss <= 0.9) {
      badge = MOVE_BADGES.good;
      note = `Solid move. ${bestSan ? `${bestSan} was slightly sharper.` : ''}`;
    } else if (cpLoss <= 2.2) {
      badge = MOVE_BADGES.inaccuracy;
      note = `Inaccuracy. ${bestSan} kept better control.`;
    } else if (cpLoss <= 4.5) {
      if (perspectiveBest >= 3.0 && perspectivePlayed >= -0.5) {
        badge = MOVE_BADGES.miss;
        note = `Missed a winning tactic! ${bestSan} was decisive.`;
      } else {
        badge = MOVE_BADGES.mistake;
        note = `Mistake. ${bestSan} avoided losing material or tempo.`;
      }
    } else {
      badge = MOVE_BADGES.blunder;
      note = `Blunder! ${bestSan} was required to stay in the game.`;
    }

    if (actualGameSan && actualGameSan !== played.san) {
      note = `Alternative to ${actualGameSan}: ${note}`;
    }

    return {
      san: played.san,
      from: played.from,
      to: played.to,
      side,
      afterFen,
      badge,
      note,
      cpLoss,
      bestSan,
    };
  } catch (e) {
    return null;
  }
}

export function analyzeGameMoves(fenHistory = [], moves = []) {
  const reviews = [];
  const counts = {
    w: { brilliant: 0, great: 0, best: 0, tricky: 0, miss: 0 },
    b: { brilliant: 0, great: 0, best: 0, tricky: 0, miss: 0 },
  };
  const accTotals = { w: [], b: [] };

  for (let i = 0; i < moves.length; i++) {
    const beforeFen = fenHistory[i] || START_FEN;
    const rev = evaluateSingleMove(beforeFen, moves[i], moves.slice(0, i));
    if (!rev) continue;

    reviews.push(rev);
    const side = rev.side;
    const key = rev.badge.key;

    if (key === 'brilliant') counts[side].brilliant += 1;
    else if (key === 'great') counts[side].great += 1;
    else if (key === 'best' || key === 'book') counts[side].best += 1;
    else if (key === 'inaccuracy' || key === 'mistake') counts[side].tricky += 1;
    else if (key === 'miss' || key === 'blunder') counts[side].miss += 1;

    const moveAcc = Math.max(0, Math.min(100, 100 - rev.cpLoss * 11));
    accTotals[side].push(moveAcc);
  }

  const avg = (arr) => (arr.length === 0 ? 100 : Math.round(arr.reduce((a, b) => a + b, 0) / arr.length));

  return {
    reviews,
    counts,
    accuracy: {
      w: avg(accTotals.w),
      b: avg(accTotals.b),
    },
  };
}

export function evaluateFairPlayRisk({ accuracy, moveTimesMs = [], movesCount = 0, playerElo = 800, isStaff = false }) {
  if (isStaff || movesCount < 14) {
    return { flagged: false, reason: '', trustScore: 100 };
  }

  let risk = 0;
  const reasons = [];

  if (accuracy >= 98 && movesCount >= 18) {
    risk += 65;
    reasons.push(`${accuracy}% engine-level accuracy over ${movesCount} plies`);
  } else if (accuracy >= 95 && playerElo < 1500 && movesCount >= 16) {
    risk += 55;
    reasons.push(`${accuracy}% accuracy at ${playerElo} Elo`);
  } else if (accuracy >= 93 && playerElo < 1100 && movesCount >= 16) {
    risk += 50;
    reasons.push(`${accuracy}% accuracy at ${playerElo} Elo`);
  }

  if (moveTimesMs.length >= 10) {
    const avg = moveTimesMs.reduce((a, b) => a + b, 0) / moveTimesMs.length;
    const variance = moveTimesMs.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / moveTimesMs.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev < 650 && avg > 1800 && accuracy >= 88) {
      risk += 45;
      reasons.push(`robotic move timing (avg ${(avg / 1000).toFixed(1)}s, ±${Math.round(stdDev)}ms)`);
    }
  }

  return {
    flagged: risk >= 55,
    reason: reasons.join(' + '),
    trustScore: Math.max(0, 100 - risk),
  };
}
