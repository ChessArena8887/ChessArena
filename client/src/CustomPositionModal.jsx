import { useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { BOARD_THEMES, BOTS, START_FEN } from './chessEngine';

const PALETTE = [
  { color: 'w', type: 'k', label: '♔', title: 'White King' },
  { color: 'w', type: 'q', label: '♕', title: 'White Queen' },
  { color: 'w', type: 'r', label: '♖', title: 'White Rook' },
  { color: 'w', type: 'b', label: '♗', title: 'White Bishop' },
  { color: 'w', type: 'n', label: '♘', title: 'White Knight' },
  { color: 'w', type: 'p', label: '♙', title: 'White Pawn' },
  { color: 'b', type: 'k', label: '♚', title: 'Black King' },
  { color: 'b', type: 'q', label: '♛', title: 'Black Queen' },
  { color: 'b', type: 'r', label: '♜', title: 'Black Rook' },
  { color: 'b', type: 'b', label: '♝', title: 'Black Bishop' },
  { color: 'b', type: 'n', label: '♞', title: 'Black Knight' },
  { color: 'b', type: 'p', label: '♟', title: 'Black Pawn' },
];

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function buildFenFromMap(pieceMap, turn = 'w') {
  const rows = [];
  for (const r of RANKS) {
    let empty = 0;
    let rowStr = '';
    for (const f of FILES) {
      const sq = `${f}${r}`;
      const p = pieceMap[sq];
      if (!p) {
        empty += 1;
      } else {
        if (empty > 0) {
          rowStr += empty;
          empty = 0;
        }
        rowStr += p.color === 'w' ? p.type.toUpperCase() : p.type.toLowerCase();
      }
    }
    if (empty > 0) rowStr += empty;
    rows.push(rowStr);
  }
  return `${rows.join('/')} ${turn} - - 0 1`;
}

function parseFenToMap(fen) {
  const map = {};
  const rows = (fen || START_FEN).split(' ')[0].split('/');
  rows.forEach((row, rIdx) => {
    let fIdx = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        fIdx += Number(ch);
      } else {
        const sq = `${FILES[fIdx]}${RANKS[rIdx]}`;
        map[sq] = {
          color: ch === ch.toUpperCase() ? 'w' : 'b',
          type: ch.toLowerCase(),
        };
        fIdx += 1;
      }
    }
  });
  return map;
}

