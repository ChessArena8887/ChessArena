import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';
import { checkAndFilterCommunityText } from './chatFilter';

const CLUB_ICONS = ['♟️', '♞', '👑', '🔥', '⚡', '🏆', '🛡️', '🎯', '🦁', '🐉'];
// Add any specific restricted words or phrases you want to block into this list
const BLOCKED_WORDS = ['badword1', 'badword2', 'spamword', 'kys'];

function sanitizePost(raw) {
  const clean = String(raw || '').trim().slice(0, 240);
  if (!clean) return { ok: false, reason: 'Message cannot be empty.' };
  if (/(https?:\/\/|www\.|\.[a-z]{2,}\/)/i.test(clean)) {
    return { ok: false, reason: 'External links are blocked in Community Chat.' };
  }
  const lower = clean.toLowerCase();
  if (BLOCKED_WORDS.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
    return { ok: false, reason: 'Message blocked by ChessArena Community Filter.' };
  }
  return { ok: true, text: clean };
}

export default function ClubsModal({ user, profile, initialView = 'browse', onSelectPlayer, onClose }) {
  const [view, setView] = useState(initialView); // 'browse' | 'leaderboard' | 'create' | 'club'
  const [clubSubTab, setClubSubTab] = useState('wall'); // 'wall' | 'members'
  const [lbMetric, setLbMetric] = useState('totalElo'); // 'totalElo' | 'avgElo' | 'totalWins' | 'totalBrilliants'

  const [clubs, setClubs] = useState([]);
  const [rankedClubs, setRankedClubs] = useState([]);
  const [myClubIds, setMyClubIds] = useState(new Set());
  const [activeClub, setActiveClub] = useState(null);
  const [members, setMembers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [postInput, setPostInput] = useState('');
  const [filterError, setFilterError] = useState('');
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [icon, setIcon] = useState('♞');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const feedEndRef = useRef(null);
  const displayName = profile?.username || user?.email?.split('@')[0] || 'Player';

  const loadClubsAndRankings = async () => {
    setLoading(true);
    const [{ data: allClubs }, { data: allMembers }, { data: allProfiles }, { data: memberships }] = await Promise.all([
      supabase.from('clubs').select('*').order('member_count', { ascending: false }).limit(60),
      supabase.from('club_members').select('club_id, user_id, username, role'),
      supabase.from('profiles').select('id, username, avatar_url, country, elo, bullet_elo, blitz_elo, rapid_elo, wins, losses, draws, brilliant_count'),
      user ? supabase.from('club_members').select('club_id').eq('user_id', user.id) : Promise.resolve({ data: [] }),
    ]);

    const profileById = new Map((allProfiles || []).map((p) => [p.id, p]));
    const membersByClub = new Map();
    for (const m of (allMembers || [])) {
      if (!membersByClub.has(m.club_id)) membersByClub.set(m.club_id, []);
      membersByClub.get(m.club_id).push(m);
    }

    const enriched = (allClubs || []).map((c) => {
      const mems = membersByClub.get(c.id) || [];
      let totalElo = 0;
      let totalWins = 0;
      let totalBrilliants = 0;
      for (const m of mems) {
        const p = profileById.get(m.user_id);
        const bestElo = Math.max(p?.elo || 800, p?.blitz_elo || 800, p?.bullet_elo || 800, p?.rapid_elo || 800);
        totalElo += bestElo;
        totalWins += p?.wins || 0;
        totalBrilliants += p?.brilliant_count || 0;
      }
      const count = Math.max(1, mems.length);
      return {
        ...c,
        actualMemberCount: mems.length || c.member_count || 1,
        totalElo: mems.length > 0 ? totalElo : 800,
        avgElo: Math.round((mems.length > 0 ? totalElo : 800) / count),
        totalWins,
        totalBrilliants,
      };
    });

    setClubs(enriched);
    setRankedClubs(enriched);
    setMyClubIds(new Set((memberships || []).map((m) => m.club_id)));
    setLoading(false);
  };

  useEffect(() => {
    loadClubsAndRankings();
  }, [user]);

  const openClubRoom = async (club, initialTab = 'wall') => {
    setActiveClub(club);
    setClubSubTab(initialTab);
    setView('club');
    setFilterError('');

    const [{ data: mems }, { data: msgs }] = await Promise.all([
      supabase.from('club_members').select('*').eq('club_id', club.id).order('joined_at', { ascending: true }),
      supabase.from('club_messages').select('*').eq('club_id', club.id).order('created_at', { ascending: true }).limit(60),
    ]);

    const memIds = (mems || []).map((m) => m.user_id).filter(Boolean);
    const { data: memProfiles } = memIds.length > 0
      ? await supabase.from('profiles').select('id, username, avatar_url, country, elo, blitz_elo, wins, losses, draws, brilliant_count').in('id', memIds)
      : { data: [] };

    const pMap = new Map((memProfiles || []).map((p) => [p.id, p]));
    const enrichedMembers = (mems || []).map((m) => {
      const p = pMap.get(m.user_id) || {};
      return {
        ...m,
        avatar_url: p.avatar_url || '♟',
        country: p.country || '🇺🇸',
        elo: p.blitz_elo ?? p.elo ?? 800,
        wins: p.wins || 0,
        losses: p.losses || 0,
        brilliants: p.brilliant_count || 0,
      };
    }).sort((a, b) => b.elo - a.elo);

    setMembers(enrichedMembers);
    setMessages(msgs || []);
    setTimeout(() => {
      const box = feedEndRef.current?.parentElement;
      if (box) box.scrollTop = box.scrollHeight;
    }, 50);
  };

  const handleCreateClub = async (e) => {
    e.preventDefault();
    if (!user || creating) return;
    const nameCheck = await checkAndFilterCommunityText({ rawText: name, maxLen: 36, user, username: displayName, sourceLabel: 'Club Creation' }); if (!nameCheck.ok) { alert(nameCheck.reason); return; }
    const descCheck = await checkAndFilterCommunityText({ rawText: description || ('Welcome to ' + nameCheck.text + '!'), maxLen: 140, user, username: displayName, sourceLabel: 'Club Creation' }); if (!descCheck.ok) { alert(descCheck.reason); return; }
    const cleanName = nameCheck.text;
    const cleanTag = tag.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'CLUB';
    const cleanDesc = descCheck.text;
    if (!cleanName) return;

    setCreating(true);
    const { data: created, error } = await supabase
      .from('clubs')
      .insert({
        name: cleanName,
        tag: cleanTag,
        icon,
        description: cleanDesc || `Welcome to ${cleanName}!`,
        owner_id: user.id,
        owner_name: displayName,
        member_count: 1,
      })
      .select()
      .single();

    if (!error && created) {
      await supabase.from('club_members').insert({
        club_id: created.id,
        user_id: user.id,
        username: displayName,
        role: 'owner',
      });
      setName('');
      setTag('');
      setDescription('');
      await loadClubsAndRankings();
      openClubRoom(created);
    }
    setCreating(false);
  };

  const handleJoinClub = async (club) => {
    if (!user) return;
    if (myClubIds.has(club.id)) {
      openClubRoom(club);
      return;
    }

    const { error } = await supabase.from('club_members').insert({
      club_id: club.id,
      user_id: user.id,
      username: displayName,
      role: 'member',
    });

    if (!error) {
      const nextCount = (club.member_count || 1) + 1;
      await supabase.from('clubs').update({ member_count: nextCount }).eq('id', club.id);
      const updatedClub = { ...club, member_count: nextCount };
      await loadClubsAndRankings();
      openClubRoom(updatedClub);
    }
  };

  const handleLeaveClub = async (club) => {
    if (!user || club.owner_id === user.id) return;
    await supabase.from('club_members').delete().eq('club_id', club.id).eq('user_id', user.id);
    const nextCount = Math.max(1, (club.member_count || 1) - 1);
    await supabase.from('clubs').update({ member_count: nextCount }).eq('id', club.id);
    await loadClubsAndRankings();
    setView('browse');
    setActiveClub(null);
  };

  const handleSendPost = async (e) => {
    e.preventDefault();
    if (!user || !activeClub) return;
    setFilterError('');

    const check = await checkAndFilterCommunityText({ rawText: postInput, maxLen: 240, user, username: displayName, sourceLabel: 'Club: ' + activeClub.name });
    if (!check.ok) {
      setFilterError(check.reason);
      return;
    }

    const { data: inserted } = await supabase
      .from('club_messages')
      .insert({
        club_id: activeClub.id,
        user_id: user.id,
        username: displayName,
        avatar_url: profile?.avatar_url || '♟',
        text: check.text,
      })
      .select()
      .single();

    if (inserted) {
      setMessages((prev) => [...prev, inserted]);
      setPostInput('');
      setTimeout(() => {
        const box = feedEndRef.current?.parentElement;
        if (box) box.scrollTop = box.scrollHeight;
      }, 40);
    }
  };

  const sortedLeaderboard = [...rankedClubs].sort((a, b) => (b[lbMetric] || 0) - (a[lbMetric] || 0));
  const metricLabel = {
    totalElo: 'Total Elo',
    avgElo: 'Avg Elo',
    totalWins: 'Wins',
    totalBrilliants: '!!',
  }[lbMetric];

  const rankMedal = (idx) => (idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`);

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 66, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 700, maxHeight: '89vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 22px 55px rgba(0,0,0,0.7)' }}>
        <div style={{ padding: '16px 20px', background: '#1f1e1b', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#81b64c' }}>
              {view === 'club' && activeClub
                ? `${activeClub.icon} ${activeClub.name} [${activeClub.tag}]`
                : view === 'leaderboard'
                  ? '🏆 Club Leaderboards'
                  : '🏛️ ChessArena Communities'}
            </h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>
              {view === 'club' && activeClub
                ? `${members.length} members • Created by ${activeClub.owner_name}`
                : 'Compete for top club rating, join communities, or start your own'}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {view !== 'club' && view !== 'create' && (
              <>
                <button
                  onClick={() => setView('browse')}
                  style={{ background: view === 'browse' ? '#363d2e' : '#302e2b', border: view === 'browse' ? '1.5px solid #81b64c' : '1px solid #45423d', color: '#fff', borderRadius: 6, padding: '6px 11px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                >
                  🏛️ Clubs
                </button>
                <button
                  onClick={() => setView('leaderboard')}
                  style={{ background: view === 'leaderboard' ? '#3a3525' : '#302e2b', border: view === 'leaderboard' ? '1.5px solid #f7c631' : '1px solid #45423d', color: '#f7c631', borderRadius: 6, padding: '6px 11px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                >
                  🏆 Club Rankings
                </button>
              </>
            )}

            {(view === 'club' || view === 'create') && (
              <button onClick={() => { setView('browse'); setActiveClub(null); }} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
                ← All Clubs
              </button>
            )}

            {view !== 'create' && view !== 'club' && (
              <button onClick={() => setView('create')} style={{ background: '#81b64c', border: 'none', color: '#fff', borderRadius: 6, padding: '6px 12px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
                + Create Club
              </button>
            )}
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
          </div>
        </div>

        {view === 'create' ? (
          <form onSubmit={handleCreateClub} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>Create a New Chess Community</div>

            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 6, fontWeight: 700 }}>Choose Club Emblem</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {CLUB_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    style={{ width: 38, height: 38, borderRadius: 8, fontSize: 20, background: icon === ic ? '#363d2e' : '#302e2b', border: icon === ic ? '2px solid #81b64c' : '1px solid #45423d', cursor: 'pointer' }}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 2 }}>
                <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Club Name</div>
                <input required maxLength={36} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Grandmaster Tactics Club" style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 6, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13 }} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Club Tag (2–5 chars)</div>
                <input maxLength={5} value={tag} onChange={(e) => setTag(e.target.value)} placeholder="GMTC" style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 6, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13, textTransform: 'uppercase' }} />
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Description</div>
              <textarea rows={3} maxLength={140} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is your chess community about?" style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 6, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13, resize: 'none' }} />
            </div>

            <button type="submit" disabled={creating} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '12px 16px', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>
              {creating ? 'Creating Club...' : '🚀 Launch Community'}
            </button>
          </form>
        ) : view === 'leaderboard' ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: 6, padding: '10px 16px', background: '#21201d', borderBottom: '1px solid #383632' }}>
              {[
                { id: 'totalElo', label: '🔥 Total Club Elo' },
                { id: 'avgElo', label: '📊 Avg Member Elo' },
                { id: 'totalWins', label: '⚔️ Total Wins' },
                { id: 'totalBrilliants', label: '!! Brilliants' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setLbMetric(tab.id)}
                  style={{
                    flex: 1,
                    padding: '8px 6px',
                    borderRadius: 7,
                    border: lbMetric === tab.id ? '1.5px solid #f7c631' : '1px solid #45423d',
                    background: lbMetric === tab.id ? '#3a3525' : '#302e2b',
                    color: lbMetric === tab.id ? '#f7c631' : '#dcdad5',
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {loading ? (
                <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>Calculating club standings...</div>
              ) : sortedLeaderboard.length === 0 ? (
                <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No clubs ranked yet. Create a club to claim #1!</div>
              ) : sortedLeaderboard.map((club, idx) => {
                const isMember = myClubIds.has(club.id);
                return (
                  <div
                    key={club.id}
                    onClick={() => openClubRoom(club, 'members')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 14px',
                      borderRadius: 9,
                      background: isMember ? '#363d2e' : idx === 0 ? '#2f2c23' : '#302e2b',
                      border: isMember ? '1.5px solid #81b64c' : idx === 0 ? '1px solid #f7c631' : '1px solid #383632',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div style={{ width: 32, textAlign: 'center', fontWeight: 900, fontSize: idx < 3 ? 18 : 13, color: idx === 0 ? '#f7c631' : '#9b9892', fontFamily: 'monospace' }}>
                        {rankMedal(idx)}
                      </div>
                      <div style={{ width: 38, height: 38, borderRadius: 8, background: '#262522', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>
                        {club.icon || '♟️'}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 800, fontSize: 14, color: '#fff' }}>{club.name}</span>
                          <span style={{ background: '#262522', color: '#f7c631', fontSize: 10, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>[{club.tag}]</span>
                          {isMember && <span style={{ fontSize: 10, fontWeight: 900, color: '#81b64c' }}>(YOUR CLUB)</span>}
                        </div>
                        <div style={{ fontSize: 11, color: '#9b9892' }}>
                          👥 {club.actualMemberCount} members • Avg {club.avgElo} Elo • {club.totalWins} Wins
                        </div>
                      </div>
                    </div>

                    <div style={{ background: '#1f1e1b', border: '1px solid #45423d', padding: '5px 10px', borderRadius: 6, fontFamily: 'monospace', fontWeight: 900, fontSize: 13, color: idx === 0 ? '#f7c631' : '#81b64c', flexShrink: 0 }}>
                      {club[lbMetric]} {metricLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : view === 'club' && activeClub ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '10px 16px', background: '#22211e', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  onClick={() => setClubSubTab('wall')}
                  style={{ background: clubSubTab === 'wall' ? '#363d2e' : '#302e2b', border: clubSubTab === 'wall' ? '1.5px solid #81b64c' : '1px solid #45423d', color: '#fff', borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                >
                  💬 Community Wall
                </button>
                <button
                  onClick={() => setClubSubTab('members')}
                  style={{ background: clubSubTab === 'members' ? '#3a3525' : '#302e2b', border: clubSubTab === 'members' ? '1.5px solid #f7c631' : '1px solid #45423d', color: '#f7c631', borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                >
                  🏆 Member Rankings ({members.length})
                </button>
              </div>

              {myClubIds.has(activeClub.id) ? (
                activeClub.owner_id !== user?.id && (
                  <button onClick={() => handleLeaveClub(activeClub)} style={{ background: '#3b2424', color: '#ff6b6b', border: '1px solid #ca3431', borderRadius: 6, padding: '4px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>Leave Club</button>
                )
              ) : (
                <button onClick={() => handleJoinClub(activeClub)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>+ Join Community</button>
              )}
            </div>

            {clubSubTab === 'members' ? (
              <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {members.map((m, idx) => (
                  <div
                    key={m.id}
                    onClick={() => onSelectPlayer && onSelectPlayer({ id: m.user_id, username: m.username, avatar_url: m.avatar_url, elo: m.elo })}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px', borderRadius: 8, background: m.user_id === user?.id ? '#363d2e' : '#302e2b', border: '1px solid #383632', cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 28, textAlign: 'center', fontFamily: 'monospace', fontWeight: 900, color: idx === 0 ? '#f7c631' : '#9b9892' }}>
                        {rankMedal(idx)}
                      </span>
                      <span style={{ fontSize: 18 }}>{m.avatar_url || '♟'}</span>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 14, color: '#fff' }}>
                          {m.username} {m.country} {m.role === 'owner' && <span style={{ fontSize: 10, color: '#f7c631', fontWeight: 900 }}>👑 LEADER</span>}
                        </div>
                        <div style={{ fontSize: 11, color: '#9b9892' }}>{m.wins}W / {m.losses}L • {m.brilliants} !!</div>
                      </div>
                    </div>
                    <span style={{ background: '#1f1e1b', border: '1px solid #45423d', color: '#81b64c', fontFamily: 'monospace', fontWeight: 900, fontSize: 13, padding: '4px 9px', borderRadius: 6 }}>
                      {m.elo} Elo
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {messages.length === 0 ? (
                    <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No community messages yet. Start the conversation!</div>
                  ) : messages.map((m) => (
                    <div key={m.id} style={{ background: '#302e2b', borderRadius: 8, padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                        <span
                          onClick={() => onSelectPlayer && onSelectPlayer({ id: m.user_id, username: m.username, avatar_url: m.avatar_url })}
                          style={{ fontWeight: 800, color: m.user_id === user?.id ? '#81b64c' : '#f7c631', cursor: 'pointer' }}
                        >
                          {m.avatar_url || '♟'} {m.username}
                        </span>
                        <span style={{ fontSize: 10, color: '#8b8882' }}>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div style={{ fontSize: 13, color: '#eae8e3', lineHeight: 1.4 }}>{m.text}</div>
                    </div>
                  ))}
                  <div ref={feedEndRef} />
                </div>

                {filterError && (
                  <div style={{ background: '#3b2424', color: '#ff6b6b', padding: '6px 14px', fontSize: 12, fontWeight: 700 }}>
                    🛡️ {filterError}
                  </div>
                )}

                {myClubIds.has(activeClub.id) ? (
                  <form onSubmit={handleSendPost} style={{ padding: 12, background: '#1f1e1b', borderTop: '1px solid #383632', display: 'flex', gap: 8 }}>
                    <input
                      value={postInput}
                      onChange={(e) => setPostInput(e.target.value)}
                      maxLength={240}
                      placeholder={`Message #${activeClub.name}...`}
                      style={{ flex: 1, padding: '9px 12px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
                    />
                    <button type="submit" style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '9px 16px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
                      Post
                    </button>
                  </form>
                ) : (
                  <div style={{ padding: 12, background: '#1f1e1b', borderTop: '1px solid #383632', textAlign: 'center' }}>
                    <button onClick={() => handleJoinClub(activeClub)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 18px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
                      Join {activeClub.name} to Post in Chat
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {loading ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>Loading communities...</div>
            ) : clubs.length === 0 ? (
              <div style={{ padding: 32, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>
                No communities created yet. Click <strong>+ Create Club</strong> to start the very first ChessArena club!
              </div>
            ) : clubs.map((club) => {
              const isMember = myClubIds.has(club.id);
              return (
                <div key={club.id} style={{ background: '#302e2b', border: isMember ? '1.5px solid #81b64c' : '1px solid #45423d', borderRadius: 10, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 10, background: '#262522', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}>
                      {club.icon || '♟️'}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 800, fontSize: 15, color: '#fff' }}>{club.name}</span>
                        <span style={{ background: '#262522', color: '#f7c631', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>[{club.tag}]</span>
                        {isMember && <span style={{ background: '#363d2e', color: '#81b64c', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>JOINED</span>}
                      </div>
                      <div style={{ fontSize: 12, color: '#bab8b2', marginTop: 2 }}>{club.description}</div>
                      <div style={{ fontSize: 11, color: '#8b8882', marginTop: 3 }}>
                        👥 {club.actualMemberCount} members • Avg {club.avgElo} Elo • Total {club.totalElo} Elo
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleJoinClub(club)}
                    style={{ background: isMember ? '#3b82f6' : '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 14px', fontWeight: 800, fontSize: 12, cursor: 'pointer', flexShrink: 0 }}
                  >
                    {isMember ? '💬 Open Club' : '+ Join'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
