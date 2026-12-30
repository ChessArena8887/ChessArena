import { useState, useEffect } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { BOARD_THEMES, playSound, chooseBotMove, BOTS } from './chessEngine';

const OPENINGS = [
  {
    id: 'italian',
    name: '🇮🇹 Italian Game (Giuoco Piano)',
    eco: 'C50',
    level: 'Beginner',
    summary: 'Controls the center immediately, develops knights before bishops, and targets Black’s weakest square (f7).',
    steps: [
      { san: 'e4', note: 'White claims the center and opens lines for the Queen and light-squared Bishop.' },
      { san: 'e5', note: 'Black mirrors White, fighting for equal central space.' },
      { san: 'Nf3', note: 'Develops a knight toward the center while attacking Black’s unprotected e5 pawn.' },
      { san: 'Nc6', note: 'Black develops a knight and defends the e5 pawn.' },
      { san: 'Bc4', note: 'The Italian Bishop! Eyes the vulnerable f7 square next to Black’s uncastled King.' },
      { san: 'Bc5', note: 'Black mirrors the active bishop development, aiming at White’s f2 square.' },
      { san: 'c3', note: 'Prepares d4 to build a strong two-pawn center with tempo against Black’s bishop.' },
    ],
  },
  {
    id: 'london',
    name: '🏰 London System',
    eco: 'D02',
    level: 'Beginner',
    summary: 'A rock-solid, reliable setup for White with a dark-squared bishop outside the pawn chain and a strong pyramid.',
    steps: [
      { san: 'd4', note: 'Claims central space and opens the dark-squared bishop’s diagonal.' },
      { san: 'd5', note: 'Black stops White from playing e4 unchallenged.' },
      { san: 'Bf4', note: 'Key London move: develops the dark-squared bishop OUTSIDE the pawn chain before playing e3.' },
      { san: 'Nf6', note: 'Black develops a knight and controls e4.' },
      { san: 'e3', note: 'Builds a solid dark-square pawn chain supporting d4 and opening the light-squared bishop.' },
      { san: 'c5', note: 'Black challenges White’s d4 center from the flank.' },
      { san: 'c3', note: 'Completes the classic London pawn pyramid (c3-d4-e3) — virtually unbreakable!' },
    ],
  },
  {
    id: 'sicilian',
    name: '⚔️ Sicilian Defense (Open)',
    eco: 'B20',
    level: 'Intermediate',
    summary: 'Black’s most aggressive, highest-scoring response to 1.e4 — creates asymmetrical positions for counterattacks.',
    steps: [
      { san: 'e4', note: 'White takes the center with the king’s pawn.' },
      { san: 'c5', note: 'Instead of mirroring e5, Black fights for d4 from the flank and creates an imbalanced game.' },
      { san: 'Nf3', note: 'Prepares to push d4 and open the center.' },
      { san: 'd6', note: 'Controls e5 and prepares Nf6.' },
      { san: 'd4', note: 'White opens the center immediately.' },
      { san: 'cxd4', note: 'Black trades a wing pawn (c-pawn) for White’s central d-pawn — a strategic win for Black!' },
      { san: 'Nxd4', note: 'White centralizes the knight with active piece play.' },
    ],
  },
  {
    id: 'queens_gambit',
    name: '👑 Queen’s Gambit',
    eco: 'D06',
    level: 'Intermediate',
    summary: 'White offers a wing pawn on c4 to deflect Black’s central d5 pawn and dominate the board.',
    steps: [
      { san: 'd4', note: 'Establishes a protected central foothold.' },
      { san: 'd5', note: 'Black stakes an equal claim in the center.' },
      { san: 'c4', note: 'The Queen’s Gambit! Offers the c-pawn to lure Black’s d5 pawn away from the center.' },
      { san: 'e6', note: 'Queen’s Gambit Declined: Black reinforces d5 solidly while opening the dark-squared bishop.' },
      { san: 'Nc3', note: 'Adds pressure on d5 and controls e4.' },
      { san: 'Nf6', note: 'Develops naturally and defends d5.' },
    ],
  },
  {
    id: 'caro_kann',
    name: '🛡️ Caro-Kann Defense',
    eco: 'B10',
    level: 'Beginner',
    summary: 'Ultra-solid defense against 1.e4 that prepares ...d5 while keeping Black’s light-squared bishop free.',
    steps: [
      { san: 'e4', note: 'White occupies the center.' },
      { san: 'c6', note: 'Prepares to support ...d5 without blocking the c8 bishop.' },
      { san: 'd4', note: 'White builds a full two-pawn center.' },
      { san: 'd5', note: 'Black strikes at e4 immediately.' },
      { san: 'Nc3', note: 'Defends e4 and develops a knight.' },
      { san: 'dxe4', note: 'Opens the d-file and clears e5 for Black’s pieces.' },
      { san: 'Nxe4', note: 'White recaptures centrally; Black follows up with ...Bf5 or ...Nf6 with a rock-solid structure.' },
    ],
  },
];

