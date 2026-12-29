import { useState, useEffect } from 'react';
import { supabase } from './supabase';

export default function StaffModal({ user, profile, onClose }) {
  const [tab, setTab] = useState('enforce'); // 'enforce' | 'anticheat' | 'support' | 'reports' | 'appeals' | 'hire' | 'logs'
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [flaggedList, setFlaggedList] = useState([]);
  const [ticketsList, setTicketsList] = useState([]);
  const [bannedList, setBannedList] = useState([]);
  const [reportsList, setReportsList] = useState([]);
  const [appealsList, setAppealsList] = useState([]);
  const [logs, setLogs] = useState([]);
  const [actionReason, setActionReason] = useState('');
  const [appealNotes, setAppealNotes] = useState({});
  const [reportNotes, setReportNotes] = useState({});
  const [ticketReplies, setTicketReplies] = useState({});
  const [feedback, setFeedback] = useState('');

  const isOwner = profile?.role === 'owner';
  const isHeadOfStaff = profile?.role === 'head_of_staff';
  const canManageMods = isOwner || isHeadOfStaff;
  const isStaff = canManageMods || profile?.role === 'mod';
  const actorName = profile?.username || user?.email?.split('@')[0] || 'Staff';

  const loadStaffAndLogs = async () => {
    const [
      { data: staff },
      { data: flagged },
      { data: tickets },
      { data: banned },
      { data: reports },
      { data: appeals },
      { data: modLogs },
    ] = await Promise.all([
      supabase.from('profiles').select('id, username, avatar_url, country, role, elo').in('role', ['owner', 'head_of_staff', 'mod']),
      supabase.from('profiles').select('id, username, avatar_url, country, elo, flag_reason, flagged_at').eq('fair_play_flagged', true).eq('is_banned', false),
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
    setLogs(modLogs || []);
  };

  useEffect(() => {
    if (isStaff) loadStaffAndLogs();
  }, [isStaff]);

  if (!isStaff) return null;

  const logAction = async (targetId, targetName, action, reason = '') => {
    await supabase.from('mod_logs').insert({
      actor_id: user.id,
      actor_name: actorName,
      target_id: targetId || null,
      target_name: targetName || 'Player',
      action,
      reason,
    });
  };

  const handleSearchPlayers = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setFeedback('');
    const { data } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, country, role, elo, is_banned, ban_reason, unappealable_ban, fair_play_flagged, flag_reason')
      .ilike('username', `%${q}%`)
      .limit(10);
    setSearchResults(data || []);
    if (!data || data.length === 0) setFeedback('No players found.');
  };

  const handleSetRole = async (target, newRole) => {
    if (!canManageMods || target.id === user.id || target.role === 'owner') return;
    if (!isOwner && (newRole === 'head_of_staff' || target.role === 'head_of_staff')) {
      setFeedback('Only the Site Owner can assign or remove Head of Staff.');
      return;
    }

    await supabase.from('profiles').update({ role: newRole }).eq('id', target.id);

    const labelMap = {
      head_of_staff: 'Promoted to Head of Staff',
      mod: target.role === 'head_of_staff' ? 'Demoted to Moderator' : 'Hired as Moderator',
      player: target.role === 'head_of_staff' ? 'Removed from Head of Staff' : 'Removed from Moderator',
    };
    const label = labelMap[newRole] || `Updated role to ${newRole}`;

    await logAction(target.id, target.username, label, actionReason.trim());
    setFeedback(`✓ ${target.username}: ${label}`);
    setSearchResults((prev) => prev.map((p) => (p.id === target.id ? { ...p, role: newRole } : p)));
    loadStaffAndLogs();
  };

  const handleClearAntiCheatFlag = async (target) => {
    await supabase
      .from('profiles')
      .update({ fair_play_flagged: false, flag_reason: '', flagged_at: null })
      .eq('id', target.id);
    await logAction(target.id, target.username, 'Cleared Anti-Cheat Bot-Pool Flag', actionReason.trim() || 'Cleared after staff review');
    setFeedback(`✓ Cleared Anti-Cheat flag for ${target.username} (restored to real online matchmaking)`);
    setSearchResults((prev) => prev.map((p) => (p.id === target.id ? { ...p, fair_play_flagged: false, flag_reason: '' } : p)));
    loadStaffAndLogs();
  };

  const handleBanToggle = async (target, shouldBan, unappealable = false) => {
    if (target.role === 'owner' || target.id === user.id) return;
    if (!isOwner && target.role === 'head_of_staff') {
      setFeedback('Only the Site Owner can ban or unban Head of Staff.');
      return;
    }
    if (!canManageMods && target.role === 'mod') {
      setFeedback('Only the Owner or Head of Staff can ban or unban a Moderator.');
      return;
    }
    if (!isOwner && unappealable) {
      setFeedback('Only the Site Owner can issue an unappealable permanent ban.');
      return;
    }
    if (!isOwner && !shouldBan && target.unappealable_ban) {
      setFeedback('Only the Site Owner can lift an unappealable permanent ban.');
      return;
    }

    const reason = shouldBan
      ? (actionReason.trim() || target.flag_reason || (unappealable ? 'Permanent unappealable ban by Site Owner' : 'Fair Play / Anti-Cheat violation'))
      : '';
    const isUnappealableFlag = shouldBan ? Boolean(unappealable) : false;

    await supabase
      .from('profiles')
      .update({
        is_banned: shouldBan,
        ban_reason: reason,
        unappealable_ban: isUnappealableFlag,
        fair_play_flagged: false,
      })
      .eq('id', target.id);

    if (isUnappealableFlag) {
      await supabase
        .from('ban_appeals')
        .update({ status: 'denied', reviewed_by: actorName, staff_note: 'Marked permanent & unappealable by Site Owner.' })
        .eq('user_id', target.id)
        .eq('status', 'pending');
    }

    const actionLabel = !shouldBan
      ? 'Unbanned Player'
      : isUnappealableFlag
        ? 'Issued Unappealable Perm Ban'
        : 'Banned Player';

    await logAction(target.id, target.username, actionLabel, reason);
    setFeedback(`✓ ${target.username}: ${actionLabel}`);
    setSearchResults((prev) =>
      prev.map((p) =>
        p.id === target.id
          ? { ...p, is_banned: shouldBan, ban_reason: reason, unappealable_ban: isUnappealableFlag, fair_play_flagged: false }
          : p
      )
    );
    loadStaffAndLogs();
  };

  const handleWarnPlayer = async (target) => {
    if (target.role === 'owner' || target.id === user.id) return;
    const reason = actionReason.trim() || 'Official rule reminder from ChessArena Staff';
    await logAction(target.id, target.username, 'Issued Warning', reason);
    setFeedback(`⚠️ Warning logged for ${target.username}`);
    loadStaffAndLogs();
  };

  const handleReplySupportTicket = async (ticket, closeOnly = false) => {
    const replyText = closeOnly
      ? 'Ticket resolved and closed by ChessArena Staff.'
      : (ticketReplies[ticket.id] || '').trim();

    if (!replyText) {
      setFeedback('Type a reply message before sending.');
      return;
    }

    await supabase
      .from('support_tickets')
      .update({
        status: 'answered',
        staff_reply: replyText,
        handled_by: actorName,
      })
      .eq('id', ticket.id);

    await logAction(ticket.user_id || null, ticket.username, 'Answered Support Ticket', replyText);
    setFeedback(`✓ Sent support reply to ${ticket.username}`);
    setTicketReplies((prev) => ({ ...prev, [ticket.id]: '' }));
    loadStaffAndLogs();
  };

  const handleReportAction = async (rep, actionType) => {
    const note = (reportNotes[rep.id] || '').trim() || `Report (${rep.category}) reviewed by ${actorName}`;

    let targetProfile = null;
    if (rep.reported_user_id) {
      const { data } = await supabase.from('profiles').select('id, username, role').eq('id', rep.reported_user_id).maybeSingle();
      targetProfile = data;
    } else if (rep.reported_username) {
      const { data } = await supabase.from('profiles').select('id, username, role').ilike('username', rep.reported_username).limit(1).maybeSingle();
      targetProfile = data;
    }

    if (actionType === 'ban') {
      if (!targetProfile) {
        setFeedback(`Could not find account "${rep.reported_username}" to ban.`);
        return;
      }
      if (targetProfile.role === 'owner' || targetProfile.id === user.id) {
        setFeedback('Cannot ban this account.');
        return;
      }
      await supabase.from('profiles').update({ is_banned: true, ban_reason: `${rep.category}: ${note}`, unappealable_ban: false, fair_play_flagged: false }).eq('id', targetProfile.id);
      await logAction(targetProfile.id, targetProfile.username, 'Banned via Player Report', note);
      setFeedback(`🔨 Banned ${targetProfile.username} from report`);
    } else if (actionType === 'warn') {
      await logAction(targetProfile?.id || null, targetProfile?.username || rep.reported_username, 'Warned via Player Report', note);
      setFeedback(`⚠️ Warning issued to ${rep.reported_username}`);
    } else {
      await logAction(targetProfile?.id || null, rep.reported_username, 'Dismissed Player Report', note);
      setFeedback(`✓ Dismissed report against ${rep.reported_username}`);
    }

    await supabase
      .from('player_reports')
      .update({ status: actionType === 'dismiss' ? 'dismissed' : 'resolved', reviewed_by: actorName, staff_note: note })
      .eq('id', rep.id);

    loadStaffAndLogs();
  };

  const handleAppealDecision = async (appeal, approve) => {
    const note = (appealNotes[appeal.id] || '').trim() || (approve ? 'Appeal accepted. Welcome back!' : 'Appeal denied (1-time appeal used).');
    const nextStatus = approve ? 'approved' : 'denied';

    await supabase
      .from('ban_appeals')
      .update({ status: nextStatus, reviewed_by: actorName, staff_note: note })
      .eq('id', appeal.id);

    if (approve) {
      await supabase.from('profiles').update({ is_banned: false, ban_reason: '', unappealable_ban: false }).eq('id', appeal.user_id);
      await logAction(appeal.user_id, appeal.username, 'Approved Appeal & Unbanned', note);
      setFeedback(`✓ Approved appeal and unbanned ${appeal.username}`);
    } else {
      await logAction(appeal.user_id, appeal.username, 'Denied One-Time Appeal', note);
      setFeedback(`✕ Denied ban appeal from ${appeal.username}`);
    }

    loadStaffAndLogs();
  };

  const roleBadge = (r) => {
    if (r === 'owner') return <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>👑 OWNER</span>;
    if (r === 'head_of_staff') return <span style={{ background: '#a855f7', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🎖️ HEAD OF STAFF</span>;
    if (r === 'mod') return <span style={{ background: '#3b82f6', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🛡️ MOD</span>;
    return null;
  };

  const panelTitle = isOwner ? '👑 Owner Control Panel' : isHeadOfStaff ? '🎖️ Head of Staff Panel' : '🛡️ Moderator Panel';

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 780, maxHeight: '88vh', overflowY: 'auto', padding: 24, color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>{panelTitle}</h2>
            {roleBadge(profile.role)}
          </div>
          <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}>✕ Close</button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
          <button onClick={() => setTab('enforce')} style={{ flex: 1, minWidth: 85, padding: '9px 6px', borderRadius: 8, border: tab === 'enforce' ? '2px solid #81b64c' : '1px solid #45423d', background: tab === 'enforce' ? '#363d2e' : '#302e2b', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
            ⚖️ Enforce
          </button>
          <button onClick={() => setTab('anticheat')} style={{ flex: 1, minWidth: 98, padding: '9px 6px', borderRadius: 8, border: tab === 'anticheat' ? '2px solid #1baca6' : '1px solid #45423d', background: tab === 'anticheat' ? '#1c3635' : '#302e2b', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
            🤖 Anti-Cheat ({flaggedList.length})
          </button>
          <button onClick={() => setTab('support')} style={{ flex: 1, minWidth: 94, padding: '9px 6px', borderRadius: 8, border: tab === 'support' ? '2px solid #3b82f6' : '1px solid #45423d', background: tab === 'support' ? '#212f42' : '#302e2b', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
            💬 Support ({ticketsList.length})
          </button>
          <button onClick={() => setTab('reports')} style={{ flex: 1, minWidth: 88, padding: '9px 6px', borderRadius: 8, border: tab === 'reports' ? '2px solid #e6912c' : '1px solid #45423d', background: tab === 'reports' ? '#3b2e1f' : '#302e2b', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
            🚨 Reports ({reportsList.length})
          </button>
          <button onClick={() => setTab('appeals')} style={{ flex: 1, minWidth: 88, padding: '9px 6px', borderRadius: 8, border: tab === 'appeals' ? '2px solid #ee5253' : '1px solid #45423d', background: tab === 'appeals' ? '#3b2424' : '#302e2b', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
            📨 Appeals ({appealsList.length})
          </button>
          {canManageMods && (
            <button onClick={() => setTab('hire')} style={{ flex: 1, minWidth: 80, padding: '9px 6px', borderRadius: 8, border: tab === 'hire' ? '2px solid #a855f7' : '1px solid #45423d', background: tab === 'hire' ? '#2d2538' : '#302e2b', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
              🎖️ Staff
            </button>
          )}
          <button onClick={() => setTab('logs')} style={{ flex: 1, minWidth: 80, padding: '9px 6px', borderRadius: 8, border: tab === 'logs' ? '2px solid #5c8bb0' : '1px solid #45423d', background: tab === 'logs' ? '#25313c' : '#302e2b', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
            📜 Logs ({logs.length})
          </button>
        </div>

        {feedback && (
          <div style={{ background: '#1f1e1b', border: '1px solid #81b64c', color: '#81b64c', padding: '8px 12px', borderRadius: 8, fontSize: 12, fontWeight: 800, marginBottom: 12 }}>
            {feedback}
          </div>
        )}

        {(tab === 'enforce' || tab === 'hire') && (
          <div style={{ background: '#1f1e1b', border: '1px solid #383632', borderRadius: 10, padding: 14, marginBottom: 16 }}>
            <form onSubmit={handleSearchPlayers} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search player username..." style={{ flex: 1, padding: '9px 12px', borderRadius: 7, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13 }} />
              <button type="submit" style={{ padding: '9px 16px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 7, fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>Find Player</button>
            </form>

            <input value={actionReason} onChange={(e) => setActionReason(e.target.value)} placeholder="Optional note / rule violation reason..." style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#dcdad5', fontSize: 12 }} />

            {searchResults.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
                {searchResults.map((p) => {
                  const targetIsProtected = p.role === 'owner' || p.id === user.id || (!isOwner && p.role === 'head_of_staff');
                  return (
                    <div key={p.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, background: '#262522', padding: '9px 12px', borderRadius: 8, border: '1px solid #383632' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontWeight: 800, fontSize: 14 }}>{p.username || 'Player'} {p.country || ''}</span>
                        {roleBadge(p.role)}
                        {p.fair_play_flagged && !p.is_banned && (
                          <span style={{ background: '#1baca6', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🤖 BOT-POOL FLAGGED</span>
                        )}
                        {p.is_banned && (
                          <span style={{ background: p.unappealable_ban ? '#7f1d1d' : '#ca3431', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>
                            {p.unappealable_ban ? '⛔ UNAPPEALABLE BAN' : 'BANNED'}
                          </span>
                        )}
                        <span style={{ fontSize: 11, color: '#9b9892', fontFamily: 'monospace' }}>({p.elo})</span>
                      </div>

                      {!targetIsProtected && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {tab === 'hire' && canManageMods && (
                            <>
                              {isOwner && p.role !== 'head_of_staff' && (
                                <button onClick={() => handleSetRole(p, 'head_of_staff')} style={{ background: '#a855f7', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>🎖️ Make Head of Staff</button>
                              )}
                              {p.role !== 'mod' && (
                                <button onClick={() => handleSetRole(p, 'mod')} style={{ background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>🛡️ {p.role === 'head_of_staff' ? 'Demote to Mod' : 'Hire as Mod'}</button>
                              )}
                              {(p.role === 'mod' || (isOwner && p.role === 'head_of_staff')) && (
                                <button onClick={() => handleSetRole(p, 'player')} style={{ background: '#3d3b37', color: '#ff6b6b', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>Remove Staff</button>
                              )}
                            </>
                          )}

                          {tab === 'enforce' && (
                            <>
                              {p.fair_play_flagged && !p.is_banned && (
                                <button onClick={() => handleClearAntiCheatFlag(p)} style={{ background: '#1baca6', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>✓ Clear Flag</button>
                              )}
                              <button onClick={() => handleWarnPlayer(p)} style={{ background: '#e6912c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>⚠️ Warn</button>
                              {p.is_banned ? (
                                (!p.unappealable_ban || isOwner) && (
                                  <button onClick={() => handleBanToggle(p, false)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>✓ Unban</button>
                                )
                              ) : (
                                <>
                                  <button onClick={() => handleBanToggle(p, true, false)} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>🔨 Ban</button>
                                  {isOwner && (
                                    <button onClick={() => handleBanToggle(p, true, true)} style={{ background: '#7f1d1d', color: '#fecaca', border: '1px solid #ef4444', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 900, cursor: 'pointer' }}>⛔ Perm Ban (No Appeal)</button>
                                  )}
                                </>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'anticheat' && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#1baca6', marginBottom: 8 }}>
              FLAGGED ACCOUNTS IN BOT-ONLY SHADOW POOL ({flaggedList.length})
            </div>
            {flaggedList.length === 0 ? (
              <div style={{ background: '#302e2b', borderRadius: 8, padding: 16, textAlign: 'center', fontSize: 12, color: '#9b9892' }}>
                No accounts are currently flagged by the Anti-Cheat engine.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {flaggedList.map((f) => (
                  <div key={f.id} style={{ background: '#302e2b', border: '1px solid #1baca6', borderRadius: 8, padding: 12, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14, color: '#fff' }}>
                        🤖 {f.username} {f.country || ''} <span style={{ color: '#9b9892', fontFamily: 'monospace', fontSize: 12 }}>({f.elo} Elo)</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#5eead4', marginTop: 3 }}>
                        Trigger: {f.flag_reason || 'Suspicious accuracy / move timing'}
                      </div>
                      <div style={{ fontSize: 11, color: '#9b9892', marginTop: 2 }}>
                        Status: Silently matched against disguised bots online until reviewed
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => handleClearAntiCheatFlag(f)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 11px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>
                        ✓ Clear Flag
                      </button>
                      <button onClick={() => handleBanToggle(f, true, false)} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 11px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>
                        🔨 Ban Cheater
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'support' && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#60a5fa', marginBottom: 8 }}>
              ESCALATED SUPPORT AI CHATS ({ticketsList.length})
            </div>
            {ticketsList.length === 0 ? (
              <div style={{ background: '#302e2b', borderRadius: 8, padding: 16, textAlign: 'center', fontSize: 12, color: '#9b9892' }}>
                No open player support transfers right now.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {ticketsList.map((t) => (
                  <div key={t.id} style={{ background: '#302e2b', border: '1px solid #3b82f6', borderRadius: 8, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontWeight: 800, fontSize: 14, color: '#60a5fa' }}>
                        💬 {t.username} <span style={{ color: '#9b9892', fontWeight: 600, fontSize: 11 }}>({t.topic})</span>
                      </span>
                      <span style={{ fontSize: 11, color: '#9b9892' }}>{new Date(t.created_at).toLocaleDateString()}</span>
                    </div>

                    <pre style={{ background: '#1f1e1b', padding: 10, borderRadius: 6, fontSize: 11, color: '#dcdad5', whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: '0 0 8px', maxHeight: 150, overflowY: 'auto' }}>
                      {t.transcript}
                    </pre>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <input
                        value={ticketReplies[t.id] || ''}
                        onChange={(e) => setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))}
                        placeholder={`Reply as ${actorName}...`}
                        style={{ flex: 1, minWidth: 180, padding: '7px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }}
                      />
                      <button
                        onClick={() => handleReplySupportTicket(t, false)}
                        style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                      >
                        📨 Send Reply
                      </button>
                      <button
                        onClick={() => handleReplySupportTicket(t, true)}
                        style={{ background: '#3d3b37', color: '#dcdad5', border: 'none', borderRadius: 6, padding: '7px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'enforce' && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>CURRENTLY BANNED PLAYERS ({bannedList.length})</div>
            {bannedList.length === 0 ? (
              <div style={{ background: '#302e2b', borderRadius: 8, padding: 14, textAlign: 'center', fontSize: 12, color: '#9b9892' }}>No banned players right now.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {bannedList.map((b) => (
                  <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#302e2b', padding: '8px 12px', borderRadius: 8, borderLeft: `4px solid ${b.unappealable_ban ? '#7f1d1d' : '#ca3431'}` }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontWeight: 800, fontSize: 13 }}>{b.username}</span>
                        {b.unappealable_ban && <span style={{ background: '#7f1d1d', color: '#fecaca', fontSize: 10, fontWeight: 900, padding: '1px 6px', borderRadius: 4 }}>⛔ UNAPPEALABLE</span>}
                      </div>
                      <div style={{ fontSize: 11, color: '#ff6b6b' }}>Reason: {b.ban_reason || 'Rule violation'}</div>
                    </div>
                    {(!b.unappealable_ban || isOwner) && (
                      <button onClick={() => handleBanToggle(b, false)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>Unban</button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'reports' && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>OPEN PLAYER REPORTS ({reportsList.length})</div>
            {reportsList.length === 0 ? (
              <div style={{ background: '#302e2b', borderRadius: 8, padding: 16, textAlign: 'center', fontSize: 12, color: '#9b9892' }}>No open player reports right now.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {reportsList.map((rep) => (
                  <div key={rep.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontWeight: 800, fontSize: 14 }}>
                        🚨 <span style={{ color: '#ff6b6b' }}>{rep.reported_username}</span> <span style={{ fontSize: 11, color: '#9b9892', fontWeight: 600 }}>reported by {rep.reporter_name}</span>
                      </span>
                      <span style={{ fontSize: 11, color: '#9b9892' }}>{new Date(rep.created_at).toLocaleDateString()}</span>
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#f7c631', marginBottom: 6 }}>Category: {rep.category}</div>
                    <div style={{ background: '#262522', padding: '8px 10px', borderRadius: 6, fontSize: 12, color: '#fff', marginBottom: 8 }}>"{rep.details}"</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <input value={reportNotes[rep.id] || ''} onChange={(e) => setReportNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))} placeholder="Staff resolution note..." style={{ flex: 1, minWidth: 160, padding: '6px 9px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#dcdad5', fontSize: 11 }} />
                      <button onClick={() => handleReportAction(rep, 'warn')} style={{ background: '#e6912c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>⚠️ Warn</button>
                      <button onClick={() => handleReportAction(rep, 'ban')} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>🔨 Ban Player</button>
                      <button onClick={() => handleReportAction(rep, 'dismiss')} style={{ background: '#3d3b37', color: '#dcdad5', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>Dismiss</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'appeals' && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>PENDING ONE-TIME APPEALS ({appealsList.length})</div>
            {appealsList.length === 0 ? (
              <div style={{ background: '#302e2b', borderRadius: 8, padding: 16, textAlign: 'center', fontSize: 12, color: '#9b9892' }}>No pending ban appeals to review.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {appealsList.map((ap) => (
                  <div key={ap.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontWeight: 800, fontSize: 14, color: '#f7c631' }}>{ap.username}</span>
                      <span style={{ fontSize: 11, color: '#9b9892' }}>{new Date(ap.created_at).toLocaleDateString()}</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#ff6b6b', marginBottom: 6 }}>Original Ban Reason: {ap.ban_reason || 'Rule violation'}</div>
                    <div style={{ background: '#262522', padding: '8px 10px', borderRadius: 6, fontSize: 12, color: '#fff', marginBottom: 8 }}>"{ap.appeal_message}"</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input value={appealNotes[ap.id] || ''} onChange={(e) => setAppealNotes((prev) => ({ ...prev, [ap.id]: e.target.value }))} placeholder="Optional reply to player..." style={{ flex: 1, padding: '6px 9px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#dcdad5', fontSize: 11 }} />
                      <button onClick={() => handleAppealDecision(ap, true)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>✓ Approve & Unban</button>
                      <button onClick={() => handleAppealDecision(ap, false)} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>✕ Deny Forever</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'hire' && canManageMods && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>ACTIVE STAFF TEAM ({staffList.length})</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {staffList.map((s) => {
                const canEditThisMember = s.id !== user.id && s.role !== 'owner' && (isOwner || s.role === 'mod');
                return (
                  <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#302e2b', padding: '9px 12px', borderRadius: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 800, fontSize: 14 }}>{s.username} {s.country || ''}</span>
                      {roleBadge(s.role)}
                    </div>
                    {canEditThisMember && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        {isOwner && s.role === 'mod' && (
                          <button onClick={() => handleSetRole(s, 'head_of_staff')} style={{ background: '#a855f7', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>Promote to Head</button>
                        )}
                        <button onClick={() => handleSetRole(s, 'player')} style={{ background: '#262522', color: '#ff6b6b', border: '1px solid #45423d', borderRadius: 6, padding: '5px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>Remove Staff</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'logs' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {logs.length === 0 ? (
              <div style={{ background: '#302e2b', borderRadius: 8, padding: 16, textAlign: 'center', fontSize: 12, color: '#9b9892' }}>No moderation actions recorded yet.</div>
            ) : logs.map((l) => (
              <div key={l.id} style={{ background: '#302e2b', padding: '8px 12px', borderRadius: 8, fontSize: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>
                    <strong style={{ color: '#81b64c' }}>{l.actor_name}</strong> → <strong>{l.action}</strong> on <strong style={{ color: '#f7c631' }}>{l.target_name}</strong>
                  </span>
                  <span style={{ color: '#9b9892', fontSize: 11 }}>{new Date(l.created_at).toLocaleDateString()}</span>
                </div>
                {l.reason && <div style={{ color: '#bab8b2', fontSize: 11, marginTop: 2 }}>Note: {l.reason}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
