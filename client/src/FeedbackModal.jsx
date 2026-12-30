import { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { checkAndFilterCommunityText } from './chatFilter';

const FEEDBACK_CATEGORIES = [
  { id: 'Feature Idea', label: '💡 Feature Idea', color: '#81b64c' },
  { id: 'Bug Report', label: '🐛 Bug Report', color: '#ff6b6b' },
  { id: 'UI / Design', label: '🎨 UI / Design', color: '#60a5fa' },
  { id: 'Compliment', label: '⭐ Compliment', color: '#f7c631' },
];

export default function FeedbackModal({ user, profile, onUnreadChange, onClose }) {
  const isOwner = profile?.role === 'owner';
  const [tab, setTab] = useState(isOwner ? 'inbox' : 'send'); // 'send' | 'inbox'
  const [category, setCategory] = useState('Feature Idea');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [inboxItems, setInboxItems] = useState([]);
  const [loadingInbox, setLoadingInbox] = useState(false);

  const displayName = profile?.username || user?.email?.split('@')[0] || 'Player';
  const displayAvatar = profile?.avatar_url || '♟';

  const loadOwnerInbox = async () => {
    if (!isOwner) return;
    setLoadingInbox(true);
    const { data } = await supabase
      .from('player_feedback')
      .select('*')
      .order('is_read', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(60);

    const list = data || [];
    setInboxItems(list);
    setLoadingInbox(false);

    const unreadCount = list.filter((item) => !item.is_read).length;
    if (onUnreadChange) onUnreadChange(unreadCount);
  };

  useEffect(() => {
    if (isOwner && tab === 'inbox') {
      loadOwnerInbox();
    }
  }, [isOwner, tab]);

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!user || submitting) return;
    setErrorMsg('');

    const check = await checkAndFilterCommunityText({
      rawText: message,
      maxLen: 1000,
      user,
      username: displayName,
      sourceLabel: 'Player Feedback',
    });
    if (!check.ok) {
      setErrorMsg(check.reason);
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from('player_feedback').insert({
      sender_id: user.id,
      sender_name: displayName,
      sender_avatar: displayAvatar,
      category,
      rating,
      message: check.text,
      is_read: false,
    });

    if (!error) {
      setMessage('');
      setSubmitted(true);
      if (isOwner) loadOwnerInbox();
    } else {
      setErrorMsg(error.message || 'Could not send feedback.');
    }
    setSubmitting(false);
  };

  const handleMarkRead = async (item) => {
    if (item.is_read) return;
    await supabase.from('player_feedback').update({ is_read: true }).eq('id', item.id);
    const next = inboxItems.map((i) => (i.id === item.id ? { ...i, is_read: true } : i));
    setInboxItems(next);
    if (onUnreadChange) onUnreadChange(next.filter((i) => !i.is_read).length);
  };

  const handleMarkAllRead = async () => {
    await supabase.from('player_feedback').update({ is_read: true }).eq('is_read', false);
    const next = inboxItems.map((i) => ({ ...i, is_read: true }));
    setInboxItems(next);
    if (onUnreadChange) onUnreadChange(0);
  };

  const handleDeleteFeedback = async (id) => {
    await supabase.from('player_feedback').delete().eq('id', id);
    const next = inboxItems.filter((i) => i.id !== id);
    setInboxItems(next);
    if (onUnreadChange) onUnreadChange(next.filter((i) => !i.is_read).length);
  };

  const unreadTotal = inboxItems.filter((i) => !i.is_read).length;

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 68, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 660, maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 22px 55px rgba(0,0,0,0.7)' }}>
        <div style={{ padding: '16px 20px', background: '#1f1e1b', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#81b64c' }}>
              {isOwner && tab === 'inbox' ? '📬 Owner Feedback Inbox' : '💡 Send Feedback to Owner'}
            </h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>
              {isOwner && tab === 'inbox'
                ? `${unreadTotal} unread message${unreadTotal === 1 ? '' : 's'} from ChessArena players`
                : 'Share ideas, report bugs, or suggest new features directly to the Owner'}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {isOwner && (
              <>
                <button
                  onClick={() => setTab('inbox')}
                  style={{ background: tab === 'inbox' ? '#3a3525' : '#302e2b', border: tab === 'inbox' ? '1.5px solid #f7c631' : '1px solid #45423d', color: '#f7c631', borderRadius: 6, padding: '6px 11px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                >
                  📬 Owner Inbox{unreadTotal > 0 ? ` (${unreadTotal})` : ''}
                </button>
                <button
                  onClick={() => { setSubmitted(false); setTab('send'); }}
                  style={{ background: tab === 'send' ? '#363d2e' : '#302e2b', border: tab === 'send' ? '1.5px solid #81b64c' : '1px solid #45423d', color: '#fff', borderRadius: 6, padding: '6px 11px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                >
                  ✍️ Test Form
                </button>
              </>
            )}
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
          </div>
        </div>

        {errorMsg && (
          <div style={{ background: '#3b2424', color: '#ff6b6b', padding: '8px 16px', fontSize: 12, fontWeight: 800 }}>
            🛡️ {errorMsg}
          </div>
        )}

        {isOwner && tab === 'inbox' ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {unreadTotal > 0 && (
              <div style={{ padding: '8px 16px', background: 'rgba(247, 198, 49, 0.14)', borderBottom: '1px solid #f7c631', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#f7c631' }}>🔔 You have {unreadTotal} unread feedback notification{unreadTotal === 1 ? '' : 's'}!</span>
                <button onClick={handleMarkAllRead} style={{ background: '#f7c631', color: '#1f1e1b', border: 'none', borderRadius: 5, padding: '4px 10px', fontSize: 11, fontWeight: 900, cursor: 'pointer' }}>
                  Mark All Read
                </button>
              </div>
            )}

            <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {loadingInbox ? (
                <div style={{ padding: 28, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>Loading Owner Inbox...</div>
              ) : inboxItems.length === 0 ? (
                <div style={{ padding: 34, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>No feedback submitted yet.</div>
              ) : inboxItems.map((item) => {
                const catObj = FEEDBACK_CATEGORIES.find((c) => c.id === item.category) || FEEDBACK_CATEGORIES[0];
                return (
                  <div
                    key={item.id}
                    onClick={() => handleMarkRead(item)}
                    style={{
                      background: '#302e2b',
                      border: !item.is_read ? '1.5px solid #f7c631' : '1px solid #45423d',
                      borderRadius: 10,
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      cursor: !item.is_read ? 'pointer' : 'default',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {!item.is_read && (
                          <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>NEW</span>
                        )}
                        <span style={{ fontWeight: 800, fontSize: 14 }}>{item.sender_avatar || '♟'} {item.sender_name}</span>
                        <span style={{ color: catObj.color, fontSize: 11, fontWeight: 800, background: '#262522', padding: '2px 8px', borderRadius: 999 }}>
                          {catObj.label}
                        </span>
                        <span style={{ color: '#f7c631', fontSize: 12 }}>{'★'.repeat(item.rating || 5)}</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 11, color: '#9b9892' }}>{new Date(item.created_at).toLocaleString()}</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteFeedback(item.id); }}
                          style={{ background: '#3b2424', color: '#ff6b6b', border: '1px solid #ca3431', borderRadius: 5, padding: '2px 7px', fontSize: 11, cursor: 'pointer' }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    <div style={{ fontSize: 13, color: '#eae8e3', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                      {item.message}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : submitted ? (
          <div style={{ padding: 36, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div style={{ fontSize: 44 }}>📬</div>
            <h3 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#81b64c' }}>Feedback Sent to the Owner!</h3>
            <p style={{ margin: 0, fontSize: 13, color: '#bab8b2', maxWidth: 420 }}>
              Thank you for helping improve ChessArena! The Owner has been notified in their inbox.
            </p>
            <button onClick={onClose} style={{ marginTop: 6, background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 20px', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>
              Back to ChessArena
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitFeedback} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 6, fontWeight: 700 }}>Feedback Type</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {FEEDBACK_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: category === c.id ? `1.5px solid ${c.color}` : '1px solid #45423d',
                      background: category === c.id ? '#363d2e' : '#302e2b',
                      color: category === c.id ? c.color : '#dcdad5',
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 6, fontWeight: 700 }}>Site Rating</div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 8,
                      border: rating >= star ? '1.5px solid #f7c631' : '1px solid #45423d',
                      background: rating >= star ? '#3a3525' : '#302e2b',
                      color: rating >= star ? '#f7c631' : '#8b8882',
                      fontSize: 18,
                      cursor: 'pointer',
                    }}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Your Message to the Owner</div>
              <textarea
                required
                rows={4}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell the Owner what feature you want added, a bug you spotted, or how your games feel..."
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13, resize: 'vertical', lineHeight: 1.45 }}
              />
            </div>

            <button type="submit" disabled={submitting} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '12px 18px', fontWeight: 900, fontSize: 14, cursor: 'pointer' }}>
              {submitting ? 'Sending...' : '📬 Send to Owner Inbox'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
