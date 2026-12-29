import { useState, useEffect } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { BOARD_THEMES, playSound } from './chessEngine';

const PUZZLES = [
  {
    id: 'p1',
    title: 'Back Rank Ambush',
    theme: 'Back Rank Mate • Mate in 1',
    rating: 750,
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    hint: 'The Black king has no luft (escape square) on the 7th rank.',
  },
  {
    id: 'p2',
    title: 'Royal Knight Fork',
    theme: 'Knight Fork • Win the Queen',
    rating: 850,
    fen: 'r1b1k2r/pppp1ppp/2n5/4q3/4P3/2N5/PPPP1PPP/R1BQKB1R w KQkq - 0 1',
    solution: ['c3d5'],
    hint: 'Jump your knight to a central outpost that eyes c7.',
  },
  {
    id: 'p3',
    title: 'Arabian Mate',
    theme: 'Rook + Knight • Mate in 1',
    rating: 950,
    fen: '7k/7p/5N2/8/8/8/8/6RK w - - 0 1',
    solution: ['g1g8'],
    hint: 'Your knight guards both g8 and h7.',
  },
  {
    id: 'p4',
    title: 'Absolute Pin Punishment',
    theme: 'Pin & Win • 2 Moves',
    rating: 1050,
    fen: 'r1bqk2r/pppp1ppp/2n2n2/4p3/1bB1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 1',
    solution: ['b4c3', 'b2c3', 'd7d5'],
    hint: 'Remove the defender of the center first, then strike with d5.',
  },
  {
    id: 'p5',
    title: 'Anastasia’s Mate',
    theme: 'Checkmate Pattern • 2 Moves',
    rating: 1150,
    fen: '5rk1/1p2Nppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    solution: ['e7g6', 'h7g6', 'e1e8'],
    hint: 'Force open the h-file or clear the 8th rank—actually check if e8 is guarded first!',
  },
  {
    id: 'p6',
    title: 'Queen Sacrifice Deflection',
    theme: 'Deflection • Mate in 2',
    rating: 1250,
    fen: '3r2k1/5ppp/8/8/8/8/1Q3PPP/4R1K1 w - - 0 1',
    solution: ['b2b8', 'd8b8', 'e1e8'],
    hint: 'Lure the defending rook away from the 8th rank.',
  },
  {
    id: 'p7',
    title: 'Smothered Finale',
    theme: 'Smothered Mate • 2 Moves',
    rating: 1350,
    fen: '6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1',
    solution: ['h6f7'],
    hint: 'Black’s own rook and pawns box the king into h8.',
  },
  {
    id: 'p8',
    title: 'Skewer on the Long Diagonal',
    theme: 'Skewer • Win Material',
    rating: 1450,
    fen: '4k3/8/8/2r5/8/8/5B2/4K3 w - - 0 1',
    solution: ['f2c5'],
    hint: 'Capture the undefended rook directly on the diagonal.',
  },
  {
    id: 'p9',
    title: 'Opera Box Checkmate',
    theme: 'Bishop + Rook • Mate in 1',
    rating: 1550,
    fen: '4k3/8/4B3/8/8/8/8/3R2K1 w - - 0 1',
    solution: ['d1d8'],
    hint: 'Your light-squared bishop covers d7 and f7.',
  },
  {
    id: 'p10',
    title: 'Greek Gift Breakthrough',
    theme: 'Attacking Sacrifice • 2 Moves',
    rating: 1650,
    fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1',
    solution: ['c1g5', 'h7h6', 'g5h4'],
    hint: 'Pin the f6 knight to the queen and keep the tension.',
  },
];