const TACTIC_DRILLS = [
  {
    id: 'fork1',
    title: '🐴 Royal Knight Fork',
    theme: 'Double Attack (Fork)',
    prompt: 'White to move: Find the knight move that attacks both Black’s King and Queen at the same time!',
    fen: '4k3/8/8/3q4/8/4N3/8/4K3 w - - 0 1',
    solution: ['Nf5', 'Nxd5'],
    hint: 'Look at squares a Knight on e3 can reach that attack e8 and d5 simultaneously (f5 or c4).',
  },
  {
    id: 'pin1',
    title: '📌 Absolute Pin on the King',
    theme: 'Pin',
    prompt: 'White to move: Pin Black’s Queen to the King so it cannot escape!',
    fen: '4k3/4q3/8/8/8/8/8/R3K3 w Q - 0 1',
    solution: ['Ra8+'],
    hint: 'Wait — check the e-file! Can White’s Rook move to e1 to pin the Queen on e7 to the King on e8?',
  },
  {
    id: 'pin2',
    title: '📌 Winning the Pinned Queen',
    theme: 'Absolute Pin',
    prompt: 'White to move: Black’s Queen on e7 is in front of the King on e8. Pin it to win it!',
    fen: '4k3/4q3/8/8/8/8/8/3RK3 w - - 0 1',
    solution: ['Rd8+'],
    hint: 'Slide the Rook from d1 to e1 (Re1) to create an absolute pin along the e-file!',
  },
  {
    id: 'backrank1',
    title: '🏰 Back-Rank Checkmate',
    theme: 'Back-Rank Weakness',
    prompt: 'White to move: Black’s King is trapped behind its own pawns. Deliver checkmate in 1 move!',
    fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',
    solution: ['Ra8#'],
    hint: 'Send your Rook all the way down to the 8th rank!',
  },
  {
    id: 'skewer1',
    title: '🗡️ Royal Skewer',
    theme: 'Skewer',
    prompt: 'White to move: Check Black’s King along the rank so when it moves, you win the Rook behind it!',
    fen: '8/8/8/1k4r1/8/8/8/R5K1 w - - 0 1',
    solution: ['Ra5+'],
    hint: 'Put the Rook on a5 — it checks the King on b5 and skewers the Rook on g5!',
  },
  {
    id: 'discovered1',
    title: '💥 Discovered Check & Win',
    theme: 'Discovered Attack',
    prompt: 'White to move: Move your Bishop with check to uncover an attack on Black’s Queen!',
    fen: '4k3/8/3q4/8/4B3/8/8/4R1K1 w - - 0 1',
    solution: ['Bc6+'],
    hint: 'Move the e4 Bishop to c6 or g6 to deliver a discovered check from the e1 Rook while attacking d6!',
  },
];

// Fix tactic #2 solution cleanly to Re1
TACTIC_DRILLS[1].solution = ['Re1'];
TACTIC_DRILLS[2].solution = ['Re1'];

