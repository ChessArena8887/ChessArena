Set-Content -Path "client/src/LeaderboardModal.jsx" -Value @'
import { useState, useEffect } from 'react';
import { supabase } from './supabase';

const TABS = [
  { id: 'blitz_elo', label: '🔥 Blitz', field: 'blitz_elo', suffix: 'Elo' },
  { id: 'bullet_elo', label: '⚡ Bullet', field: 'bullet_elo', suffix: 'Elo' },
  { id: 'rapid_elo', label: '⏱️ Rapid', field: 'rapid_elo', suffix: 'Elo' },
  { id: 'brilliant_count', label: '!! Brilliants', field: 'brilliant_count', suffix: '!!' },
];

export default function LeaderboardModal({ currentUser, onSelectPlayer, onClose }) {
  const [activeTab, setActiveTab] = useState('blitz_elo');
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  const tabInfo = TABS.find((t) => t.id === activeTab) || TABS[0];

  useEffect(() => {
    let cancelled = false;
    async function fetchLeaderboard() {
      setLoading(true);
      const { data } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, country, role, elo, bullet_elo, blitz_elo, rapid_elo, wins, losses, draws, brilliant_count, daily_streak')
        .eq('is_banned', false)
        .order(tabInfo.field, { ascending: false, nullsFirst: false })
        .limit(50);

      if (!cancelled) {
        setPlayers(data || []);
        setLoading(false);
      }
    }
    fetchLeaderboard();
    return () => { cancelled = true; };
  }, [activeTab, tabInfo.field]);

  const roleTag = (r) => {
    if (r === 'owner') return <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 9, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>👑 OWNER</span>;
    if (r === 'head_of_staff') return <span style={{ background: '#a855f7', color: '#fff', fontSize: 9, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>🎖️ HEAD</span>;
    if (r === 'mod') return <span style={{ background: '#3b82f6', color: '#fff', fontSize: 9, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>🛡️ MOD</span>;
    return null;
  };

  const rankMedal = (idx) => {
    if (idx === 0) return '🥇';
    if (idx === 1) return '🥈';
    if (idx === 2) return '🥉';
    return `#${idx + 1}`;
  };

  const myIndex = currentUser ? players.findIndex((p) => p.id === currentUser.id) : -1;

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 62, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 620, maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #383632', background: '#1f1e1b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>🏆 Global Leaderboard</h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>
              Top 50 ChessArena players • Click any player to view profile
            </div>
          </div>
          <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
        </div>

        <div style={{ display: 'flex', gap: 6, padding: '12px 16px', background: '#22211e', borderBottom: '1px solid #383632' }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                flex: 1,
                padding: '9px 6px',
                borderRadius: 8,
                border: activeTab === t.id ? '2px solid #81b64c' : '1px solid #45423d',
                background: activeTab === t.id ? '#363d2e' : '#302e2b',
                color: '#fff',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {myIndex >= 0 && (
          <div style={{ background: 'rgba(129, 182, 76, 0.14)', borderBottom: '1px solid #81b64c', padding: '7px 16px', fontSize: 12, fontWeight: 800, color: '#81b64c', display: 'flex', justifyContent: 'space-between' }}>
            <span>Your Current Rank: #{myIndex + 1}</span>
            <span>{players[myIndex][tabInfo.field] ?? (tabInfo.id === 'brilliant_count' ? 0 : 800)} {tabInfo.suffix}</span>
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {loading ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>Loading rankings...</div>
          ) : players.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No ranked players found yet.</div>
          ) : players.map((p, idx) => {
            const isMe = currentUser && p.id === currentUser.id;
            const avatar = p.avatar_url || '♟';
            const isImg = avatar.startsWith('data:') || avatar.startsWith('http');
            const scoreVal = p[tabInfo.field] ?? (tabInfo.id === 'brilliant_count' ? 0 : (p.elo ?? 800));
            const totalGames = (p.wins || 0) + (p.losses || 0) + (p.draws || 0);

            return (
              <div
                key={p.id}
                onClick={() => onSelectPlayer && onSelectPlayer(p)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: isMe ? '#363d2e' : idx < 3 ? '#2d2b27' : '#302e2b',
                  border: isMe ? '1.5px solid #81b64c' : idx === 0 ? '1px solid #f7c631' : '1px solid #383632',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div style={{ width: 32, textAlign: 'center', fontWeight: 900, fontSize: idx < 3 ? 18 : 13, color: idx === 0 ? '#f7c631' : idx < 3 ? '#fff' : '#9b9892', fontFamily: 'monospace' }}>
                    {rankMedal(idx)}
                  </div>

                  <div style={{ width: 32, height: 32, borderRadius: 6, background: '#81b64c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, overflow: 'hidden', flexShrink: 0 }}>
                    {isImg ? <img src={avatar} alt={p.username} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : avatar}
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800, fontSize: 14, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.username || 'Player'}
                      </span>
                      <span style={{ fontSize: 14 }}>{p.country || '🇺🇸'}</span>
                      {roleTag(p.role)}
                      {isMe && <span style={{ fontSize: 10, fontWeight: 900, color: '#81b64c' }}>(YOU)</span>}
                    </div>
                    <div style={{ fontSize: 11, color: '#9b9892' }}>
                      {p.wins || 0}W / {p.losses || 0}L / {p.draws || 0}D ({totalGames} games)
                    </div>
                  </div>
                </div>

                <div style={{ background: '#1f1e1b', border: '1px solid #45423d', padding: '5px 10px', borderRadius: 6, fontFamily: 'monospace', fontWeight: 900, fontSize: 13, color: idx === 0 ? '#f7c631' : '#81b64c', flexShrink: 0 }}>
                  {scoreVal} {tabInfo.suffix}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
'@
