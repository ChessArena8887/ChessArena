import { useState, useEffect } from 'react';
import { supabase } from './supabase';

export default function StatsModal({ user, profile, onReviewSavedGame, onClose }) {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase
      .from('match_history')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(25)
      .then(({ data }) => {
        if (!active) return;
        setGames(data || []);
        setLoading(false);
      });
    return () => { active = false; };
  }, [user]);

  const bulletElo = profile?.bullet_elo ?? profile?.elo ?? 800;
  const blitzElo = profile?.blitz_elo ?? profile?.elo ?? 800;
  const rapidElo = profile?.rapid_elo ?? profile?.elo ?? 800;

  const totalGames = (profile?.wins || 0) + (profile?.losses || 0) + (profile?.draws || 0);
  const winRate = totalGames > 0 ? Math.round(((profile?.wins || 0) / totalGames) * 100) : 0;

  const formatTcLabel = (sec) => {
    if (sec === 60) return '⚡ Bullet (1m)';
    if (sec === 600) return '⏱️ Rapid (10m)';
    return '🔥 Blitz (3m)';
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 55, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 680, maxHeight: '88vh', overflowY: 'auto', padding: 24, color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>📊 Player Stats & Game History</h2>
          <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}>✕ Close</button>
        </div>

        {/* Bullet / Blitz / Rapid Ratings */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }}>
          {[
            { icon: '⚡', name: 'Bullet (1 Min)', elo: bulletElo, color: '#f7c631' },
            { icon: '🔥', name: 'Blitz (3 Min)', elo: blitzElo, color: '#81b64c' },
            { icon: '⏱️', name: 'Rapid (10 Min)', elo: rapidElo, color: '#5c8bb0' },
          ].map((tier) => (
            <div key={tier.name} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 10, padding: '14px 12px', textAlign: 'center' }}>
              <div style={{ fontSize: 20 }}>{tier.icon}</div>
              <div style={{ fontSize: 12, color: '#9b9892', fontWeight: 700, marginTop: 4 }}>{tier.name}</div>
              <div style={{ fontSize: 24, fontWeight: 900, fontFamily: 'monospace', color: tier.color, marginTop: 4 }}>{tier.elo}</div>
            </div>
          ))}
        </div>

        {/* Overall Record & Move Quality Totals */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 18 }}>
          <div style={{ background: '#1f1e1b', border: '1px solid #383632', borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>OVERALL RATED RECORD</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 800 }}>
              <span>Wins: <strong style={{ color: '#81b64c' }}>{profile?.wins || 0}</strong></span>
              <span>Losses: <strong style={{ color: '#ff6b6b' }}>{profile?.losses || 0}</strong></span>
              <span>Draws: <strong>{profile?.draws || 0}</strong></span>
              <span>Win %: <strong style={{ color: '#81b64c' }}>{winRate}%</strong></span>
            </div>
          </div>

          <div style={{ background: '#1f1e1b', border: '1px solid #383632', borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>ALL-TIME MOVE BADGES</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 800 }}>
              <span title="Brilliant Moves" style={{ color: '#1baca6' }}>!! {profile?.brilliant_count || 0}</span>
              <span title="Great Moves" style={{ color: '#5c8bb0' }}>! {profile?.great_count || 0}</span>
              <span title="Best Moves" style={{ color: '#81b64c' }}>★ {profile?.best_count || 0}</span>
              <span title="Tricky Moves" style={{ color: '#a855f7' }}>!? {profile?.tricky_count || 0}</span>
              <span title="Misses" style={{ color: '#ee5253' }}>✕ {profile?.miss_count || 0}</span>
            </div>
          </div>
        </div>

        {/* Saved Game History List */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>RECENT GAME HISTORY</div>
          {loading ? (
            <div style={{ background: '#302e2b', borderRadius: 8, padding: 20, textAlign: 'center', fontSize: 13, color: '#9b9892' }}>
              Loading match history...
            </div>
          ) : games.length === 0 ? (
            <div style={{ background: '#302e2b', borderRadius: 8, padding: 20, textAlign: 'center', fontSize: 13, color: '#9b9892' }}>
              No completed games recorded yet. Finish an online or bot match to see it here!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {games.map((g) => {
                const isWin = g.result === 'win';
                const isLoss = g.result === 'loss';
                const badgeColor = isWin ? '#81b64c' : isLoss ? '#ff6b6b' : '#bab8b2';
                const resultLabel = isWin ? 'WIN' : isLoss ? 'LOSS' : 'DRAW';
                const hasReplay = Array.isArray(g.moves) && g.moves.length > 0 && Array.isArray(g.fen_history) && g.fen_history.length > 1;

                return (
                  <div key={g.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, background: '#302e2b', padding: '10px 14px', borderRadius: 8, borderLeft: `4px solid ${badgeColor}` }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ background: '#262522', color: badgeColor, fontWeight: 900, fontSize: 11, padding: '2px 7px', borderRadius: 4 }}>
                          {resultLabel}
                        </span>
                        <span style={{ fontWeight: 800, fontSize: 14 }}>
                          vs {g.opponent_name} ({g.opponent_elo})
                        </span>
                        {g.mode === 'online' && (
                          <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 12, color: g.elo_delta >= 0 ? '#81b64c' : '#ff6b6b' }}>
                            {g.elo_delta >= 0 ? `+${g.elo_delta}` : g.elo_delta}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: '#9b9892', marginTop: 4, display: 'flex', gap: 10 }}>
                        <span>{g.mode === 'bot' ? '🤖 Bot (Unrated)' : formatTcLabel(g.time_control)}</span>
                        <span>🎯 {g.accuracy}% Acc</span>
                        {g.brilliants > 0 && <span style={{ color: '#1baca6', fontWeight: 800 }}>!! {g.brilliants} Brilliant</span>}
                        <span>{new Date(g.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>

                    {hasReplay && (
                      <button
                        onClick={() => onReviewSavedGame(g)}
                        style={{ background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                      >
                        🔍 Review
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
