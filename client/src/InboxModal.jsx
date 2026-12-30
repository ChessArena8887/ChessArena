import { useState, useEffect } from 'react';
import { supabase } from './supabase';

export default function InboxModal({ user, profile, onUnreadChange, onClose }) {
  const role = profile?.role || 'player';
  const isStaff = ['owner', 'head_of_staff', 'mod'].includes(role);
  const [tab, setTab] = useState('inbox'); // 'inbox' | 'compose'
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  // Staff compose state
  const [audience, setAudience] = useState('single'); // 'single' | 'all'
  const [recipientUsername, setRecipientUsername] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState('');

  const actorName = profile?.username || user?.email?.split('@')[0] || 'Staff';

  const loadMessages = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('player_notifications')
      .select('*')
      .eq('recipient_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    const list = data || [];
    setMessages(list);
    setLoading(false);
    if (onUnreadChange) {
      onUnreadChange(list.filter((m) => !m.is_read).length);
    }
  };

  useEffect(() => {
    loadMessages();
  }, [user]);

  const handleMarkRead = async (msg) => {
    if (msg.is_read) return;
    await supabase.from('player_notifications').update({ is_read: true }).eq('id', msg.id);
    const updated = messages.map((m) => (m.id === msg.id ? { ...m, is_read: true } : m));
    setMessages(updated);
    if (onUnreadChange) {
      onUnreadChange(updated.filter((m) => !m.is_read).length);
    }
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    await supabase.from('player_notifications').update({ is_read: true }).eq('recipient_id', user.id).eq('is_read', false);
    const updated = messages.map((m) => ({ ...m, is_read: true }));
    setMessages(updated);
    if (onUnreadChange) onUnreadChange(0);
  };

  const handleDelete = async (id) => {
    await supabase.from('player_notifications').delete().eq('id', id);
    const updated = messages.filter((m) => m.id !== id);
    setMessages(updated);
    if (onUnreadChange) {
      onUnreadChange(updated.filter((m) => !m.is_read).length);
    }
  };

  const handleSendNotification = async (e) => {
    e.preventDefault();
    if (!isStaff || sending) return;
    setStatusFeedback('');
    const cleanTitle = title.trim().slice(0, 80);
    const cleanBody = body.trim().slice(0, 1200);
    if (!cleanTitle || !cleanBody) return;

    setSending(true);
    if (audience === 'all') {
      const { data: allProfiles } = await supabase.from('profiles').select('id').limit(500);
      const rows = (allProfiles || []).map((p) => ({
        recipient_id: p.id,
        sender_name: actorName,
        sender_role: role,
        title: cleanTitle,
        body: cleanBody,
        is_read: false,
      }));
      if (rows.length > 0) {
        await supabase.from('player_notifications').insert(rows);
      }
      setStatusFeedback(`📢 Sent notification to all ${rows.length} players!`);
    } else {
      const cleanUser = recipientUsername.trim();
      const { data: target } = await supabase.from('profiles').select('id, username').ilike('username', cleanUser).maybeSingle();
      if (!target) {
        setStatusFeedback('Player username not found.');
        setSending(false);
        return;
      }
      await supabase.from('player_notifications').insert({
        recipient_id: target.id,
        sender_name: actorName,
        sender_role: role,
        title: cleanTitle,
        body: cleanBody,
        is_read: false,
      });
      setStatusFeedback(`✅ Sent notification to ${target.username}!`);
    }

    setTitle('');
    setBody('');
    setRecipientUsername('');
    setSending(false);
    loadMessages();
  };

  const roleBadge = (r) => {
    if (r === 'owner') return <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>👑 OWNER</span>;
    if (r === 'head_of_staff') return <span style={{ background: '#a855f7', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🎖️ HEAD OF STAFF</span>;
    if (r === 'mod') return <span style={{ background: '#3b82f6', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🛡️ STAFF</span>;
    return <span style={{ background: '#81b64c', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>♞ CHESSARENA</span>;
  };

  const unreadCount = messages.filter((m) => !m.is_read).length;

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 68, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 660, maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 22px 55px rgba(0,0,0,0.7)' }}>
        <div style={{ padding: '16px 20px', background: '#1f1e1b', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#60a5fa' }}>📨 My Inbox & Notifications</h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>
              Official messages, welcome notes & staff alerts ({unreadCount} unread)
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {isStaff && (
              <>
                <button
                  onClick={() => setTab('inbox')}
                  style={{ background: tab === 'inbox' ? '#25313c' : '#302e2b', border: tab === 'inbox' ? '1.5px solid #60a5fa' : '1px solid #45423d', color: '#fff', borderRadius: 6, padding: '6px 11px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                >
                  📨 Inbox ({messages.length})
                </button>
                <button
                  onClick={() => { setStatusFeedback(''); setTab('compose'); }}
                  style={{ background: tab === 'compose' ? '#363d2e' : '#302e2b', border: tab === 'compose' ? '1.5px solid #81b64c' : '1px solid #45423d', color: '#81b64c', borderRadius: 6, padding: '6px 11px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                >
                  📢 Send Notification
                </button>
              </>
            )}
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
          </div>
        </div>

        {isStaff && tab === 'compose' ? (
          <form onSubmit={handleSendNotification} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>Send Official Staff Notification</div>

            {statusFeedback && (
              <div style={{ background: 'rgba(129, 182, 76, 0.16)', border: '1px solid #81b64c', color: '#81b64c', padding: '8px 12px', borderRadius: 6, fontSize: 12, fontWeight: 800 }}>
                {statusFeedback}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setAudience('single')}
                style={{ flex: 1, padding: '9px 12px', borderRadius: 8, border: audience === 'single' ? '1.5px solid #60a5fa' : '1px solid #45423d', background: audience === 'single' ? '#25313c' : '#302e2b', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
              >
                👤 Specific Player
              </button>
              <button
                type="button"
                onClick={() => setAudience('all')}
                style={{ flex: 1, padding: '9px 12px', borderRadius: 8, border: audience === 'all' ? '1.5px solid #f7c631' : '1px solid #45423d', background: audience === 'all' ? '#3a3525' : '#302e2b', color: '#f7c631', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
              >
                🌍 Broadcast to All Players
              </button>
            </div>

            {audience === 'single' && (
              <div>
                <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Recipient Username</div>
                <input
                  required
                  value={recipientUsername}
                  onChange={(e) => setRecipientUsername(e.target.value)}
                  placeholder="Exact player username..."
                  style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 6, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
                />
              </div>
            )}

            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Subject / Title</div>
              <input
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Tournament Reminder or Account Notice"
                style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 6, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13, fontWeight: 700 }}
              />
            </div>

            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Message</div>
              <textarea
                required
                rows={4}
                maxLength={1200}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your message..."
                style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 6, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13, resize: 'vertical', lineHeight: 1.45 }}
              />
            </div>

            <button type="submit" disabled={sending} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '11px 16px', fontWeight: 900, fontSize: 14, cursor: 'pointer' }}>
              {sending ? 'Sending...' : '📨 Send Notification'}
            </button>
          </form>
        ) : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {unreadCount > 0 && (
              <div style={{ padding: '8px 16px', background: 'rgba(96, 165, 250, 0.14)', borderBottom: '1px solid #3b82f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#60a5fa' }}>🔔 {unreadCount} unread message{unreadCount === 1 ? '' : 's'}</span>
                <button onClick={handleMarkAllRead} style={{ background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 5, padding: '4px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>
                  Mark All Read
                </button>
              </div>
            )}

            <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {loading ? (
                <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>Loading your inbox...</div>
              ) : messages.length === 0 ? (
                <div style={{ padding: 34, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>Your inbox is empty!</div>
              ) : messages.map((m) => (
                <div
                  key={m.id}
                  onClick={() => handleMarkRead(m)}
                  style={{
                    background: '#302e2b',
                    border: !m.is_read ? '1.5px solid #60a5fa' : '1px solid #45423d',
                    borderRadius: 10,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    cursor: !m.is_read ? 'pointer' : 'default',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {!m.is_read && <span style={{ background: '#60a5fa', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>NEW</span>}
                      <strong style={{ fontSize: 14, color: '#fff' }}>{m.title}</strong>
                      {roleBadge(m.sender_role)}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 11, color: '#9b9892' }}>From {m.sender_name} • {new Date(m.created_at).toLocaleDateString()}</span>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(m.id); }}
                        style={{ background: '#3b2424', color: '#ff6b6b', border: '1px solid #ca3431', borderRadius: 5, padding: '2px 7px', fontSize: 11, cursor: 'pointer' }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div style={{ fontSize: 13, color: '#eae8e3', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                    {m.body}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
