import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';
import { checkAndFilterCommunityText } from './chatFilter';

const TOPICS = [
  { id: 'Help & Advice', label: '❓ Help & Advice', color: '#60a5fa', bg: 'rgba(59, 130, 246, 0.16)' },
  { id: 'General Chess', label: '♟️ General Chess', color: '#81b64c', bg: 'rgba(129, 182, 76, 0.16)' },
  { id: 'Openings & Strategy', label: '📖 Openings & Strategy', color: '#f7c631', bg: 'rgba(247, 198, 49, 0.16)' },
  { id: 'Game Review', label: '🔍 Game Review', color: '#c084fc', bg: 'rgba(168, 85, 247, 0.16)' },
];

const BLOCKED_WORDS = ['badword1', 'badword2', 'spamword', 'kys'];

function sanitizeForumText(raw, maxLen = 1200) {
  const clean = String(raw || '').trim().slice(0, maxLen);
  if (!clean) return { ok: false, reason: 'Text cannot be empty.' };
  if (/(https?:\/\/|www\.|\.[a-z]{2,}\/)/i.test(clean)) {
    return { ok: false, reason: 'External links are blocked on the ChessArena Forum.' };
  }
  const lower = clean.toLowerCase();
  if (BLOCKED_WORDS.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
    return { ok: false, reason: 'Post blocked by ChessArena Content Filter.' };
  }
  return { ok: true, text: clean };
}

