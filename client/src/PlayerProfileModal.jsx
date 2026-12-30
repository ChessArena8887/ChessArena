import { useState, useEffect } from 'react';
import { supabase } from './supabase';

export default function PlayerProfileModal({ currentUser, targetUserId, fallbackProfile, onReviewSavedGame, onReportPlayer, onClose }) {
  const [targetProfile, setTargetProfile] = useState(fallbackProfile || null);
  const [matches, setMatches] = useState([]);
  const [friendStatus, setFriendStatus] = useState('loading'); // 'self' | 'none' | 'pending_sent' | 'pending_received' | 'accepted' | 'unavailable'
  const [friendshipRow, setFriendshipRow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyFriend, setBusyFriend] = useState(false);

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      let resolvedId = targetUserId || fallbackProfile?.userId || fallbackProfile?.id || null;

      if (!resolvedId && fallbackProfile?.username) {
        const { data: byName } = await supabase
          .from('profiles')
          .select('*')
          .ilike('username', fallbackProfile.username)
          .limit(1)
          .maybeSingle();
        if (byName) {
          resolvedId = byName.id;
          setTargetProfile(byName);
        }
      } else if (resolvedId) {
        const { data: prof } = await supabase.from('profiles').select('*').eq('id', resolvedId).maybeSingle();
        if (prof) setTargetProfile(prof);
      }

      if (resolvedId) {
        const { data: hist } = await supabase
          .from('match_history')
          .select('*')
          .eq('user_id', resolvedId)
          .order('created_at', { ascending: false })
          .limit(12);
        setMatches(hist || []);
      }

      if (!currentUser || !resolvedId) {
        setFriendStatus('unavailable');
      } else if (currentUser.id === resolvedId) {
        setFriendStatus('self');
      } else {
        const { data: rel } = await supabase
          .from('friendships')
          .select('*')
          .or(`and(requester_id.eq.${currentUser.id},addressee_id.eq.${resolvedId}),and(requester_id.eq.${resolvedId},addressee_id.eq.${currentUser.id})`)
          .limit(1)
          .maybeSingle();

        if (!rel) {
          setFriendStatus('none');
          setFriendshipRow(null);
        } else {
          setFriendshipRow(rel);
          if (rel.status === 'accepted') setFriendStatus('accepted');
          else if (rel.requester_id === currentUser.id) setFriendStatus('pending_sent');
          else setFriendStatus('pending_received');
        }
      }

      setLoading(false);
    };

    loadAll();
  }, [currentUser, targetUserId, fallbackProfile]);

  const handleAddFriend = async () => {
    const destId = targetProfile?.id || targetUserId;
    if (!currentUser || !destId || busyFriend) return;
    setBusyFriend(true);
    const { data } = await supabase
      .from('friendships')
      .insert({ requester_id: currentUser.id, addressee_id: destId, status: 'pending' })
      .select()
      .single();
    if (data) {
      setFriendshipRow(data);
      setFriendStatus('pending_sent');
    }
    setBusyFriend(false);
  };

  const handleAcceptFriend = async () => {
    if (!friendshipRow || busyFriend) return;
    setBusyFriend(true);
    await supabase.from('friendships').update({ status: 'accepted' }).eq('id', friendshipRow.id);
    setFriendStatus('accepted');
    setBusyFriend(false);
  };

  const name = targetProfile?.username || 'Player';
  const flag = targetProfile?.country || '🇺🇸';
  const avatar = targetProfile?.avatar_url || '♟';
  const isImg = avatar.startsWith('data:') || avatar.startsWith('http');
  const wins = targetProfile?.wins || 0;
  const losses = targetProfile?.losses || 0;
  const draws = targetProfile?.draws || 0;
  const totalGames = wins + losses + draws;
  const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;

  const roleBadge = (r) => {
    if (r === 'owner') return <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>👑 OWNER</span>;
    if (r === 'head_of_staff') return <span style={{ background: '#a855f7', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🎖️ HEAD OF STAFF</span>;
    if (r === 'mod') return <span style={{ background: '#3b82f6', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🛡️ STAFF</span>;
    return null;
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 62, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 560, maxHeight: '88vh', overflowY: 'auto', padding: 24, color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 54, height: 54, borderRadius: 10, background: '#81b64c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, overflow: 'hidden', flexShrink: 0 }}>
              {isImg ? <img src={avatar} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : avatar}
            </div>
            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{name}</h2>
                <span style={{ fontSize: 18 }}>{flag}</span>
                {roleBadge(targetProfile?.role)}
              </div>
              <div style={{ fontSize: 12, color: '#9b9892', marginTop: 4 }}>
                🔥 {targetProfile?.daily_streak || 1}-Day Streak • {totalGames} Rated Games ({winRate}% Win Rate)
              </div>
            </div>
          </div>

          <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
        </div>

        {friendStatus !== 'self' && friendStatus !== 'unavailable' && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {friendStatus === 'accepted' ? (
              <div style={{ flex: 1, background: '#363d2e', border: '1px solid #81b64c', color: '#81b64c', borderRadius: 8, padding: '9px 12px', textAlign: 'center', fontWeight: 800, fontSize: 13 }}>
                ✓ Friends
              </div>
            ) : friendStatus === 'pending_sent' ? (
              <div style={{ flex: 1, background: '#302e2b', border: '1px solid #45423d', color: '#f7c631', borderRadius: 8, padding: '9px 12px', textAlign: 'center', fontWeight: 800, fontSize: 13 }}>
                ⏳ Friend Request Sent
              </div>
            ) : friendStatus === 'pending_received' ? (
              <button onClick={handleAcceptFriend} disabled={busyFriend} style={{ flex: 1, background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 12px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
                ✓ Accept Friend Request
              </button>
            ) : (
              <button onClick={handleAddFriend} disabled={busyFriend} style={{ flex: 1, background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 12px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
                ➕ Add Friend
              </button>
            )}

            {onReportPlayer && (
              <button onClick={() => onReportPlayer(name)} style={{ background: '#302e2b', color: '#ff6b6b', border: '1px solid #45423d', borderRadius: 8, padding: '9px 12px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
                🚨 Report
              </button>
            )}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 14 }}>
          <div style={{ background: '#302e2b', padding: 10, borderRadius: 8, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: '#9b9892', fontWeight: 700 }}>⚡ BULLET</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#f7c631', fontFamily: 'monospace' }}>{targetProfile?.bullet_elo ?? targetProfile?.elo ?? 800}</div>
          </div>
          <div style={{ background: '#302e2b', padding: 10, borderRadius: 8, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: '#9b9892', fontWeight: 700 }}>🔥 BLITZ</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#81b64c', fontFamily: 'monospace' }}>{targetProfile?.blitz_elo ?? targetProfile?.elo ?? 800}</div>
          </div>
          <div style={{ background: '#302e2b', padding: 10, borderRadius: 8, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: '#9b9892', fontWeight: 700 }}>⏱️ RAPID</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#5c8bb0', fontFamily: 'monospace' }}>{targetProfile?.rapid_elo ?? targetProfile?.elo ?? 800}</div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-around', background: '#1f1e1b', padding: '10px 12px', borderRadius: 8, marginBottom: 16, fontSize: 12, fontWeight: 800 }}>
          <span style={{ color: '#81b64c' }}>Wins: {wins}</span>
          <span style={{ color: '#ff6b6b' }}>Losses: {losses}</span>
          <span style={{ color: '#bab8b2' }}>Draws: {draws}</span>
          <span style={{ color: '#1baca6' }}>!! {targetProfile?.brilliant_count || 0}</span>
        </div>

        <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>RECENT GAME HISTORY ({matches.length})</div>
        {loading ? (
          <div style={{ textAlign: 'center', color: '#9b9892', padding: 16, fontSize: 12 }}>Loading player stats & match history...</div>
        ) : matches.length === 0 ? (
          <div style={{ background: '#302e2b', borderRadius: 8, padding: 16, textAlign: 'center', fontSize: 12, color: '#9b9892' }}>
            No saved games on record yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {matches.map((m) => (
              <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#302e2b', padding: '8px 12px', borderRadius: 8, borderLeft: `4px solid ${m.result === 'win' ? '#81b64c' : m.result === 'loss' ? '#ca3431' : '#9b9892'}` }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>
                    vs {m.opponent_name} ({m.opponent_elo}) • <span style={{ color: m.result === 'win' ? '#81b64c' : m.result === 'loss' ? '#ff6b6b' : '#dcdad5' }}>{m.result?.toUpperCase()}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#9b9892' }}>
                    Accuracy: {m.accuracy ?? 100}% • {new Date(m.created_at).toLocaleDateString()}
                  </div>
                </div>
                {onReviewSavedGame && m.fen_history?.length > 1 && (
                  <button
                    onClick={() => { onClose(); onReviewSavedGame(m); }}
                    style={{ background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                  >
                    🔍 Review
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
