import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { supabase } from './supabase';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';
const staffSocket = io(SERVER_URL);

export default function StaffModal({ user, profile, onClose }) {
  const [activeTab, setActiveTab] = useState('reports');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const [staffList, setStaffList] = useState([]);
  const [flaggedList, setFlaggedList] = useState([]);
  const [ticketsList, setTicketsList] = useState([]);
  const [bannedList, setBannedList] = useState([]);
  const [reportsList, setReportsList] = useState([]);
  const [appealsList, setAppealsList] = useState([]);
  const [logsList, setLogsList] = useState([]);

  const [banReasonInput, setBanReasonInput] = useState('');
  const [unappealableCheck, setUnappealableCheck] = useState(false);
  const [ticketReplies, setTicketReplies] = useState({});
  const [reportNotes, setReportNotes] = useState({});
  const [appealNotes, setAppealNotes] = useState({});
  const [statusMsg, setStatusMsg] = useState('');

  const myRole = profile?.role || 'player';
  const isOwner = myRole === 'owner';
  const isHeadOfStaff = myRole === 'head_of_staff';
  const actorName = profile?.username || user?.email?.split('@')[0] || 'Staff';

  const loadAllStaffQueues = async () => {
    const [
      { data: staff },
      { data: flagged },
      { data: tickets },
      { data: banned },
      { data: reports },
      { data: appeals },
      { data: logs },
    ] = await Promise.all([
      supabase.from('profiles').select('id, username, avatar_url, role, elo').in('role', ['owner', 'head_of_staff', 'mod']),
      supabase.from('profiles').select('id, username, avatar_url, role, elo, fair_play_flagged, flag_reason').eq('fair_play_flagged', true),
      supabase.from('support_tickets').select('*').eq('status', 'open').order('created_at', { ascending: true }),
      supabase.from('profiles').select('id, username, avatar_url, ban_reason, unappealable_ban, elo').eq('is_banned', true),
      supabase.from('player_reports').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
      supabase.from('ban_appeals').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
      supabase.from('mod_logs').select('*').order('created_at', { ascending: false }).limit(25),
    ]);

    const roleRank = { owner: 0, head_of_staff: 1, mod: 2 };
    const sortedStaff = (staff || []).sort((a, b) => (roleRank[a.role] ?? 9) - (roleRank[b.role] ?? 9));

    setStaffList(sortedStaff);
    setFlaggedList(flagged || []);
    setTicketsList(tickets || []);
    setBannedList(banned || []);
    setReportsList(reports || []);
    setAppealsList(appeals || []);
    setLogsList(logs || []);
  };

  useEffect(() => {
    loadAllStaffQueues();
  }, []);

  const flashStatus = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const logAction = async (targetId, targetName, action, reason = '') => {
    await supabase.from('mod_logs').insert({
      actor_id: user.id,
      actor_name: actorName,
      target_id: targetId,
      target_name: targetName,
      action,
      reason,
    });
  };

  const handleSearchUsers = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    const { data } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, country, role, is_banned, ban_reason, unappealable_ban, fair_play_flagged, flag_reason, elo, wins, losses')
      .ilike('username', `%${q}%`)
      .limit(15);
    setSearchResults(data || []);
    setSearching(false);
  };

  const handleSetRole = async (targetUser, newRole) => {
    if (!isOwner && !isHeadOfStaff) return;
    if (targetUser.role === 'owner' && !isOwner) return;
    if (!isOwner && newRole === 'owner') return;

    await supabase.from('profiles').update({ role: newRole }).eq('id', targetUser.id);
    await logAction(targetUser.id, targetUser.username, `Changed Role -> ${newRole.toUpperCase()}`);
    flashStatus(`Updated ${targetUser.username} to ${newRole}.`);
    setSearchResults((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u)));
    loadAllStaffQueues();
  };

  const handleBanUser = async (targetUser, customReason = null, forceUnappealable = false) => {
    if (targetUser.role === 'owner') return;
    if (!isOwner && (targetUser.role === 'head_of_staff' || targetUser.role === 'mod')) return;

    const reason = (customReason ?? banReasonInput).trim() || 'Violation of ChessArena rules';
    const isUnappealable = Boolean(forceUnappealable || unappealableCheck);

    await supabase.from('profiles').update({
      is_banned: true,
      ban_reason: reason,
      unappealable_ban: isUnappealable,
    }).eq('id', targetUser.id);

    await logAction(
      targetUser.id,
      targetUser.username,
      isUnappealable ? 'Permanent Unappealable Ban' : 'Suspended Account',
      reason
    );

    flashStatus(`Banned ${targetUser.username}.`);
    setBanReasonInput('');
    setUnappealableCheck(false);
    setSearchResults((prev) =>
      prev.map((u) =>
        u.id === targetUser.id
          ? { ...u, is_banned: true, ban_reason: reason, unappealable_ban: isUnappealable }
          : u
      )
    );
    loadAllStaffQueues();
  };

  const handleUnbanUser = async (targetUser) => {
    await supabase.from('profiles').update({
      is_banned: false,
      ban_reason: '',
      unappealable_ban: false,
    }).eq('id', targetUser.id);

    // Clear prior pending reports so any new violations after unban trigger fresh reports cleanly
    await supabase
      .from('player_reports')
      .update({
        status: 'resolved',
        reviewed_by: actorName,
        staff_note: 'Account unbanned — prior pending reports cleared',
      })
      .eq('reported_user_id', targetUser.id)
      .eq('status', 'pending');

    // Reset live server chat filter strikes for this account
    staffSocket.emit('resetChatStrikes', { userId: targetUser.id });

    await logAction(targetUser.id, targetUser.username, 'Unbanned Account & Reset Chat Strikes');
    flashStatus(`Unbanned ${targetUser.username} and reset chat filter strikes.`);
    setSearchResults((prev) =>
      prev.map((u) =>
        u.id === targetUser.id
          ? { ...u, is_banned: false, ban_reason: '', unappealable_ban: false }
          : u
      )
    );
    loadAllStaffQueues();
  };

  const handleClearFairPlayFlag = async (targetUser) => {
    await supabase.from('profiles').update({
      fair_play_flagged: false,
      flag_reason: '',
    }).eq('id', targetUser.id);

    await logAction(targetUser.id, targetUser.username, 'Cleared Shadow Pool Flag');
    flashStatus(`Cleared shadow flag for ${targetUser.username}.`);
    loadAllStaffQueues();
  };

  const handleReportDecision = async (rep, actionType) => {
    const note = (reportNotes[rep.id] || '').trim() || (actionType === 'dismiss' ? 'Dismissed by staff' : 'Action taken by staff');

    if (actionType === 'ban' && rep.reported_user_id) {
      await supabase.from('profiles').update({
        is_banned: true,
        ban_reason: `${rep.category}: ${note}`,
        unappealable_ban: false,
      }).eq('id', rep.reported_user_id);

      await logAction(rep.reported_user_id, rep.reported_username, 'Banned via Report Queue', `${rep.category} — ${note}`);
    } else if (actionType === 'shadow' && rep.reported_user_id) {
      await supabase.from('profiles').update({
        fair_play_flagged: true,
        flag_reason: `${rep.category}: ${note}`,
        flagged_at: new Date().toISOString(),
      }).eq('id', rep.reported_user_id);

      await logAction(rep.reported_user_id, rep.reported_username, 'Sent to Bot Shadow Pool via Report', note);
    } else {
      await logAction(rep.reported_user_id || user.id, rep.reported_username, `Report ${actionType.toUpperCase()}`, note);
    }

    await supabase
      .from('player_reports')
      .update({
        status: actionType === 'dismiss' ? 'dismissed' : 'resolved',
        reviewed_by: actorName,
        staff_note: note,
      })
      .eq('id', rep.id);

    flashStatus(`Report against ${rep.reported_username} ${actionType === 'dismiss' ? 'dismissed' : 'resolved'}.`);
    loadAllStaffQueues();
  };

  const handleAppealDecision = async (appeal, approve) => {
    const note = (appealNotes[appeal.id] || '').trim() || (approve ? 'Appeal accepted. Welcome back!' : 'Appeal denied.');
    const nextStatus = approve ? 'approved' : 'denied';

    await supabase
      .from('ban_appeals')
      .update({ status: nextStatus, reviewed_by: actorName, staff_note: note })
      .eq('id', appeal.id);

    if (approve && appeal.user_id) {
      await supabase.from('profiles').update({
        is_banned: false,
        ban_reason: '',
        unappealable_ban: false,
      }).eq('id', appeal.user_id);

      await supabase
        .from('player_reports')
        .update({
          status: 'resolved',
          reviewed_by: actorName,
          staff_note: 'Appeal approved — prior pending reports cleared',
        })
        .eq('reported_user_id', appeal.user_id)
        .eq('status', 'pending');

      staffSocket.emit('resetChatStrikes', { userId: appeal.user_id });
      await logAction(appeal.user_id, appeal.username, 'Approved Ban Appeal & Unbanned', note);
    } else if (appeal.user_id) {
      await logAction(appeal.user_id, appeal.username, 'Denied Ban Appeal', note);
    }

    flashStatus(`Appeal from ${appeal.username} ${nextStatus}.`);
    loadAllStaffQueues();
  };

  const handleResolveTicket = async (ticket) => {
    const reply = (ticketReplies[ticket.id] || '').trim() || 'Resolved by ChessArena Staff.';
    await supabase.from('support_tickets').update({
      status: 'resolved',
      staff_reply: reply,
      handled_by: actorName,
    }).eq('id', ticket.id);

    await logAction(ticket.user_id || user.id, ticket.username, 'Resolved Support Ticket', reply);
    flashStatus(`Resolved ticket from ${ticket.username}.`);
    loadAllStaffQueues();
  };

  const roleBadge = (r) => {
    if (r === 'owner') return <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>👑 OWNER</span>;
    if (r === 'head_of_staff') return <span style={{ background: '#a855f7', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🎖️ HEAD OF STAFF</span>;
    if (r === 'mod') return <span style={{ background: '#3b82f6', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🛡️ MOD</span>;
    return <span style={{ background: '#3d3b37', color: '#bab8b2', fontSize: 10, fontWeight: 800, padding: '2px 6px', borderRadius: 4 }}>PLAYER</span>;
  };

  const tabs = [
    { id: 'reports', label: `🚨 Reports (${reportsList.length})` },
    { id: 'users', label: '🔍 Players' },
    { id: 'appeals', label: `📝 Appeals (${appealsList.length})` },
    { id: 'banned', label: `🔨 Banned (${bannedList.length})` },
    { id: 'flagged', label: `🤖 Shadow Pool (${flaggedList.length})` },
    { id: 'tickets', label: `🎫 Tickets (${ticketsList.length})` },
    { id: 'staff', label: `👑 Staff (${staffList.length})` },
    { id: 'logs', label: '📜 Logs' },
  ];

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 820, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 22px 55px rgba(0,0,0,0.7)' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #383632', background: '#1f1e1b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 22 }}>{isOwner ? '👑' : isHeadOfStaff ? '🎖️' : '🛡️'}</span>
            <div>
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>ChessArena Staff & Moderation Panel</h2>
              <div style={{ fontSize: 11, color: '#9b9892' }}>Signed in as {actorName} ({myRole.toUpperCase()})</div>
            </div>
          </div>
          <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
        </div>

        {statusMsg && (
          <div style={{ background: 'rgba(129, 182, 76, 0.18)', borderBottom: '1px solid #81b64c', color: '#81b64c', padding: '8px 16px', fontSize: 12, fontWeight: 800, textAlign: 'center' }}>
            ✅ {statusMsg}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '10px 14px', background: '#21201d', borderBottom: '1px solid #383632' }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                padding: '7px 11px',
                borderRadius: 7,
                border: activeTab === t.id ? '1.5px solid #81b64c' : '1px solid #3d3b37',
                background: activeTab === t.id ? '#363d2e' : '#302e2b',
                color: activeTab === t.id ? '#fff' : '#bab8b2',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {activeTab === 'reports' && (
            reportsList.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No pending player or automated chat filter reports!</div>
            ) : reportsList.map((rep) => (
              <div key={rep.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderLeft: rep.reporter_name?.includes('Automated') ? '4px solid #f7c631' : '4px solid #ff6b6b', borderRadius: 8, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>
                    Target: <span style={{ color: '#ff6b6b' }}>{rep.reported_username}</span> • <span style={{ color: '#f7c631' }}>{rep.category}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#9b9892' }}>
                    Reported by <strong>{rep.reporter_name}</strong> • {new Date(rep.created_at).toLocaleString()}
                  </div>
                </div>

                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: 12, background: '#1f1e1b', border: '1px solid #383632', borderRadius: 6, padding: 10, color: '#eae8e3', maxHeight: 180, overflowY: 'auto' }}>
                  {rep.details}
                </pre>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <input
                    value={reportNotes[rep.id] || ''}
                    onChange={(e) => setReportNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                    placeholder="Staff note / ban reason..."
                    style={{ flex: 1, minWidth: 180, padding: '7px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }}
                  />
                  <button onClick={() => handleReportDecision(rep, 'ban')} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>🔨 Ban Player</button>
                  <button onClick={() => handleReportDecision(rep, 'shadow')} style={{ background: '#a855f7', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>🤖 Shadow Pool</button>
                  <button onClick={() => handleReportDecision(rep, 'resolve')} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>✅ Resolve</button>
                  <button onClick={() => handleReportDecision(rep, 'dismiss')} style={{ background: '#3d3b37', color: '#dcdad5', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Dismiss</button>
                </div>
              </div>
            ))
          )}

          {activeTab === 'users' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <form onSubmit={handleSearchUsers} style={{ display: 'flex', gap: 8 }}>
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search player username..."
                  style={{ flex: 1, padding: '9px 12px', borderRadius: 8, background: '#1f1e1b', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
                />
                <button type="submit" style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 16px', fontWeight: 800, cursor: 'pointer' }}>
                  {searching ? 'Searching...' : 'Search'}
                </button>
              </form>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', background: '#1f1e1b', padding: 10, borderRadius: 8, border: '1px solid #383632' }}>
                <input
                  value={banReasonInput}
                  onChange={(e) => setBanReasonInput(e.target.value)}
                  placeholder="Custom ban reason (optional)..."
                  style={{ flex: 1, minWidth: 200, padding: '7px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#ff6b6b', fontWeight: 700, cursor: 'pointer' }}>
                  <input type="checkbox" checked={unappealableCheck} onChange={(e) => setUnappealableCheck(e.target.checked)} />
                  Unappealable Ban
                </label>
              </div>

              {searchResults.map((u) => (
                <div key={u.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 12, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 15 }}>{u.username}</strong>
                      <span>{u.country || '🇺🇸'}</span>
                      {roleBadge(u.role)}
                      {u.is_banned && <span style={{ background: '#ca3431', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>BANNED</span>}
                      {u.fair_play_flagged && <span style={{ background: '#a855f7', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>SHADOW POOL</span>}
                    </div>
                    <div style={{ fontSize: 12, color: '#9b9892', marginTop: 3 }}>
                      Elo: {u.elo} • {u.wins}W / {u.losses}L {u.is_banned ? `• Reason: ${u.ban_reason}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(isOwner || isHeadOfStaff) && u.role !== 'owner' && (
                      <select
                        value={u.role || 'player'}
                        onChange={(e) => handleSetRole(u, e.target.value)}
                        style={{ background: '#262522', color: '#fff', border: '1px solid #45423d', borderRadius: 6, padding: '5px 8px', fontSize: 12, fontWeight: 700 }}
                      >
                        <option value="player">Player</option>
                        <option value="mod">Mod</option>
                        {isOwner && <option value="head_of_staff">Head of Staff</option>}
                      </select>
                    )}

                    {u.is_banned ? (
                      <button onClick={() => handleUnbanUser(u)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
                        ✅ Unban & Reset Strikes
                      </button>
                    ) : u.role !== 'owner' && (
                      <button onClick={() => handleBanUser(u)} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
                        🔨 Ban
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'banned' && (
            bannedList.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No banned users right now.</div>
            ) : bannedList.map((b) => (
              <div key={b.id} style={{ background: '#302e2b', border: '1px solid #ca3431', borderRadius: 8, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>
                    {b.username} {b.unappealable_ban && <span style={{ color: '#ff6b6b', fontSize: 11 }}>(UNAPPEALABLE)</span>}
                  </div>
                  <div style={{ fontSize: 12, color: '#bab8b2', marginTop: 2 }}>Reason: {b.ban_reason || 'Rule violation'}</div>
                </div>
                <button onClick={() => handleUnbanUser(b)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
                  ✅ Unban & Reset Strikes
                </button>
              </div>
            ))
          )}

          {activeTab === 'appeals' && (
            appealsList.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No pending ban appeals.</div>
            ) : appealsList.map((ap) => (
              <div key={ap.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{ap.username}</strong>
                  <span style={{ fontSize: 11, color: '#9b9892' }}>Ban reason: {ap.ban_reason}</span>
                </div>
                <div style={{ background: '#1f1e1b', padding: 10, borderRadius: 6, fontSize: 13, color: '#eae8e3' }}>{ap.appeal_message}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={appealNotes[ap.id] || ''}
                    onChange={(e) => setAppealNotes((prev) => ({ ...prev, [ap.id]: e.target.value }))}
                    placeholder="Response note to player..."
                    style={{ flex: 1, padding: '7px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }}
                  />
                  <button onClick={() => handleAppealDecision(ap, true)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>✅ Approve & Unban</button>
                  <button onClick={() => handleAppealDecision(ap, false)} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>✕ Deny</button>
                </div>
              </div>
            ))
          )}

          {activeTab === 'flagged' && (
            flaggedList.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No accounts currently in the Bot Shadow Pool.</div>
            ) : flaggedList.map((f) => (
              <div key={f.id} style={{ background: '#302e2b', border: '1px solid #a855f7', borderRadius: 8, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: 14 }}>{f.username}</strong> <span style={{ fontSize: 12, color: '#9b9892' }}>({f.elo} Elo)</span>
                  <div style={{ fontSize: 12, color: '#e9d5ff', marginTop: 2 }}>{f.flag_reason}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => handleClearFairPlayFlag(f)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 11px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>✅ Clear Flag</button>
                  <button onClick={() => handleBanUser(f, `Fair-Play Violation: ${f.flag_reason}`)} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 11px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>🔨 Ban</button>
                </div>
              </div>
            ))
          )}

          {activeTab === 'tickets' && (
            ticketsList.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No open support tickets!</div>
            ) : ticketsList.map((t) => (
              <div key={t.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{t.username} — {t.topic}</strong>
                  <span style={{ fontSize: 11, color: '#9b9892' }}>{new Date(t.created_at).toLocaleString()}</span>
                </div>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: 12, background: '#1f1e1b', padding: 10, borderRadius: 6, color: '#dcdad5', maxHeight: 150, overflowY: 'auto' }}>{t.transcript}</pre>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={ticketReplies[t.id] || ''}
                    onChange={(e) => setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))}
                    placeholder="Staff resolution note..."
                    style={{ flex: 1, padding: '7px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }}
                  />
                  <button onClick={() => handleResolveTicket(t)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>✅ Close Ticket</button>
                </div>
              </div>
            ))
          )}

          {activeTab === 'staff' && (
            staffList.map((s) => (
              <div key={s.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong>{s.username}</strong>
                  {roleBadge(s.role)}
                </div>
                <span style={{ fontSize: 12, color: '#9b9892' }}>{s.elo} Elo</span>
              </div>
            ))
          )}

          {activeTab === 'logs' && (
            logsList.map((l) => (
              <div key={l.id} style={{ background: '#302e2b', border: '1px solid #383632', borderRadius: 8, padding: '10px 12px', fontSize: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span><strong style={{ color: '#81b64c' }}>{l.actor_name}</strong> → <strong>{l.target_name}</strong>: <span style={{ color: '#f7c631' }}>{l.action}</span></span>
                  <span style={{ color: '#9b9892', fontSize: 11 }}>{new Date(l.created_at).toLocaleString()}</span>
                </div>
                {l.reason && <div style={{ color: '#bab8b2', marginTop: 3 }}>Reason: {l.reason}</div>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