export default function ForumModal({ user, profile, onSelectPlayer, onClose }) {
  const [view, setView] = useState('list'); // 'list' | 'new' | 'thread'
  const [threads, setThreads] = useState([]);
  const [activeThread, setActiveThread] = useState(null);
  const [replies, setReplies] = useState([]);
  const [topicFilter, setTopicFilter] = useState('ALL');
  const [upvotedIds, setUpvotedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);

  const [topic, setTopic] = useState('Help & Advice');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [replyInput, setReplyInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const repliesEndRef = useRef(null);
  const role = profile?.role || 'player';
  const isStaff = ['owner', 'head_of_staff', 'mod'].includes(role);
  const isBanned = Boolean(profile?.is_banned);
  const displayName = profile?.username || user?.email?.split('@')[0] || 'Player';
  const displayAvatar = profile?.avatar_url || '♟';

  const loadThreads = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('forum_threads')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(60);

    setThreads(data || []);
    setLoading(false);
  };

  useEffect(() => {
    loadThreads();
  }, []);

  const openThread = async (thread) => {
    setActiveThread(thread);
    setView('thread');
    setErrorMsg('');
    setReplyInput('');

    const { data } = await supabase
      .from('forum_replies')
      .select('*')
      .eq('thread_id', thread.id)
      .order('created_at', { ascending: true });

    setReplies(data || []);
    setTimeout(() => {
      const box = repliesEndRef.current?.parentElement;
      if (box) box.scrollTop = box.scrollHeight;
    }, 40);
  };

  const handleCreateThread = async (e) => {
    e.preventDefault();
    if (!user || isBanned || submitting) return;
    setErrorMsg('');

    const titleCheck = await checkAndFilterCommunityText({ rawText: title, maxLen: 100, user, username: displayName, sourceLabel: 'Chess Forum' });
    if (!titleCheck.ok) { setErrorMsg(titleCheck.reason); return; }

    const bodyCheck = await checkAndFilterCommunityText({ rawText: body, maxLen: 1500, user, username: displayName, sourceLabel: 'Chess Forum' });
    if (!bodyCheck.ok) { setErrorMsg(bodyCheck.reason); return; }

    setSubmitting(true);
    const { data: created, error } = await supabase
      .from('forum_threads')
      .insert({
        author_id: user.id,
        author_name: displayName,
        author_avatar: displayAvatar,
        author_role: role,
        topic,
        title: titleCheck.text,
        body: bodyCheck.text,
        is_pinned: false,
        upvotes: 1,
        reply_count: 0,
      })
      .select()
      .single();

    if (!error && created) {
      setTitle('');
      setBody('');
      await loadThreads();
      openThread(created);
    } else if (error) {
      setErrorMsg(error.message || 'Could not publish post.');
    }
    setSubmitting(false);
  };

  const handlePostReply = async (e) => {
    e.preventDefault();
    if (!user || isBanned || !activeThread || submitting) return;
    setErrorMsg('');

    const replyCheck = await checkAndFilterCommunityText({ rawText: replyInput, maxLen: 1000, user, username: displayName, sourceLabel: 'Forum Thread: ' + activeThread.title });
    if (!replyCheck.ok) { setErrorMsg(replyCheck.reason); return; }

    setSubmitting(true);
    const { data: inserted, error } = await supabase
      .from('forum_replies')
      .insert({
        thread_id: activeThread.id,
        author_id: user.id,
        author_name: displayName,
        author_avatar: displayAvatar,
        author_role: role,
        body: replyCheck.text,
      })
      .select()
      .single();

    if (!error && inserted) {
      const nextCount = (activeThread.reply_count || 0) + 1;
      await supabase.from('forum_threads').update({ reply_count: nextCount }).eq('id', activeThread.id);
      setReplies((prev) => [...prev, inserted]);
      setActiveThread((prev) => ({ ...prev, reply_count: nextCount }));
      setThreads((prev) => prev.map((t) => (t.id === activeThread.id ? { ...t, reply_count: nextCount } : t)));
      setReplyInput('');
      setTimeout(() => {
        const box = repliesEndRef.current?.parentElement;
        if (box) box.scrollTop = box.scrollHeight;
      }, 40);
    }
    setSubmitting(false);
  };

  const handleUpvote = async (e, thread) => {
    e.stopPropagation();
    if (upvotedIds.has(thread.id)) return;
    const nextUpvotes = (thread.upvotes || 0) + 1;
    setUpvotedIds((prev) => new Set(prev).add(thread.id));
    setThreads((prev) => prev.map((t) => (t.id === thread.id ? { ...t, upvotes: nextUpvotes } : t)));
    if (activeThread?.id === thread.id) {
      setActiveThread((prev) => ({ ...prev, upvotes: nextUpvotes }));
    }
    await supabase.from('forum_threads').update({ upvotes: nextUpvotes }).eq('id', thread.id);
  };

  const handleDeleteThread = async (threadId) => {
    await supabase.from('forum_threads').delete().eq('id', threadId);
    setView('list');
    setActiveThread(null);
    loadThreads();
  };

  const handleTogglePin = async (thread) => {
    if (!isStaff) return;
    const nextPin = !thread.is_pinned;
    await supabase.from('forum_threads').update({ is_pinned: nextPin }).eq('id', thread.id);
    if (activeThread?.id === thread.id) setActiveThread((prev) => ({ ...prev, is_pinned: nextPin }));
    loadThreads();
  };

  const roleBadge = (r) => {
    if (r === 'owner') return <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 9, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>👑 OWNER</span>;
    if (r === 'head_of_staff') return <span style={{ background: '#a855f7', color: '#fff', fontSize: 9, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>🎖️ HEAD</span>;
    if (r === 'mod') return <span style={{ background: '#3b82f6', color: '#fff', fontSize: 9, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>🛡️ STAFF</span>;
    return null;
  };

  const topicInfo = (id) => TOPICS.find((t) => t.id === id) || TOPICS[0];
  const filteredThreads = topicFilter === 'ALL' ? threads : threads.filter((t) => t.topic === topicFilter);

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 66, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 740, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 22px 55px rgba(0,0,0,0.7)' }}>
        <div style={{ padding: '16px 20px', background: '#1f1e1b', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#60a5fa' }}>💬 Public Chess Forum & Help</h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>Ask for chess tips, discuss openings, or help fellow players</div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {view !== 'list' && (
              <button onClick={() => { setView('list'); setActiveThread(null); setErrorMsg(''); }} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
                ← All Topics
              </button>
            )}
            {view === 'list' && user && !isBanned && (
              <button onClick={() => { setView('new'); setErrorMsg(''); }} style={{ background: '#81b64c', border: 'none', color: '#fff', borderRadius: 6, padding: '7px 13px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
                + New Post / Ask Help
              </button>
            )}
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
          </div>
        </div>

        {view === 'list' && (
          <div style={{ display: 'flex', gap: 6, padding: '10px 16px', background: '#21201d', borderBottom: '1px solid #383632', flexWrap: 'wrap' }}>
            <button
              onClick={() => setTopicFilter('ALL')}
              style={{ padding: '6px 10px', borderRadius: 6, border: topicFilter === 'ALL' ? '1.5px solid #81b64c' : '1px solid #45423d', background: topicFilter === 'ALL' ? '#363d2e' : '#302e2b', color: '#fff', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
            >
              All ({threads.length})
            </button>
            {TOPICS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTopicFilter(t.id)}
                style={{ padding: '6px 10px', borderRadius: 6, border: topicFilter === t.id ? `1.5px solid ${t.color}` : '1px solid #45423d', background: topicFilter === t.id ? t.bg : '#302e2b', color: t.color, fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <div style={{ background: '#3b2424', color: '#ff6b6b', padding: '8px 16px', fontSize: 12, fontWeight: 800 }}>
            🛡️ {errorMsg}
          </div>
        )}

        {view === 'new' ? (
          <form onSubmit={handleCreateThread} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>Start a Public Discussion or Ask for Help</div>

            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Category</div>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: 6, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13, fontWeight: 700 }}
              >
                {TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Title / Question</div>
              <input
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. How do I defend against the Scholar's Mate? or Best opening for 900 Elo?"
                style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 6, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 14, fontWeight: 700 }}
              />
            </div>

            <div>
              <div style={{ fontSize: 12, color: '#bab8b2', marginBottom: 4, fontWeight: 700 }}>Details</div>
              <textarea
                required
                rows={5}
                maxLength={1500}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your chess question, strategy idea, or discussion topic..."
                style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 6, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13, resize: 'vertical', lineHeight: 1.45 }}
              />
            </div>

            <button type="submit" disabled={submitting} style={{ alignSelf: 'flex-end', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>
              {submitting ? 'Posting...' : '🚀 Publish to Forum'}
            </button>
          </form>
        ) : view === 'thread' && activeThread ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <span style={{ background: topicInfo(activeThread.topic).bg, color: topicInfo(activeThread.topic).color, border: `1px solid ${topicInfo(activeThread.topic).color}`, fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 999 }}>
                    {topicInfo(activeThread.topic).label}
                  </span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button onClick={(e) => handleUpvote(e, activeThread)} style={{ background: '#262522', color: '#81b64c', border: '1px solid #45423d', borderRadius: 6, padding: '3px 9px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
                      ▲ {activeThread.upvotes || 0}
                    </button>
                    {isStaff && (
                      <button onClick={() => handleTogglePin(activeThread)} style={{ background: '#262522', color: '#f7c631', border: '1px solid #45423d', borderRadius: 6, padding: '3px 8px', fontSize: 11, cursor: 'pointer' }}>
                        {activeThread.is_pinned ? 'Unpin' : '📌 Pin'}
                      </button>
                    )}
                    {(isStaff || activeThread.author_id === user?.id) && (
                      <button onClick={() => handleDeleteThread(activeThread.id)} style={{ background: '#3b2424', color: '#ff6b6b', border: '1px solid #ca3431', borderRadius: 6, padding: '3px 8px', fontSize: 11, cursor: 'pointer' }}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>{activeThread.title}</h3>
                <div style={{ fontSize: 13, color: '#eae8e3', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{activeThread.body}</div>

                <div style={{ fontSize: 11, color: '#9b9892', borderTop: '1px solid #3c3a36', paddingTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    onClick={() => onSelectPlayer && onSelectPlayer({ id: activeThread.author_id, username: activeThread.author_name, avatar_url: activeThread.author_avatar })}
                    style={{ fontWeight: 800, color: '#fff', cursor: 'pointer' }}
                  >
                    {activeThread.author_avatar || '♟'} {activeThread.author_name}
                  </span>
                  {roleBadge(activeThread.author_role)}
                  <span>• {new Date(activeThread.created_at).toLocaleString()}</span>
                </div>
              </div>

              <div style={{ fontSize: 12, fontWeight: 800, color: '#bab8b2' }}>
                Replies ({replies.length})
              </div>

              {replies.length === 0 ? (
                <div style={{ padding: 18, textAlign: 'center', color: '#8b8882', fontSize: 12 }}>No replies yet — be the first to help or chime in!</div>
              ) : replies.map((r) => (
                <div key={r.id} style={{ background: '#2b2926', borderLeft: '3px solid #81b64c', borderRadius: 8, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                    <span
                      onClick={() => onSelectPlayer && onSelectPlayer({ id: r.author_id, username: r.author_name, avatar_url: r.author_avatar })}
                      style={{ fontWeight: 800, color: r.author_id === user?.id ? '#81b64c' : '#f7c631', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
                    >
                      <span>{r.author_avatar || '♟'} {r.author_name}</span>
                      {roleBadge(r.author_role)}
                    </span>
                    <span style={{ fontSize: 10, color: '#8b8882' }}>{new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#eae8e3', whiteSpace: 'pre-wrap', lineHeight: 1.4 }}>{r.body}</div>
                </div>
              ))}
              <div ref={repliesEndRef} />
            </div>

            {user && (
              isBanned ? (
                <div style={{ padding: 12, background: '#3b2424', borderTop: '1px solid #ca3431', color: '#ff6b6b', fontSize: 12, fontWeight: 800, textAlign: 'center' }}>
                  🔨 Your account is suspended — you cannot post or reply in the Chess Forum.
                </div>
              ) : (
                <form onSubmit={handlePostReply} style={{ padding: 12, background: '#1f1e1b', borderTop: '1px solid #383632', display: 'flex', gap: 8 }}>
                  <input
                    value={replyInput}
                    onChange={(e) => setReplyInput(e.target.value)}
                    maxLength={1000}
                    placeholder="Write a helpful reply..."
                    style={{ flex: 1, padding: '9px 12px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
                  />
                  <button type="submit" disabled={submitting} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '9px 16px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
                    Reply
                  </button>
                </form>
              )
            )}
          </div>
        ) : (
          <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {loading ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>Loading forum discussions...</div>
            ) : filteredThreads.length === 0 ? (
              <div style={{ padding: 34, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>
                No posts in this category yet. Click <strong>+ New Post / Ask Help</strong> to start one!
              </div>
            ) : filteredThreads.map((t) => {
              const info = topicInfo(t.topic);
              const upvoted = upvotedIds.has(t.id);
              return (
                <div
                  key={t.id}
                  onClick={() => openThread(t)}
                  style={{
                    background: '#302e2b',
                    border: t.is_pinned ? '1.5px solid #f7c631' : '1px solid #45423d',
                    borderRadius: 10,
                    padding: '12px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                      {t.is_pinned && <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>📌 PINNED</span>}
                      <span style={{ background: info.bg, color: info.color, fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 999 }}>{info.label}</span>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: 15, color: '#fff', marginBottom: 3 }}>{t.title}</div>
                    <div style={{ fontSize: 12, color: '#bab8b2', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.body}</div>
                    <div style={{ fontSize: 11, color: '#8b8882', marginTop: 5, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>{t.author_avatar || '♟'} <strong style={{ color: '#dcdad5' }}>{t.author_name}</strong></span>
                      {roleBadge(t.author_role)}
                      <span>• 💬 {t.reply_count || 0} replies</span>
                    </div>
                  </div>

                  <button
                    onClick={(e) => handleUpvote(e, t)}
                    style={{
                      background: upvoted ? '#363d2e' : '#262522',
                      color: upvoted ? '#81b64c' : '#dcdad5',
                      border: upvoted ? '1px solid #81b64c' : '1px solid #45423d',
                      borderRadius: 8,
                      padding: '8px 11px',
                      fontWeight: 900,
                      fontSize: 12,
                      cursor: 'pointer',
                      flexShrink: 0,
                      textAlign: 'center',
                    }}
                  >
                    ▲<br />{t.upvotes || 0}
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