const ENDGAME_DRILLS = [
  {
    id: 'kq_vs_k',
    title: '👑 Queen + King Checkmate',
    difficulty: 'Essential',
    goal: 'Use your Queen to box Black’s King to the edge of the board, then bring your King in to deliver checkmate (avoid stalemate!).',
    fen: '4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1',
  },
  {
    id: 'kr_vs_k',
    title: '♜ Rook + King Box Method',
    difficulty: 'Essential',
    goal: 'Cut off Black’s King rank-by-rank with your Rook and use King opposition to force checkmate on the edge.',
    fen: '4k3/8/8/8/8/8/R7/4K3 w - - 0 1',
  },
  {
    id: 'pawn_promo',
    title: '♙ King Opposition & Promotion',
    difficulty: 'Intermediate',
    goal: 'Keep your King in front of your pawn (Key Squares!) to escort the e-pawn to e8 and promote to a Queen.',
    fen: '4k3/8/8/4K3/4P3/8/8/8 w - - 0 1',
  },
  {
    id: 'lucena',
    title: '🌉 Lucena Rook Endgame',
    difficulty: 'Advanced',
    goal: 'Your pawn is on the 7th rank! Drive Black’s King away and build a Rook bridge to promote safely.',
    fen: '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1',
  },
];

const FUNDAMENTALS = [
  {
    title: '1. Control the Center Early',
    icon: '🎯',
    text: 'Start with e4 or d4. Pieces placed near the center (e4, d4, e5, d5) attack up to twice as many squares as pieces stuck on the edge.',
  },
  {
    title: '2. Develop Knights & Bishops Before the Queen',
    icon: '♞',
    text: 'Bring your Knights and Bishops into the game in the first 6–8 moves. Moving your Queen too early lets your opponent attack her while developing their own army.',
  },
  {
    title: '3. Castle Early for King Safety',
    icon: '🏰',
    text: 'Castling tucks your King safely behind a wall of pawns and brings your corner Rook straight toward the center.',
  },
  {
    title: '4. Never Move the Same Piece Twice in the Opening',
    icon: '⚡',
    text: 'Unless capturing a free piece or escaping an attack, develop every piece once before launching an attack.',
  },
  {
    title: '5. Always Look for Checks, Captures & Threats',
    icon: '🔍',
    text: 'Before every move, scan the board for: (1) Checks against the enemy King, (2) Unprotected pieces you can capture, and (3) What your opponent is threatening.',
  },
  {
    title: '6. Piece Values Cheat Sheet',
    icon: '⚖️',
    text: 'Pawn = 1 pt • Knight = 3 pts • Bishop = 3 pts • Rook = 5 pts • Queen = 9 pts • King = Priceless! Avoid trading a Rook (5) for a Knight or Bishop (3).',
  },
];

