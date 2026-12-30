import { useState, useEffect } from 'react';

export default function TournamentsModal({ socket, tournaments, user, profile, onJoinTournament, onClose }) {
  const [selectedId, setSelectedId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [now, setNow] = useState(Date.now());

  const [title, setTitle] = useState('');
  const [tc, setTc] = useState(180);
  const [duration, setDuration] = useState(20);

  useEffect(() => {
    socket.emit('getTournaments');
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [socket]);

  useEffect(() => {
    if (!selectedId && tournaments.length > 0) {
      setSelectedId(tournaments[0].id);
    }
  }, [tournaments, selectedId]);

  const activeTourney = tournaments.find((t) => t.id === selectedId) || tournaments[0] || null;
  const myKey = user?.id || socket.id;
  const myEntry = activeTourney?.standings?.find((s) => s.playerKey === myKey || s.userId === user?.id);

  const formatCountdown = (endsAt) => {
    const rem = Math.max(0, Math.floor((endsAt - now) / 1000));
    const m = Math.floor(rem / 60);
    const s = rem % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const tcBadge = (sec) => (sec === 60 ? '⚡ 1m Bullet' : sec === 600 ? '⏱️ 10m Rapid' : '🔥 3m Blitz');
  const medal = (idx) => (idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`);

  const handleCreate = (e) => {
    e.preventDefault();
    socket.emit('createTournament', {
      title: title.trim() || 'Community Arena Tournament',
      timeControl: tc,
      durationMinutes: duration,
      createdBy: profile?.username || user?.email?.split('@')[0] || 'Player',
    });
    setTitle('');
    setShowCreate(false);
  };

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 66, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 740, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 22px 55px rgba(0,0,0,0.7)' }}>
        <div style={{ padding: '16px 20px', background: '#1f1e1b', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#f7c631' }}>🏟️ Live Arena Tournaments</h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>
              Win = +2 pts • Draw = +1 pt • 3+ Win Streak = +1 Bonus pt • Instant Auto-Pairing
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => setShowCreate((s) => !s)}
              style={{ background: showCreate ? '#3d3b37' : '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
            >
              {showCreate ? '✕ Cancel' : '+ Host Arena'}
            </button>
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
          </div>
        </div>

        {showCreate && (
          <form onSubmit={handleCreate} style={{ padding: 14, background: '#1f1e1b', borderBottom: '1px solid #45423d', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <input
              required
              maxLength={48}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Arena Name (e.g. Friday Night Blitz Arena)"
              style={{ flex: 2, minWidth: 200, padding: '8px 11px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
            />
            <select value={tc} onChange={(e) => setTc(Number(e.target.value))} style={{ padding: '8px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12, fontWeight: 700 }}>
              <option value={60}>⚡ 1 Min Bullet</option>
              <option value={180}>🔥 3 Min Blitz</option>
              <option value={600}>⏱️ 10 Min Rapid</option>
            </select>
            <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} style={{ padding: '8px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12, fontWeight: 700 }}>
              <option value={10}>10 Mins</option>
              <option value={15}>15 Mins</option>
              <option value={30}>30 Mins</option>
              <option value={60}>60 Mins</option>
            </select>
            <button type="submit" style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 14px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
              🚀 Launch Arena
            </button>
          </form>
        )}

        <div style={{ display: 'flex', gap: 6, padding: '10px 16px', background: '#21201d', borderBottom: '1px solid #383632', overflowX: 'auto' }}>
          {tournaments.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              style={{
                padding: '7px 12px',
                borderRadius: 8,
                border: activeTourney?.id === t.id ? '1.5px solid #f7c631' : '1px solid #45423d',
                background: activeTourney?.id === t.id ? '#3a3525' : '#302e2b',
                color: '#fff',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {t.status === 'active' ? '🟢' : '🏁'} {t.title} ({t.playerCount})
            </button>
          ))}
        </div>

        {activeTourney ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', background: '#2b2926', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 17, fontWeight: 900 }}>{activeTourney.title}</span>
                  <span style={{ background: '#1f1e1b', color: '#81b64c', padding: '2px 8px', borderRadius: 5, fontSize: 11, fontWeight: 800 }}>
                    {tcBadge(activeTourney.timeControl)}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#bab8b2', marginTop: 3 }}>
                  Hosted by {activeTourney.createdBy} • {activeTourney.playerCount} players •{' '}
                  {activeTourney.status === 'active'
                    ? <strong style={{ color: '#f7c631' }}>⏱️ Time Left: {formatCountdown(activeTourney.endsAt)}</strong>
                    : <strong style={{ color: '#ff6b6b' }}>Tournament Finished</strong>}
                </div>
              </div>

              {activeTourney.status === 'active' && (
                myEntry?.seeking ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#81b64c' }}>⏳ Pairing opponent...</span>
                    <button
                      onClick={() => socket.emit('leaveTournamentQueue', { tournamentId: activeTourney.id, userId: user?.id || null })}
                      style={{ background: '#3b2424', color: '#ff6b6b', border: '1px solid #ca3431', borderRadius: 7, padding: '8px 12px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                    >
                      Pause
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => onJoinTournament(activeTourney)}
                    style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontWeight: 900, fontSize: 14, cursor: 'pointer' }}
                  >
                    {myEntry ? '⚔️ Play Next Arena Game' : '🏟️ Join Arena & Pair'}
                  </button>
                )
              )}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#9b9892', marginBottom: 2 }}>LIVE ARENA STANDINGS</div>
              {activeTourney.standings.length === 0 ? (
                <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>
                  No players in the arena yet. Click <strong>🏟️ Join Arena & Pair</strong> to enter!
                </div>
              ) : activeTourney.standings.map((p, idx) => (
                <div
                  key={p.playerKey}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: 8,
                    background: p.playerKey === myKey ? '#363d2e' : '#302e2b',
                    border: idx === 0 ? '1px solid #f7c631' : '1px solid #383632',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 30, textAlign: 'center', fontFamily: 'monospace', fontWeight: 900, fontSize: idx < 3 ? 17 : 13, color: idx === 0 ? '#f7c631' : '#9b9892' }}>
                      {medal(idx)}
                    </span>
                    <span style={{ fontSize: 18 }}>{p.avatar_url || '♟'}</span>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14, color: '#fff', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>{p.username} {p.country}</span>
                        <span style={{ fontSize: 12, color: '#9b9892' }}>({p.elo})</span>
                        {p.streak >= 2 && <span style={{ color: '#f7c631', fontSize: 11 }}>🔥 {p.streak} streak</span>}
                        {p.inGame && <span style={{ background: '#25313c', color: '#60a5fa', fontSize: 10, padding: '1px 6px', borderRadius: 4 }}>PLAYING</span>}
                        {p.seeking && !p.inGame && <span style={{ background: '#363d2e', color: '#81b64c', fontSize: 10, padding: '1px 6px', borderRadius: 4 }}>PAIRING</span>}
                      </div>
                      <div style={{ fontSize: 11, color: '#9b9892' }}>{p.wins}W / {p.draws}D / {p.losses}L</div>
                    </div>
                  </div>

                  <div style={{ background: '#1f1e1b', border: '1px solid #45423d', color: idx === 0 ? '#f7c631' : '#81b64c', fontFamily: 'monospace', fontWeight: 900, fontSize: 15, padding: '5px 11px', borderRadius: 6 }}>
                    {p.points} pts
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ padding: 34, textAlign: 'center', color: '#9b9892' }}>Loading tournaments...</div>
        )}
      </div>
    </div>
  );
}