export default function PuzzlesModal({ themeKey, soundOn, onClose }) {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [puzzleRating, setPuzzleRating] = useState(800);
  const [streak, setStreak] = useState(0);
  const [fen, setFen] = useState(PUZZLES[0].fen);
  const [stepIndex, setStepIndex] = useState(0);
  const [status, setStatus] = useState('playing'); // 'playing' | 'wrong' | 'solved'
  const [showHint, setShowHint] = useState(false);
  const [selectedSquare, setSelectedSquare] = useState('');
  const [optionSquares, setOptionSquares] = useState({});
  const [lastMove, setLastMove] = useState(null);

  const puzzle = PUZZLES[puzzleIdx];
  const playerColor = puzzle.fen.split(' ')[1] || 'w';
  const activeTheme = BOARD_THEMES[themeKey] || BOARD_THEMES.green;

  const triggerSound = (type) => {
    if (soundOn) playSound(type);
  };

  const loadPuzzle = (idx) => {
    const next = PUZZLES[idx];
    setPuzzleIdx(idx);
    setFen(next.fen);
    setStepIndex(0);
    setStatus('playing');
    setShowHint(false);
    setSelectedSquare('');
    setOptionSquares({});
    setLastMove(null);
  };

  useEffect(() => {
    loadPuzzle(0);
  }, []);

  const getMoveOptions = (square) => {
    if (status !== 'playing') return;
    const g = new Chess(fen);
    const piece = g.get(square);
    if (!piece || piece.color !== playerColor) {
      setSelectedSquare('');
      setOptionSquares({});
      return;
    }
    const legal = g.moves({ square, verbose: true });
    if (legal.length === 0) {
      setSelectedSquare('');
      setOptionSquares({});
      return;
    }
    const highlights = { [square]: { backgroundColor: 'rgba(255, 255, 51, 0.5)' } };
    for (const m of legal) {
      highlights[m.to] = {
        background: g.get(m.to)
          ? 'radial-gradient(circle, rgba(0,0,0,0) 62%, rgba(0,0,0,0.28) 66%)'
          : 'radial-gradient(circle, rgba(0,0,0,0.26) 24%, transparent 26%)',
        borderRadius: '50%',
      };
    }
    setSelectedSquare(square);
    setOptionSquares(highlights);
  };

  const attemptMove = (from, to) => {
    if (status !== 'playing') return false;
    setSelectedSquare('');
    setOptionSquares({});

    const g = new Chess(fen);
    let moveObj = null;
    try {
      moveObj = g.move({ from, to, promotion: 'q' });
    } catch (e) {
      return false;
    }
    if (!moveObj) return false;

    const uci = `${from}${to}`;
    const expectedUci = puzzle.solution[stepIndex];

    if (uci !== expectedUci) {
      setStatus('wrong');
      setStreak(0);
      setPuzzleRating((r) => Math.max(400, r - 12));
      triggerSound('gameOver');
      return false;
    }

    const afterPlayerFen = g.fen();
    setFen(afterPlayerFen);
    setLastMove({ from, to });
    triggerSound(g.inCheck() ? 'check' : moveObj.captured ? 'capture' : 'move');

    const nextStep = stepIndex + 1;
    if (nextStep >= puzzle.solution.length) {
      setStatus('solved');
      setStreak((s) => s + 1);
      setPuzzleRating((r) => r + 15);
      triggerSound('gameOver');
      return true;
    }

    // Play opponent's forced reply automatically
    setStepIndex(nextStep);
    setTimeout(() => {
      const oppUci = puzzle.solution[nextStep];
      const oppFrom = oppUci.slice(0, 2);
      const oppTo = oppUci.slice(2, 4);
      const replyGame = new Chess(afterPlayerFen);
      const replyMove = replyGame.move({ from: oppFrom, to: oppTo, promotion: 'q' });
      if (replyMove) {
        setFen(replyGame.fen());
        setLastMove({ from: oppFrom, to: oppTo });
        setStepIndex(nextStep + 1);
        triggerSound(replyMove.captured ? 'capture' : 'move');
      }
    }, 360);

    return true;
  };

  const handleSquareClick = ({ square }) => {
    if (status !== 'playing') return;
    if (selectedSquare === square) {
      setSelectedSquare('');
      setOptionSquares({});
      return;
    }
    if (selectedSquare && attemptMove(selectedSquare, square)) return;
    getMoveOptions(square);
  };

  const squareStyles = {
    ...(lastMove ? {
      [lastMove.from]: { backgroundColor: 'rgba(255, 255, 51, 0.36)' },
      [lastMove.to]: { backgroundColor: 'rgba(255, 255, 51, 0.46)' },
    } : {}),
    ...optionSquares,
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 55, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 820, padding: 22, color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)', display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'center', justifyContent: 'center' }}
      >
        {/* Left: Interactive Puzzle Board */}
        <div style={{ width: '100%', maxWidth: 420, borderRadius: 8, overflow: 'hidden', boxShadow: '0 10px 28px rgba(0,0,0,0.5)' }}>
          <Chessboard
            options={{
              darkSquareStyle: { backgroundColor: activeTheme.dark },
              lightSquareStyle: { backgroundColor: activeTheme.light },
              position: fen,
              boardOrientation: playerColor === 'w' ? 'white' : 'black',
              allowDragging: status === 'playing',
              squareStyles,
              onSquareClick: handleSquareClick,
              onPieceDrag: ({ square }) => getMoveOptions(square),
              onPieceDrop: ({ sourceSquare, targetSquare }) => attemptMove(sourceSquare, targetSquare),
            }}
          />
        </div>

        {/* Right: Puzzle Controls & Rating */}
        <div style={{ flex: 1, minWidth: 280, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>🧩 Tactical Puzzles</h2>
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}>✕ Close</button>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1, background: '#302e2b', borderRadius: 8, padding: '10px 12px', textAlign: 'center', border: '1px solid #45423d' }}>
              <div style={{ fontSize: 11, color: '#9b9892', fontWeight: 700 }}>PUZZLE RATING</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: '#81b64c', fontFamily: 'monospace' }}>{puzzleRating}</div>
            </div>
            <div style={{ flex: 1, background: '#302e2b', borderRadius: 8, padding: '10px 12px', textAlign: 'center', border: '1px solid #45423d' }}>
              <div style={{ fontSize: 11, color: '#9b9892', fontWeight: 700 }}>STREAK</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: '#f7c631', fontFamily: 'monospace' }}>🔥 {streak}</div>
            </div>
          </div>

          <div style={{ background: '#302e2b', borderRadius: 8, padding: 14, border: '1px solid #45423d' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontWeight: 800, fontSize: 16 }}>#{puzzleIdx + 1}: {puzzle.title}</span>
              <span style={{ background: '#262522', color: '#81b64c', padding: '2px 8px', borderRadius: 5, fontSize: 12, fontWeight: 800 }}>★ {puzzle.rating}</span>
            </div>
            <div style={{ fontSize: 12, color: '#bab8b2' }}>{puzzle.theme}</div>
            <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 6, background: '#262522', fontWeight: 800, fontSize: 13, color: playerColor === 'w' ? '#fff' : '#dcdad5' }}>
              {playerColor === 'w' ? '⬜ White to move — find the best tactic!' : '⬛ Black to move — find the best tactic!'}
            </div>
          </div>

          {status === 'solved' && (
            <div style={{ background: 'rgba(129, 182, 76, 0.2)', border: '2px solid #81b64c', borderRadius: 8, padding: 12, textAlign: 'center' }}>
              <div style={{ fontWeight: 900, fontSize: 16, color: '#81b64c' }}>✓ Puzzle Solved! (+15)</div>
              <button
                onClick={() => loadPuzzle((puzzleIdx + 1) % PUZZLES.length)}
                style={{ marginTop: 10, width: '100%', padding: '11px 16px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 800, fontSize: 15, cursor: 'pointer' }}
              >
                Next Puzzle →
              </button>
            </div>
          )}

          {status === 'wrong' && (
            <div style={{ background: 'rgba(202, 52, 49, 0.22)', border: '2px solid #ca3431', borderRadius: 8, padding: 12, textAlign: 'center' }}>
              <div style={{ fontWeight: 900, fontSize: 15, color: '#ff6b6b' }}>✕ Not the strongest move (-12)</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button
                  onClick={() => loadPuzzle(puzzleIdx)}
                  style={{ flex: 1, padding: '10px 12px', background: '#3d3b37', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 800, cursor: 'pointer' }}
                >
                  ↺ Retry
                </button>
                <button
                  onClick={() => loadPuzzle((puzzleIdx + 1) % PUZZLES.length)}
                  style={{ flex: 1, padding: '10px 12px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 800, cursor: 'pointer' }}
                >
                  Skip →
                </button>
              </div>
            </div>
          )}

          {status === 'playing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                onClick={() => setShowHint((h) => !h)}
                style={{ width: '100%', padding: '10px 14px', background: '#302e2b', color: '#f7c631', border: '1px solid #45423d', borderRadius: 6, fontWeight: 800, cursor: 'pointer' }}
              >
                💡 {showHint ? 'Hide Hint' : 'Show Hint'}
              </button>
              {showHint && (
                <div style={{ background: '#1f1e1b', borderLeft: '3px solid #f7c631', padding: '8px 10px', borderRadius: 6, fontSize: 12, color: '#dcdad5' }}>
                  {puzzle.hint}
                </div>
              )}
            </div>
          )}

          {/* Quick Puzzle Picker Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
            {PUZZLES.map((p, idx) => (
              <button
                key={p.id}
                onClick={() => loadPuzzle(idx)}
                style={{
                  padding: '4px 9px',
                  borderRadius: 5,
                  border: puzzleIdx === idx ? '1.5px solid #81b64c' : '1px solid #45423d',
                  background: puzzleIdx === idx ? '#363d2e' : '#302e2b',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                #{idx + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