export default function CustomPositionModal({ themeKey, onStartCustomGame, onClose }) {
  const [pieceMap, setPieceMap] = useState(() => parseFenToMap(START_FEN));
  const [selectedBrush, setSelectedBrush] = useState({ color: 'w', type: 'q' }); // or 'erase'
  const [sideToMove, setSideToMove] = useState('w');
  const [opponentType, setOpponentType] = useState('bot'); // 'bot' | 'self'
  const [selectedBot, setSelectedBot] = useState(BOTS[2]);
  const [playerSide, setPlayerSide] = useState('w');
  const [fenInput, setFenInput] = useState(START_FEN);
  const [errorMsg, setErrorMsg] = useState('');

  const activeTheme = BOARD_THEMES[themeKey] || BOARD_THEMES.green;
  const currentFen = buildFenFromMap(pieceMap, sideToMove);

  const syncMap = (nextMap, nextTurn = sideToMove) => {
    setPieceMap(nextMap);
    setFenInput(buildFenFromMap(nextMap, nextTurn));
    setErrorMsg('');
  };

  const handleSquareClick = ({ square }) => {
    const next = { ...pieceMap };
    if (selectedBrush === 'erase') {
      delete next[square];
    } else if (
      next[square] &&
      next[square].color === selectedBrush.color &&
      next[square].type === selectedBrush.type
    ) {
      delete next[square];
    } else {
      next[square] = { ...selectedBrush };
    }
    syncMap(next);
  };

  const handlePieceDrop = ({ sourceSquare, targetSquare }) => {
    if (!sourceSquare || !targetSquare || sourceSquare === targetSquare) return false;
    const next = { ...pieceMap };
    if (!next[sourceSquare]) return false;
    next[targetSquare] = next[sourceSquare];
    delete next[sourceSquare];
    syncMap(next);
    return true;
  };

  const handleLoadFen = () => {
    try {
      const check = new Chess(fenInput.trim());
      const parsed = parseFenToMap(check.fen());
      const turn = check.turn();
      setSideToMove(turn);
      setPieceMap(parsed);
      setErrorMsg('');
    } catch (e) {
      setErrorMsg('Invalid FEN string. Make sure both Kings are on the board.');
    }
  };

  const handleStart = () => {
    const pieces = Object.values(pieceMap);
    const whiteKings = pieces.filter((p) => p.color === 'w' && p.type === 'k').length;
    const blackKings = pieces.filter((p) => p.color === 'b' && p.type === 'k').length;

    if (whiteKings !== 1 || blackKings !== 1) {
      setErrorMsg('Position must have exactly 1 White King and 1 Black King.');
      return;
    }

    try {
      const testGame = new Chess(currentFen);
      if (testGame.isGameOver()) {
        setErrorMsg('This position is already checkmate or draw! Adjust pieces first.');
        return;
      }
      onStartCustomGame({
        fen: testGame.fen(),
        opponentType,
        bot: selectedBot,
        playerColor: opponentType === 'self' ? sideToMove : playerSide,
      });
    } catch (e) {
      setErrorMsg('Illegal chess position (check pawns on 1st/8th rank or opposite king in check).');
    }
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 55, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 880, maxHeight: '92vh', overflowY: 'auto', padding: 22, color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)', display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start', justifyContent: 'center' }}
      >
        {/* Left: Board Editor + Piece Brush Palette */}
        <div style={{ width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ borderRadius: 8, overflow: 'hidden', boxShadow: '0 10px 28px rgba(0,0,0,0.5)' }}>
            <Chessboard
              options={{
                darkSquareStyle: { backgroundColor: activeTheme.dark },
                lightSquareStyle: { backgroundColor: activeTheme.light },
                position: currentFen,
                allowDragging: true,
                onSquareClick: handleSquareClick,
                onPieceDrop: handlePieceDrop,
              }}
            />
          </div>

          {/* Piece Brush Selector */}
          <div style={{ background: '#302e2b', padding: 10, borderRadius: 8, border: '1px solid #45423d' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#9b9892' }}>CLICK PIECE THEN TAP BOARD (OR DRAG)</span>
              <button
                type="button"
                onClick={() => setSelectedBrush('erase')}
                style={{
                  background: selectedBrush === 'erase' ? '#eb4d4b' : '#262522',
                  color: '#fff',
                  border: '1px solid #45423d',
                  borderRadius: 5,
                  padding: '3px 8px',
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                🧹 Eraser
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }}>
              {PALETTE.map((p) => {
                const active = selectedBrush !== 'erase' && selectedBrush.color === p.color && selectedBrush.type === p.type;
                return (
                  <button
                    key={`${p.color}${p.type}`}
                    type="button"
                    title={p.title}
                    onClick={() => setSelectedBrush({ color: p.color, type: p.type })}
                    style={{
                      padding: '6px 0',
                      fontSize: 24,
                      borderRadius: 6,
                      background: active ? '#363d2e' : '#262522',
                      border: active ? '2px solid #81b64c' : '1px solid #45423d',
                      color: '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Board Presets */}
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => syncMap(parseFenToMap(START_FEN), 'w')}
              style={{ flex: 1, padding: '8px 6px', background: '#302e2b', color: '#dcdad5', border: '1px solid #45423d', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
            >
              ↺ Starting Board
            </button>
            <button
              type="button"
              onClick={() => syncMap({ e1: { color: 'w', type: 'k' }, e8: { color: 'b', type: 'k' } }, 'w')}
              style={{ flex: 1, padding: '8px 6px', background: '#302e2b', color: '#dcdad5', border: '1px solid #45423d', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
            >
              👑 Kings Only
            </button>
            <button
              type="button"
              onClick={() => syncMap({}, 'w')}
              style={{ flex: 1, padding: '8px 6px', background: '#302e2b', color: '#ff6b6b', border: '1px solid #45423d', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
            >
              🗑️ Clear All
            </button>
          </div>
        </div>

        {/* Right: Opponent & Side Controls */}
        <div style={{ flex: 1, minWidth: 290, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>🛠️ Custom Position</h2>
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}>✕ Close</button>
          </div>

          {/* Choose Opponent: Yourself vs Bot */}
          <div style={{ background: '#302e2b', padding: 12, borderRadius: 8, border: '1px solid #45423d' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>CHOOSE OPPONENT</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setOpponentType('bot')}
                style={{
                  flex: 1, padding: '10px 8px', borderRadius: 7, cursor: 'pointer', fontWeight: 800, fontSize: 13,
                  background: opponentType === 'bot' ? '#363d2e' : '#262522',
                  border: opponentType === 'bot' ? '2px solid #81b64c' : '1px solid #45423d',
                  color: '#fff',
                }}
              >
                🤖 Play vs Bot
              </button>
              <button
                type="button"
                onClick={() => setOpponentType('self')}
                style={{
                  flex: 1, padding: '10px 8px', borderRadius: 7, cursor: 'pointer', fontWeight: 800, fontSize: 13,
                  background: opponentType === 'self' ? '#363d2e' : '#262522',
                  border: opponentType === 'self' ? '2px solid #81b64c' : '1px solid #45423d',
                  color: '#fff',
                }}
              >
                🪞 Play vs Yourself
              </button>
            </div>

            {opponentType === 'bot' && (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 6 }}>SELECT BOT</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                  {BOTS.map((b) => (
                    <div
                      key={b.id}
                      onClick={() => setSelectedBot(b)}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 10px', borderRadius: 6, cursor: 'pointer',
                        background: selectedBot.id === b.id ? '#363d2e' : '#262522',
                        border: selectedBot.id === b.id ? '1.5px solid #81b64c' : '1px solid transparent',
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 700 }}>{b.avatar} {b.name}</span>
                      <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#81b64c', fontWeight: 800 }}>{b.elo}</span>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', margin: '10px 0 6px' }}>YOUR SIDE</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[{ code: 'w', label: '♔ Play as White' }, { code: 'b', label: '♚ Play as Black' }].map((s) => (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => setPlayerSide(s.code)}
                      style={{
                        flex: 1, padding: '8px', borderRadius: 6, cursor: 'pointer', fontWeight: 800, fontSize: 12,
                        background: playerSide === s.code ? '#363d2e' : '#262522',
                        border: playerSide === s.code ? '1.5px solid #81b64c' : '1px solid #45423d',
                        color: '#fff',
                      }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Side to Move */}
          <div style={{ background: '#302e2b', padding: 12, borderRadius: 8, border: '1px solid #45423d' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 6 }}>WHO MOVES FIRST?</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {[{ code: 'w', label: '⬜ White to Move' }, { code: 'b', label: '⬛ Black to Move' }].map((t) => (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => { setSideToMove(t.code); setFenInput(buildFenFromMap(pieceMap, t.code)); }}
                  style={{
                    flex: 1, padding: '8px', borderRadius: 6, cursor: 'pointer', fontWeight: 800, fontSize: 12,
                    background: sideToMove === t.code ? '#363d2e' : '#262522',
                    border: sideToMove === t.code ? '1.5px solid #81b64c' : '1px solid #45423d',
                    color: '#fff',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* FEN Loader */}
          <div style={{ background: '#302e2b', padding: 10, borderRadius: 8, border: '1px solid #45423d' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 5 }}>FEN STRING</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                value={fenInput}
                onChange={(e) => setFenInput(e.target.value)}
                style={{ flex: 1, padding: '7px 9px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#dcdad5', fontSize: 11, fontFamily: 'monospace' }}
              />
              <button
                type="button"
                onClick={handleLoadFen}
                style={{ padding: '7px 11px', background: '#3d3b37', color: '#fff', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
              >
                Load
              </button>
            </div>
          </div>

          {errorMsg && (
            <div style={{ background: 'rgba(202, 52, 49, 0.22)', border: '1px solid #ca3431', color: '#ff6b6b', padding: '8px 10px', borderRadius: 6, fontSize: 12, fontWeight: 700 }}>
              ⚠️ {errorMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handleStart}
            style={{ width: '100%', padding: '14px 18px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 800, cursor: 'pointer' }}
          >
            {opponentType === 'self' ? '▶️ Start Pass & Play (vs Yourself)' : `▶️ Play vs ${selectedBot.name}`}
          </button>
        </div>
      </div>
    </div>
  );
}
