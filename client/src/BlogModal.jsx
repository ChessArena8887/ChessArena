import { useState, useEffect } from 'react';
import { supabase } from './supabase';

const CATEGORIES = [
  { id: 'Update', label: '🚀 Site Update', color: '#81b64c', bg: 'rgba(129, 182, 76, 0.16)' },
  { id: 'Safety', label: '🛡️ Safety Announcement', color: '#ff6b6b', bg: 'rgba(202, 52, 49, 0.18)' },
  { id: 'Event', label: '🏆 Event / Tournament', color: '#f7c631', bg: 'rgba(247, 198, 49, 0.16)' },
  { id: 'Patch Notes', label: '🛠️ Patch Notes', color: '#60a5fa', bg: 'rgba(59, 130, 246, 0.16)' },
];

export default function BlogModal({ user, profile, onClose }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showComposer, setShowComposer] = useState(false);
  const [filterCat, setFilterCat] = useState('ALL');
  const [likedIds, setLikedIds] = useState(new Set());

  const [category, setCategory] = useState('Update');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const role = profile?.role || 'player';
  const canPost = ['owner', 'head_of_staff', 'mod'].includes(role);
  const authorName = profile?.username || user?.email?.split('@')[0] || 'Staff';

  const loadPosts = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('announcements')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50);

    setPosts(data || []);
    setLoading(false);
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!canPost || publishing) return;
    const cleanTitle = title.trim().slice(0, 90);
    const cleanContent = content.trim().slice(0, 2000);
    if (!cleanTitle || !cleanContent) return;

    setPublishing(true);
    const { error } = await supabase.from('announcements').insert({
      author_id: user?.id || null,
      author_name: authorName,
      author_role: role,
      category,
      title: cleanTitle,
      content: cleanContent,
      is_pinned: isPinned,
      likes: 0,
    });

    if (!error) {
      setTitle('');
      setContent('');
      setIsPinned(false);
      setShowComposer(false);
      await loadPosts();
    }
    setPublishing(false);
  };

  const handleTogglePin = async (post) => {
    if (!canPost) return;
    await supabase.from('announcements').update({ is_pinned: !post.is_pinned }).eq('id', post.id);
    loadPosts();
  };

  const handleDelete = async (postId) => {
    if (!canPost) return;
    await supabase.from('announcements').delete().eq('id', postId);
    loadPosts();
  };

  const handleLike = async (post) => {
    if (likedIds.has(post.id)) return;
    const nextLikes = (post.likes || 0) + 1;
    setLikedIds((prev) => new Set(prev).add(post.id));
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, likes: nextLikes } : p)));
    await supabase.from('announcements').update({ likes: nextLikes }).eq('id', post.id);
  };

  const roleBadge = (r) => {
    if (r === 'owner') return <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>👑 OWNER</span>;
    if (r === 'head_of_staff') return <span style={{ background: '#a855f7', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🎖️ HEAD OF STAFF</span>;
    return <span style={{ background: '#3b82f6', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🛡️ STAFF</span>;
  };

  const catStyle = (catId) => CATEGORIES.find((c) => c.id === catId) || CATEGORIES[0];
  const visiblePosts = filterCat === 'ALL' ? posts : posts.filter((p) => p.category === filterCat);

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 66, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 720, maxHeight: '89vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 22px 55px rgba(0,0,0,0.7)' }}>
        <div style={{ padding: '16px 20px', background: '#1f1e1b', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#81b64c' }}>📰 ChessArena News & Safety Blog</h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>Official updates, patch notes, and safety announcements from Staff</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {canPost && (
              <button
                onClick={() => setShowComposer((s) => !s)}
                style={{ background: showComposer ? '#3d3b37' : '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 12px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
              >
                {showComposer ? '✕ Cancel Post' : '✍️ New Announcement'}
              </button>
            )}
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, padding: '10px 16px', background: '#21201d', borderBottom: '1px solid #383632', flexWrap: 'wrap' }}>
          <button
            onClick={() => setFilterCat('ALL')}
            style={{ padding: '6px 10px', borderRadius: 6, border: filterCat === 'ALL' ? '1.5px solid #81b64c' : '1px solid #45423d', background: filterCat === 'ALL' ? '#363d2e' : '#302e2b', color: '#fff', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
          >
            All Posts ({posts.length})
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilterCat(c.id)}
              style={{ padding: '6px 10px', borderRadius: 6, border: filterCat === c.id ? `1.5px solid ${c.color}` : '1px solid #45423d', background: filterCat === c.id ? c.bg : '#302e2b', color: c.color, fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
            >
              {c.label}
            </button>
          ))}
        </div>

        {canPost && showComposer && (
          <form onSubmit={handlePublish} style={{ padding: 16, background: '#1f1e1b', borderBottom: '1px solid #45423d', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ padding: '8px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12, fontWeight: 800 }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>

              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#f7c631', cursor: 'pointer' }}>
                <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
                📌 Pin to Top
              </label>
            </div>

            <input
              required
              maxLength={90}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement Headline (e.g. New Chat Filter & Community Clubs Update)"
              style={{ padding: '9px 12px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 14, fontWeight: 700 }}
            />

            <textarea
              required
              rows={4}
              maxLength={2000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your update or safety notice for all ChessArena players..."
              style={{ padding: '9px 12px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 13, resize: 'vertical', lineHeight: 1.45 }}
            />

            <button type="submit" disabled={publishing} style={{ alignSelf: 'flex-end', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 7, padding: '9px 18px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
              {publishing ? 'Publishing...' : '📢 Publish Announcement'}
            </button>
          </form>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {loading ? (
            <div style={{ padding: 30, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>Loading announcements...</div>
          ) : visiblePosts.length === 0 ? (
            <div style={{ padding: 34, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>
              No announcements posted yet.{canPost ? ' Click "✍️ New Announcement" above to post the first update!' : ''}
            </div>
          ) : visiblePosts.map((post) => {
            const st = catStyle(post.category);
            const liked = likedIds.has(post.id);
            return (
              <article
                key={post.id}
                style={{
                  background: '#302e2b',
                  border: post.is_pinned ? '1.5px solid #f7c631' : post.category === 'Safety' ? '1px solid #ca3431' : '1px solid #45423d',
                  borderRadius: 10,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {post.is_pinned && (
                      <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>📌 PINNED</span>
                    )}
                    <span style={{ background: st.bg, color: st.color, border: `1px solid ${st.color}`, fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 999 }}>
                      {st.label}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 11, color: '#9b9892' }}>{new Date(post.created_at).toLocaleDateString()}</span>
                    {canPost && (
                      <>
                        <button onClick={() => handleTogglePin(post)} title="Pin / Unpin" style={{ background: '#262522', color: '#f7c631', border: '1px solid #45423d', borderRadius: 5, padding: '2px 7px', fontSize: 11, cursor: 'pointer' }}>
                          {post.is_pinned ? 'Unpin' : '📌 Pin'}
                        </button>
                        <button onClick={() => handleDelete(post.id)} title="Delete Post" style={{ background: '#3b2424', color: '#ff6b6b', border: '1px solid #ca3431', borderRadius: 5, padding: '2px 7px', fontSize: 11, cursor: 'pointer' }}>
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: '#fff' }}>{post.title}</h3>

                <div style={{ fontSize: 13, color: '#eae8e3', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                  {post.content}
                </div>

                <div style={{ borderTop: '1px solid #3c3a36', paddingTop: 8, marginTop: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#bab8b2' }}>
                    <span>Posted by <strong style={{ color: '#fff' }}>{post.author_name}</strong></span>
                    {roleBadge(post.author_role)}
                  </div>

                  <button
                    onClick={() => handleLike(post)}
                    style={{
                      background: liked ? '#363d2e' : '#262522',
                      color: liked ? '#81b64c' : '#dcdad5',
                      border: liked ? '1px solid #81b64c' : '1px solid #45423d',
                      borderRadius: 6,
                      padding: '4px 10px',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: liked ? 'default' : 'pointer',
                    }}
                  >
                    👍 {post.likes || 0}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