export default function LearnModal({ themeKey, soundOn, onClose }) {
  const [tab, setTab] = useState('openings'); // 'openings' | 'tactics' | 'endgames' | 'basics'

  // Openings state
  const [selectedOpening, setSelectedOpening] = useState(OPENINGS[0]);
  const [openingStep, setOpeningStep] = useState(0);

  // Tactics state
  const [tacticIdx, setTacticIdx] = useState(0);
  const [tacticFen, setTacticFen] = useState(TACTIC_DRILLS[0].fen);
  const [tacticMsg, setTacticMsg] = useState('');
  const [tacticSolved, setTacticSolved] = useState(false);
  const [showHint, setShowHint] = useState(false);

  // Endgames state
  const [selectedEndgame, setSelectedEndgame] = useState(ENDGAME_DRILLS[0]);
  const [endgameFen, setEndgameFen] = useState(ENDGAME_DRILLS[0].fen);
  const [endgameStatus, setEndgameStatus] = useState('');

  const activeTheme = BOARD_THEMES[themeKey] || BOARD_THEMES.green;
  const boardOptions = {
    darkSquareStyle: { backgroundColor: activeTheme.dark },
    lightSquareStyle: { backgroundColor: activeTheme.light },
  };

  // Compute Opening board position up to openingStep
  const openingGame = new Chess();
  for (let i = 0; i < openingStep && i < selectedOpening.steps.length; i++) {
    openingGame.move(selectedOpening.steps[i].san);
  }
  const currentStepInfo = openingStep > 0 ? selectedOpening.steps[openingStep - 1] : null;

  const loadTactic = (idx) => {
    const safeIdx = ((idx % TACTIC_DRILLS.length) + TACTIC_DRILLS.length) % TACTIC_DRILLS.length;
    setTacticIdx(safeIdx);
    setTacticFen(TACTIC_DRILLS[safeIdx].fen);
    setTacticMsg('');
    setTacticSolved(false);
    setShowHint(false);
  };

  const handleTacticDrop = ({ sourceSquare, targetSquare }) => {
    if (tacticSolved) return false;
    const drill = TACTIC_DRILLS[tacticIdx];
    const g = new Chess(tacticFen);
    try {
      const move = g.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });
      if (!move) return false;

      if (drill.solution.includes(move.san)) {
        setTacticFen(g.fen());
        setTacticSolved(true);
        setTacticMsg(`✅ Brilliant! ${move.san} is the winning tactic!`);
        if (soundOn) playSound('gameOver');
        return true;
      } else {
        setTacticMsg(`❌ ${move.san} isn't the strongest move — try again!`);
        if (soundOn) playSound('check');
        return false;
      }
    } catch (e) {
      return false;
    }
  };

  const loadEndgame = (eg) => {
    setSelectedEndgame(eg);
    setEndgameFen(eg.fen);
    setEndgameStatus('');
  };

  const handleEndgameDrop = ({ sourceSquare, targetSquare }) => {
    if (endgameStatus) return false;
    const g = new Chess(endgameFen);
    if (g.turn() !== 'w') return false;

    try {
      const move = g.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });
      if (!move) return false;
      const afterWhiteFen = g.fen();
      setEndgameFen(afterWhiteFen);
      if (soundOn) playSound(move.captured ? 'capture' : 'move');

      if (g.isGameOver()) {
        setEndgameStatus(g.isCheckmate() ? '🏆 Checkmate! Endgame mastered!' : '🤝 Draw (Stalemate / Insufficient Material) — try again!');
        if (soundOn) playSound('gameOver');
        return true;
      }

      setTimeout(() => {
        const replyGame = new Chess(afterWhiteFen);
        if (replyGame.isGameOver() || replyGame.turn() !== 'b') return;
        const botReply = chooseBotMove(replyGame, BOTS[3]);
        if (botReply) {
          replyGame.move(botReply);
          setEndgameFen(replyGame.fen());
          if (soundOn) playSound('move');
          if (replyGame.isGameOver()) {
            setEndgameStatus(replyGame.isCheckmate() ? 'Black won!' : '🤝 Draw — reset to practice again!');
          }
        }
      }, 320);

      return true;
    } catch (e) {
      return false;
    }
  };

  useEffect(() => {
    setOpeningStep(0);
  }, [selectedOpening]);

  const currentDrill = TACTIC_DRILLS[tacticIdx];

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 66, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 820, maxHeight: '91vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 24px 60px rgba(0,0,0,0.75)' }}>
        <div style={{ padding: '16px 20px', background: '#1f1e1b', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#81b64c' }}>🎓 ChessArena Learning Center</h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>Interactive openings, tactical puzzles, endgame drills & core chess strategy</div>
          </div>
          <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 12px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '10px 16px', background: '#21201d', borderBottom: '1px solid #383632' }}>
          {[
            { id: 'openings', label: '📖 Opening Explorer' },
            { id: 'tactics', label: '⚔️ Tactical Patterns' },
            { id: 'endgames', label: '🎯 Endgame Drills' },
            { id: 'basics', label: '♟️ Core Principles' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                flex: 1,
                minWidth: 135,
                padding: '9px 10px',
                borderRadius: 8,
                border: tab === t.id ? '1.5px solid #81b64c' : '1px solid #45423d',
                background: tab === t.id ? '#363d2e' : '#302e2b',
                color: tab === t.id ? '#81b64c' : '#fff',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 18 }}>
          {tab === 'openings' ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start', justifyContent: 'center' }}>
              <div style={{ width: '100%', maxWidth: 340 }}>
                <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid #45423d' }}>
                  <Chessboard options={{ ...boardOptions, position: openingGame.fen(), allowDragging: false }} />
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  <button onClick={() => setOpeningStep(0)} disabled={openingStep === 0} style={{ flex: 1, padding: '8px 0', background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 6, cursor: 'pointer' }}>⏮ Start</button>
                  <button onClick={() => setOpeningStep((s) => Math.max(0, s - 1))} disabled={openingStep === 0} style={{ flex: 1, padding: '8px 0', background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 6, cursor: 'pointer' }}>◀ Prev</button>
                  <button
                    onClick={() => {
                      if (openingStep < selectedOpening.steps.length) {
                        setOpeningStep((s) => s + 1);
                        if (soundOn) playSound('move');
                      }
                    }}
                    disabled={openingStep >= selectedOpening.steps.length}
                    style={{ flex: 1, padding: '8px 0', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 800, cursor: 'pointer' }}
                  >
                    Next ▶
                  </button>
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {OPENINGS.map((op) => (
                    <button
                      key={op.id}
                      onClick={() => setSelectedOpening(op)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 6,
                        border: selectedOpening.id === op.id ? '1.5px solid #f7c631' : '1px solid #45423d',
                        background: selectedOpening.id === op.id ? '#3a3525' : '#302e2b',
                        color: selectedOpening.id === op.id ? '#f7c631' : '#dcdad5',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {op.name}
                    </button>
                  ))}
                </div>

                <div style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 10, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <strong style={{ fontSize: 16 }}>{selectedOpening.name}</strong>
                    <span style={{ background: '#1f1e1b', color: '#81b64c', fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 4 }}>
                      ECO {selectedOpening.eco} • {selectedOpening.level}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12, color: '#bab8b2', lineHeight: 1.45 }}>{selectedOpening.summary}</p>
                </div>

                <div style={{ background: '#1f1e1b', borderLeft: '4px solid #81b64c', borderRadius: 8, padding: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#81b64c', marginBottom: 4 }}>
                    {currentStepInfo
                      ? `Move ${openingStep}: ${Math.ceil(openingStep / 2)}${openingStep % 2 === 1 ? '.' : '...'} ${currentStepInfo.san}`
                      : 'Starting Position — Click "Next ▶" to learn each move'}
                  </div>
                  <div style={{ fontSize: 13, color: '#eae8e3', lineHeight: 1.45 }}>
                    {currentStepInfo ? currentStepInfo.note : 'Step through the moves to see how each piece develops with purpose.'}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {selectedOpening.steps.map((st, idx) => (
                    <button
                      key={idx}
                      onClick={() => setOpeningStep(idx + 1)}
                      style={{
                        padding: '4px 9px',
                        borderRadius: 5,
                        fontFamily: 'monospace',
                        fontWeight: 800,
                        fontSize: 12,
                        border: '1px solid #45423d',
                        background: openingStep === idx + 1 ? '#81b64c' : '#302e2b',
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      {Math.ceil((idx + 1) / 2)}{idx % 2 === 0 ? '.' : '...'} {st.san}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : tab === 'tactics' ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start', justifyContent: 'center' }}>
              <div style={{ width: '100%', maxWidth: 340 }}>
                <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid #45423d' }}>
                  <Chessboard options={{ ...boardOptions, position: tacticFen, allowDragging: !tacticSolved, onPieceDrop: handleTacticDrop }} />
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ background: '#3a3525', color: '#f7c631', padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 900 }}>
                    Pattern {tacticIdx + 1} / {TACTIC_DRILLS.length} • {currentDrill.theme}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => loadTactic(tacticIdx - 1)} style={{ background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}>◀</button>
                    <button onClick={() => loadTactic(tacticIdx + 1)} style={{ background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}>▶</button>
                  </div>
                </div>

                <div style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 10, padding: 14 }}>
                  <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 900 }}>{currentDrill.title}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: '#eae8e3', lineHeight: 1.45 }}>{currentDrill.prompt}</p>
                </div>

                {tacticMsg && (
                  <div style={{ padding: 12, borderRadius: 8, background: tacticSolved ? '#363d2e' : '#3b2424', border: `1px solid ${tacticSolved ? '#81b64c' : '#ca3431'}`, color: tacticSolved ? '#81b64c' : '#ff6b6b', fontWeight: 800, fontSize: 13 }}>
                    {tacticMsg}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => setShowHint((h) => !h)} style={{ background: '#302e2b', color: '#f7c631', border: '1px solid #45423d', borderRadius: 7, padding: '8px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
                    💡 {showHint ? 'Hide Hint' : 'Show Hint'}
                  </button>
                  <button onClick={() => loadTactic(tacticIdx)} style={{ background: '#302e2b', color: '#dcdad5', border: '1px solid #45423d', borderRadius: 7, padding: '8px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    ↻ Reset
                  </button>
                  {tacticSolved && (
                    <button onClick={() => loadTactic(tacticIdx + 1)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 7, padding: '8px 14px', fontSize: 12, fontWeight: 900, cursor: 'pointer' }}>
                      Next Tactic →
                    </button>
                  )}
                </div>

                {showHint && (
                  <div style={{ background: '#1f1e1b', borderLeft: '3px solid #f7c631', padding: 10, borderRadius: 6, fontSize: 12, color: '#dcdad5' }}>
                    💡 {currentDrill.hint}
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'endgames' ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start', justifyContent: 'center' }}>
              <div style={{ width: '100%', maxWidth: 340 }}>
                <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid #45423d' }}>
                  <Chessboard options={{ ...boardOptions, position: endgameFen, allowDragging: !endgameStatus, onPieceDrop: handleEndgameDrop }} />
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {ENDGAME_DRILLS.map((eg) => (
                    <button
                      key={eg.id}
                      onClick={() => loadEndgame(eg)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 6,
                        border: selectedEndgame.id === eg.id ? '1.5px solid #81b64c' : '1px solid #45423d',
                        background: selectedEndgame.id === eg.id ? '#363d2e' : '#302e2b',
                        color: selectedEndgame.id === eg.id ? '#81b64c' : '#dcdad5',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {eg.title}
                    </button>
                  ))}
                </div>

                <div style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 10, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <strong style={{ fontSize: 16 }}>{selectedEndgame.title}</strong>
                    <span style={{ background: '#1f1e1b', color: '#f7c631', fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 4 }}>
                      {selectedEndgame.difficulty}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: '#eae8e3', lineHeight: 1.45 }}>{selectedEndgame.goal}</p>
                </div>

                {endgameStatus && (
                  <div style={{ padding: 12, borderRadius: 8, background: '#363d2e', border: '1px solid #81b64c', color: '#81b64c', fontWeight: 900, fontSize: 13 }}>
                    {endgameStatus}
                  </div>
                )}

                <button onClick={() => loadEndgame(selectedEndgame)} style={{ alignSelf: 'flex-start', background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 7, padding: '8px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
                  ↻ Reset Endgame Position
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
              {FUNDAMENTALS.map((rule, i) => (
                <div key={i} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 15, fontWeight: 900, color: '#81b64c' }}>
                    {rule.icon} {rule.title}
                  </div>
                  <div style={{ fontSize: 13, color: '#eae8e3', lineHeight: 1.45 }}>{rule.text}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}