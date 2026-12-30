$specCode = @'
import { useEffect } from 'react';

export default function SpectateModal({ socket, liveGames, onWatchGame, onClose }) {
  useEffect(() => {
    socket.emit('getLiveGames');
  }, [socket]);

  const tcLabel = (sec) => {
    if (sec === 60) return '⚡ 1m Bullet';
    if (sec === 600) return '⏱️ 10m Rapid';
    return '🔥 3m Blitz';
  };

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 64, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 600, maxHeight: '86vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #383632', background: '#1f1e1b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>👁️ ChessArena Live TV</h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>
              Watch ongoing online games in real time ({liveGames.length} live)
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => socket.emit('getLiveGames')} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#81b64c', borderRadius: 6, padding: '5px 10px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>↻ Refresh</button>
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {liveGames.length === 0 ? (
            <div style={{ padding: 34, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>
              No live online games in progress right now. Start a match or check back soon!
            </div>
          ) : liveGames.map((g) => (
            <div key={g.roomId} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 10, padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 800 }}>
                  <span>⬜ {g.white.username} <span style={{ color: '#81b64c' }}>({g.white.elo})</span></span>
                  <span style={{ color: '#9b9892', fontSize: 12 }}>vs</span>
                  <span>⬛ {g.black.username} <span style={{ color: '#81b64c' }}>({g.black.elo})</span></span>
                </div>
                <div style={{ fontSize: 11, color: '#bab8b2', display: 'flex', gap: 10 }}>
                  <span>{tcLabel(g.timeControl)}</span>
                  <span>• Move {Math.ceil(g.moveCount / 2)}</span>
                  <span>• 👁️ {g.spectators} watching</span>
                </div>
              </div>

              <button
                onClick={() => onWatchGame(g.roomId)}
                style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 14px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
              >
                👁️ Watch Live
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
'@
[System.IO.File]::WriteAllText("$PWD\client\src\SpectateModal.jsx", $specCode, (New-Object System.Text.UTF8Encoding $false))
