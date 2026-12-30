import { useState, useEffect } from 'react';
import { supabase } from './supabase';

export default function StaffModal({ user, profile, onClose }) {
  const [activeTab, setActiveTab] = useState('reports');
  const [staffList, setStaffList] = useState([]);
  const [flaggedList, setFlaggedList] = useState([]);
  const [ticketsList, setTicketsList] = useState([]);
  const [bannedList, setBannedList] = useState([]);
  const [reportsList, setReportsList] = useState([]);
  const [titlesList, setTitlesList] = useState([]);
  const [modLogs, setModLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [targetUsername, setTargetUsername] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [banDurationHours, setBanDurationHours] = useState('24'); // '1' | '24' | '72' | '168' | '720' | 'perm'
  const [feedback, setFeedback] = useState('');
  const [reportNotes, setReportNotes] = useState({});
  const [ticketReplies, setTicketReplies] = useState({});

  const isOwner = profile?.role === 'owner';
  const isHeadOfStaff = profile?.role === 'head_of_staff';
  const actorName = profile?.username || user?.email?.split('@')[0] || 'Staff';

  const loadStaffAndLogs = async () => {
    setLoading(true);
    const [
      { data: staff },
      { data: flagged },
      { data: tickets },
      { data: banned },
      { data: reports },
      { data: logs },
      { data: titles },
    ] = await Promise.all([
      supabase.from('profiles').select('id, username, role, avatar_url, elo').in('role', ['owner', 'head_of_staff', 'mod']),
      supabase.from('profiles').select('id, username, avatar_url, elo, bullet_elo, blitz_elo, rapid_elo, flag_reason').eq('fair_play_flagged', true),
      supabase.from('support_tickets').select('*').eq('status', 'open').order('created_at', { ascending: true }),
      supabase.from('profiles').select('id, username, avatar_url, ban_reason, unappealable_ban, ban_expires_at, elo').eq('is_banned', true),
      supabase.from('player_reports').select('*').eq('status', 'pending').order('created_at', { ascending: false }),
      supabase.from('mod_logs').select('*').order('created_at', { ascending: false }).limit(25),
      supabase.from('title_applications').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
    ]);

    const roleRank = { owner: 0, head_of_staff: 1, mod: 2 };
    setStaffList((staff || []).sort((a, b) => (roleRank[a.role] ?? 9) - (roleRank[b.role] ?? 9)));
    setFlaggedList(flagged || []);
    setTicketsList(tickets || []);
    setBannedList(banned || []);
    setReportsList(reports || []);
    setModLogs(logs || []);
    setTitlesList(titles || []);
    setLoading(false);
  };

  useEffect(() => {
    loadStaffAndLogs();
  }, []);

  const logModAction = async (target, action, reason = '') => {
    await supabase.from('mod_logs').insert({
      actor_id: user.id,
      actor_name: actorName,
      target_id: target?.id || null,
      target_name: target?.username || targetUsername || 'Unknown',
      action,
      reason,
    });
  };

  const findUserByUsername = async (name) => {
    const clean = name.trim();
    if (!clean) return null;
    const { data } = await supabase.from('profiles').select('*').ilike('username', clean).maybeSingle();
    return data;
  };

  const handleRoleChange = async (newRole) => {
    setFeedback('');
    const target = await findUserByUsername(targetUsername);
    if (!target) { setFeedback('Player not found.'); return; }
    if (target.role === 'owner') { setFeedback('Cannot modify Owner role.'); return; }
    if (!isOwner && (newRole === 'head_of_staff' || target.role === 'head_of_staff')) {
      setFeedback('Only Owner can assign or demote Head of Staff.');
      return;
    }

    await supabase.from('profiles').update({ role: newRole }).eq('id', target.id);
    await logModAction(target, `Set role to ${newRole}`, actionReason);
    setFeedback(`Updated ${target.username} to ${newRole.toUpperCase()}.`);
    setTargetUsername('');
    setActionReason('');
    loadStaffAndLogs();
  };

  const handleBanUser = async (unappealable = false, directTarget = null, directReason = '') => {
    setFeedback('');
    const target = directTarget || await findUserByUsername(targetUsername);
    if (!target) { setFeedback('Player not found.'); return; }
    if (['owner', 'head_of_staff', 'mod'].includes(target.role) && !isOwner) {
      setFeedback('Only Owner can ban staff members.');
      return;
    }
    if (target.role === 'owner') { setFeedback('Cannot ban Owner.'); return; }

    const reasonText = (directReason || actionReason).trim() || 'Violation of ChessArena rules';
    await supabase.from('profiles').update({
      is_banned: true,
      ban_reason: reasonText,
      unappealable_ban: unappealable,
    }).eq('id', target.id);

    await logModAction(target, unappealable ? 'Permanent Unappealable Ban' : 'Banned Account', reasonText);
    setFeedback(`Banned ${target.username}${unappealable ? ' (Permanent)' : ''}.`);
    setTargetUsername('');
    setActionReason('');
    loadStaffAndLogs();
  };

  const handleUnban = async (targetUser) => {
    await supabase.from('profiles').update({
      is_banned: false,
      ban_reason: '',
      unappealable_ban: false,
      ban_expires_at: null,
    }).eq('id', targetUser.id);

    await supabase
      .from('player_reports')
      .update({ status: 'resolved', reviewed_by: actorName, staff_note: 'Account unbanned — prior reports cleared.' })
      .eq('reported_user_id', targetUser.id)
      .eq('status', 'pending');

    await logModAction(targetUser, 'Unbanned Account (Cleared prior pending reports)', 'Restored by staff');
    setFeedback(`Unbanned ${targetUser.username}. Fresh offenses will trigger new reports.`);
    loadStaffAndLogs();
  };

  const handleToggleShadowPool = async (targetUser, shouldFlag) => {
    await supabase.from('profiles').update({
      fair_play_flagged: shouldFlag,
      flag_reason: shouldFlag ? (actionReason.trim() || 'Flagged by Staff') : '',
    }).eq('id', targetUser.id);

    await logModAction(targetUser, shouldFlag ? 'Added to Bot Shadow Pool' : 'Cleared from Bot Shadow Pool', actionReason);
    setFeedback(shouldFlag ? `Flagged ${targetUser.username} to Bot Shadow Pool.` : `Cleared ${targetUser.username}.`);
    loadStaffAndLogs();
  };

  const handleReportDecision = async (rep, actionType) => {
    const note = (reportNotes[rep.id] || '').trim() || (actionType === 'dismiss' ? 'Dismissed by staff.' : 'Action taken by staff.');

    if (actionType === 'ban' || actionType === 'permban') {
      const target = rep.reported_user_id
        ? (await supabase.from('profiles').select('*').eq('id', rep.reported_user_id).maybeSingle()).data
        : await findUserByUsername(rep.reported_username);

      if (target && target.role !== 'owner') {
        await supabase.from('profiles').update({
          is_banned: true,
          ban_reason: `${rep.category}: ${note}`,
          unappealable_ban: actionType === 'permban',
        }).eq('id', target.id);
        await logModAction(target, actionType === 'permban' ? 'Permanent Ban (From Report)' : 'Banned (From Report)', rep.category);
      }
    }

    await supabase
      .from('player_reports')
      .update({ status: actionType === 'dismiss' ? 'dismissed' : 'resolved', reviewed_by: actorName, staff_note: note })
      .eq('id', rep.id);

    loadStaffAndLogs();
  };

    const handleTitleDecision = async (appItem, approve) => {
    await supabase
      .from('title_applications')
      .update({ status: approve ? 'approved' : 'denied', reviewed_by: actorName })
      .eq('id', appItem.id);

    if (approve && appItem.user_id) {
      await supabase.from('profiles').update({ title: appItem.requested_title }).eq('id', appItem.user_id);
      await supabase.from('player_notifications').insert({
        recipient_id: appItem.user_id,
        sender_name: actorName,
        sender_role: profile?.role || 'mod',
        title: '🏅 Official Title Verified: ' + appItem.requested_title + '!',
        body: 'Congratulations ' + appItem.username + '! Your ' + appItem.requested_title + ' title verification has been approved by ' + actorName + '. Your official title badge is now active on your profile!',
        is_read: false,
      });
      await logModAction({ id: appItem.user_id, username: appItem.username }, 'Approved Title: ' + appItem.requested_title, appItem.federation_id || '');
    } else if (appItem.user_id) {
      await supabase.from('player_notifications').insert({
        recipient_id: appItem.user_id,
        sender_name: actorName,
        sender_role: profile?.role || 'mod',
        title: 'Title Verification Update',
        body: 'Your application for the ' + appItem.requested_title + ' title could not be verified at this time. You may submit clearer documentation in Settings.',
        is_read: false,
      });
      await logModAction({ id: appItem.user_id, username: appItem.username }, 'Denied Title: ' + appItem.requested_title, '');
    }

    setFeedback(approve ? 'Approved ' + appItem.requested_title + ' title for ' + appItem.username + '!' : 'Denied title request for ' + appItem.username + '.');
    loadStaffAndLogs();
  };

  const handleTicketReply = async (ticket) => {
    const reply = (ticketReplies[ticket.id] || '').trim() || 'Resolved by ChessArena Staff.';
    await supabase
      .from('support_tickets')
      .update({ status: 'closed', staff_reply: reply, handled_by: actorName })
      .eq('id', ticket.id);
    await logModAction({ id: ticket.user_id, username: ticket.username }, 'Closed Support Ticket', reply);
    loadStaffAndLogs();
  };

  const tabs = [
    { id: 'reports', label: `🚨 Reports (${reportsList.length})` },
    { id: 'titles', label: `🏅 Titles (${titlesList.length})` },
    { id: 'actions', label: '🔨 Mod Actions' },
    { id: 'banned', label: `🚫 Banned (${bannedList.length})` },
    { id: 'tickets', label: `🎫 Support (${ticketsList.length})` },
    { id: 'fairplay', label: `🤖 Shadow Pool (${flaggedList.length})` },
    { id: 'logs', label: '📜 Audit Logs' },
  ];

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 740, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 22px 55px rgba(0,0,0,0.7)' }}>
        <div style={{ padding: '16px 20px', background: '#1f1e1b', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: isOwner ? '#f7c631' : '#60a5fa' }}>
              {isOwner ? '👑 Owner & Staff Control Panel' : isHeadOfStaff ? '🎖️ Head of Staff Panel' : '🛡️ Staff Panel'}
            </h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>Signed in as {actorName}</div>
          </div>
          <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 12px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '10px 14px', background: '#21201d', borderBottom: '1px solid #383632' }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                padding: '7px 11px',
                borderRadius: 7,
                border: activeTab === t.id ? '1.5px solid #81b64c' : '1px solid #45423d',
                background: activeTab === t.id ? '#363d2e' : '#302e2b',
                color: '#fff',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div style={{ background: 'rgba(129, 182, 76, 0.16)', borderBottom: '1px solid #81b64c', color: '#81b64c', padding: '8px 16px', fontSize: 12, fontWeight: 800 }}>
            {feedback}
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {loading ? (
            <div style={{ padding: 30, textAlign: 'center', color: '#9b9892' }}>Loading staff data...</div>
          ) : activeTab === 'reports' ? (
            reportsList.length === 0 ? (
              <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No pending player or automated chat filter reports!</div>
            ) : reportsList.map((rep) => (
              <div key={rep.id} style={{ background: '#302e2b', border: rep.reporter_name?.includes('Automated') ? '1px solid #f7c631' : '1px solid #45423d', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ fontWeight: 900, fontSize: 14, color: '#ff6b6b' }}>
                    Reported: <span style={{ color: '#fff' }}>{rep.reported_username}</span> • <span style={{ color: '#f7c631' }}>{rep.category}</span>
                  </div>
                  <span style={{ fontSize: 11, color: '#9b9892' }}>By {rep.reporter_name} • {new Date(rep.created_at).toLocaleString()}</span>
                </div>

                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: 12, background: '#1f1e1b', border: '1px solid #383632', borderRadius: 6, padding: 10, color: '#eae8e3', maxHeight: 160, overflowY: 'auto' }}>
                  {rep.details}
                </pre>

                <input
                  value={reportNotes[rep.id] || ''}
                  onChange={(e) => setReportNotes((p) => ({ ...p, [rep.id]: e.target.value }))}
                  placeholder="Optional staff note..."
                  style={{ padding: '7px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }}
                />

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button onClick={() => handleReportDecision(rep, 'ban')} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>🔨 Ban Player</button>
                  <button onClick={() => handleReportDecision(rep, 'permban')} style={{ background: '#7f1d1d', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>⛔ Perm Ban</button>
                  <button onClick={() => handleReportDecision(rep, 'resolve')} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>✅ Warn / Resolve</button>
                  <button onClick={() => handleReportDecision(rep, 'dismiss')} style={{ background: '#3d3b37', color: '#dcdad5', border: 'none', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Dismiss</button>
                </div>
              </div>
            ))
                    ) : activeTab === 'titles' ? (
            titlesList.length === 0 ? (
              <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No pending title verification requests!</div>
            ) : titlesList.map((item) => (
              <div key={item.id} style={{ background: '#302e2b', border: '1px solid #f7c631', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ fontWeight: 900, fontSize: 15 }}>
                    <span style={{ background: '#ca3431', color: '#fff', padding: '2px 7px', borderRadius: 4, fontSize: 12, marginRight: 6 }}>{item.requested_title}</span>
                    <span>{item.username}</span>
                    {item.federation_id && <span style={{ fontSize: 12, color: '#81b64c', marginLeft: 8 }}>ID: {item.federation_id}</span>}
                  </div>
                  <span style={{ fontSize: 11, color: '#9b9892' }}>{new Date(item.created_at).toLocaleString()}</span>
                </div>

                {item.notes && <div style={{ fontSize: 12, color: '#dcdad5' }}>Notes: {item.notes}</div>}

                {item.proof_image && (
                  <a href={item.proof_image} target="_blank" rel="noreferrer" title="Click to open full-size image">
                    <img src={item.proof_image} alt="Title verification proof" style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 8, background: '#181715', border: '1px solid #45423d' }} />
                  </a>
                )}

                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => handleTitleDecision(item, true)} style={{ flex: 1, background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 12px', fontWeight: 900, fontSize: 12, cursor: 'pointer' }}>
                    ✅ Approve & Grant {item.requested_title}
                  </button>
                  <button onClick={() => handleTitleDecision(item, false)} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 12px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
                    ✕ Deny
                  </button>
                </div>
              </div>
            ))
          ) : activeTab === 'actions' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontWeight: 800, fontSize: 14 }}>Target Player Action</div>
                <input value={targetUsername} onChange={(e) => setTargetUsername(e.target.value)} placeholder="Exact player username..." style={{ padding: '9px 12px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 13 }} />
                                <input value={actionReason} onChange={(e) => setActionReason(e.target.value)} placeholder="Reason (shown to player if banned)..." style={{ padding: '9px 12px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 13 }} />

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#bab8b2' }}>⏱️ Ban Duration:</span>
                  <select
                    value={banDurationHours}
                    onChange={(e) => setBanDurationHours(e.target.value)}
                    style={{ padding: '7px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#f7c631', fontSize: 12, fontWeight: 800 }}
                  >
                    <option value="1">1 Hour</option>
                    <option value="24">24 Hours (1 Day)</option>
                    <option value="72">3 Days</option>
                    <option value="168">7 Days (1 Week)</option>
                    <option value="720">30 Days</option>
                    <option value="perm">Permanent (No Expiry)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button onClick={() => handleBanUser(false)} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 14px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>🔨 Ban Account</button>
                  <button onClick={() => handleBanUser(true)} style={{ background: '#7f1d1d', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 14px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>⛔ Unappealable Ban</button>
                  {(isOwner || isHeadOfStaff) && (
                    <>
                      <button onClick={() => handleRoleChange('mod')} style={{ background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 14px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>🛡️ Promote Staff</button>
                      {isOwner && <button onClick={() => handleRoleChange('head_of_staff')} style={{ background: '#a855f7', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 14px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>🎖️ Promote Head of Staff</button>}
                      <button onClick={() => handleRoleChange('player')} style={{ background: '#3d3b37', color: '#dcdad5', border: 'none', borderRadius: 6, padding: '8px 14px', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>Demote to Player</button>
                    </>
                  )}
                </div>
              </div>

              <div style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 10, padding: 14 }}>
                <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 8 }}>Active Staff Team ({staffList.length})</div>
                {staffList.map((s) => (
                  <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #383632', fontSize: 13 }}>
                    <span>{s.avatar_url || '♟'} <strong>{s.username}</strong></span>
                    <span style={{ color: s.role === 'owner' ? '#f7c631' : s.role === 'head_of_staff' ? '#c084fc' : '#60a5fa', fontWeight: 800 }}>{(s.role === 'mod' ? 'STAFF' : s.role.replace('_', ' ').toUpperCase())}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === 'banned' ? (
            bannedList.length === 0 ? (
              <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No banned accounts.</div>
            ) : bannedList.map((b) => (
              <div key={b.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{b.username} {b.unappealable_ban && <span style={{ color: '#ff6b6b', fontSize: 11 }}>(PERMANENT)</span>}</div>
                  <div style={{ fontSize: 12, color: '#bab8b2' }}>Reason: {b.ban_reason || 'Rule violation'} {b.ban_expires_at ? ' • Expires: ' + new Date(b.ban_expires_at).toLocaleString() : ''}</div>
                </div>
                <button onClick={() => handleUnban(b)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>Unban Account</button>
              </div>
            ))
          ) : activeTab === 'tickets' ? (
            ticketsList.length === 0 ? (
              <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No open support tickets.</div>
            ) : ticketsList.map((t) => (
              <div key={t.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontWeight: 800, fontSize: 13 }}>{t.username} — <span style={{ color: '#81b64c' }}>{t.topic}</span></div>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12, background: '#1f1e1b', padding: 8, borderRadius: 6, color: '#dcdad5' }}>{t.transcript}</pre>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input value={ticketReplies[t.id] || ''} onChange={(e) => setTicketReplies((p) => ({ ...p, [t.id]: e.target.value }))} placeholder="Staff response..." style={{ flex: 1, padding: '6px 9px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }} />
                  <button onClick={() => handleTicketReply(t)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 12px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>Resolve</button>
                </div>
              </div>
            ))
          ) : activeTab === 'fairplay' ? (
            flaggedList.length === 0 ? (
              <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No players in the Bot Shadow Pool.</div>
            ) : flaggedList.map((f) => (
              <div key={f.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{f.username} ({f.elo} Elo)</div>
                  <div style={{ fontSize: 12, color: '#f7c631' }}>{f.flag_reason || 'Flagged for review'}</div>
                </div>
                <button onClick={() => handleToggleShadowPool(f, false)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>Remove Flag</button>
              </div>
            ))
          ) : (
            modLogs.map((l) => (
              <div key={l.id} style={{ background: '#302e2b', borderRadius: 6, padding: '8px 12px', fontSize: 12, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span><strong>{l.actor_name}</strong> → {l.action} on <strong>{l.target_name}</strong> {l.reason ? `(${l.reason})` : ''}</span>
                <span style={{ color: '#8b8882', flexShrink: 0 }}>{new Date(l.created_at).toLocaleDateString()}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
