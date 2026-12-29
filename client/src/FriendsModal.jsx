import { useState, useEffect } from 'react';
import { supabase } from './supabase';

export default function FriendsModal({ user, onChallengeFriend, onClose }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [friends, setFriends] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [sentIds, setSentIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadRelationships = async () => {
    if (!user) return;
    setLoading(true);

    const { data: rows } = await supabase
      .from('friendships')
      .select('*')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);

    const list = rows || [];
    const relatedIds = new Set();
    const pendingSent = [];

    list.forEach((r) => {
      const otherId = r.sender_id === user.id ? r.receiver_id : r.sender_id;
      relatedIds.add(otherId);
      if (r.status === 'pending' && r.sender_id === user.id) pendingSent.push(r.receiver_id);
    });

    setSentIds(pendingSent);

    let profileMap = {};
    if (relatedIds.size > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, elo')
        .in('id', Array.from(relatedIds));
      (profs || []).forEach((p) => { profileMap[p.id] = p; });
    }

    const acceptedList = [];
    const incomingList = [];

    list.forEach((r) => {
      const otherId = r.sender_id === user.id ? r.receiver_id : r.sender_id;
      const otherProf = profileMap[otherId] || { id: otherId, username: 'Player', avatar_url: '♟', elo: 800 };
      if (r.status === 'accepted') {
        acceptedList.push({ friendshipId: r.id, ...otherProf });
      } else if (r.status === 'pending' && r.receiver_id === user.id) {
        incomingList.push({ friendshipId: r.id, ...otherProf });
      }
    });

    setFriends(acceptedList);
    setIncoming(incomingList);
    setLoading(false);
  };

  useEffect(() => {
    loadRelationships();
  }, [user]);

  const handleSearch = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q || !user) return;
    setFeedback('');

    const { data } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, elo')
      .ilike('username', `%${q}%`)
      .neq('id', user.id)
      .limit(8);

    setSearchResults(data || []);
    if (!data || data.length === 0) setFeedback('No players found with that username.');
  };

  const sendFriendRequest = async (targetUser) => {
    if (!user) return;
    setFeedback('');

    const { error } = await supabase.from('friendships').insert({
      sender_id: user.id,
      receiver_id: targetUser.id,
      status: 'pending',
    });

    if (error) {
      setFeedback('Friend request already sent or connected.');
    } else {
      setSentIds((prev) => [...prev, targetUser.id]);
      setFeedback(`Sent friend request to ${targetUser.username}!`);
    }
  };

  const respondRequest = async (friendshipId, accept) => {
    if (accept) {
      await supabase.from('friendships').update({ status: 'accepted' }).eq('id', friendshipId);
    } else {
      await supabase.from('friendships').delete().eq('id', friendshipId);
    }
    loadRelationships();
  };

  const removeFriend = async (friendshipId) => {
    await supabase.from('friendships').delete().eq('id', friendshipId);
    loadRelationships();
  };

  const renderAvatar = (avatar) => {
    const val = avatar || '♟';
    const isImg = val.startsWith('data:') || val.startsWith('http');
    return (
      <div style={{ width: 34, height: 34, borderRadius: 6, background: '#81b64c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, overflow: 'hidden', flexShrink: 0 }}>
        {isImg ? <img src={val} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span>{val}</span>}
      </div>
    );
  };

  const friendIds = new Set(friends.map((f) => f.id));

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.74)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 55, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 460, maxHeight: '85vh', overflowY: 'auto', padding: 22, color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>👥 Friends</h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#9b9892', fontSize: 20, cursor: 'pointer' }}>✕</button>
        </div>

        {/* Search Players */}
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search players by username..."
            style={{ flex: 1, padding: '10px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
          />
          <button type="submit" style={{ padding: '10px 16px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
            Search
          </button>
        </form>

        {feedback && (
          <div style={{ fontSize: 12, fontWeight: 700, color: '#81b64c', marginBottom: 10 }}>{feedback}</div>
        )}

        {/* Search Results */}
        {searchResults.length > 0 && (
          <div style={{ marginBottom: 16, background: '#1f1e1b', borderRadius: 8, padding: 10, border: '1px solid #383632' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>SEARCH RESULTS</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {searchResults.map((p) => {
                const alreadyFriend = friendIds.has(p.id);
                const alreadySent = sentIds.includes(p.id);
                return (
                  <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#262522', padding: '8px 10px', borderRadius: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {renderAvatar(p.avatar_url)}
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{p.username || 'Player'}</div>
                        <div style={{ fontSize: 11, color: '#81b64c', fontFamily: 'monospace' }}>{p.elo} Elo</div>
                      </div>
                    </div>
                    {alreadyFriend ? (
                      <span style={{ fontSize: 12, color: '#81b64c', fontWeight: 800 }}>✓ Friends</span>
                    ) : alreadySent ? (
                      <span style={{ fontSize: 12, color: '#9b9892', fontWeight: 700 }}>Pending...</span>
                    ) : (
                      <button
                        onClick={() => sendFriendRequest(p)}
                        style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                      >
                        + Add Friend
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Incoming Friend Requests */}
        {incoming.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#f7c631', marginBottom: 8 }}>
              FRIEND REQUESTS ({incoming.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {incoming.map((req) => (
                <div key={req.friendshipId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#302e2b', padding: '8px 12px', borderRadius: 8, border: '1px solid #45423d' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {renderAvatar(req.avatar_url)}
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{req.username}</div>
                      <div style={{ fontSize: 11, color: '#81b64c', fontFamily: 'monospace' }}>{req.elo} Elo</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      onClick={() => respondRequest(req.friendshipId, true)}
                      style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => respondRequest(req.friendshipId, false)}
                      style={{ background: '#3d3b37', color: '#dcdad5', border: 'none', borderRadius: 6, padding: '6px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Accepted Friends List */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 8 }}>
            MY FRIENDS ({friends.length})
          </div>
          {loading ? (
            <div style={{ fontSize: 13, color: '#9b9892', textAlign: 'center', padding: 12 }}>Loading friends...</div>
          ) : friends.length === 0 ? (
            <div style={{ background: '#302e2b', borderRadius: 8, padding: 16, textAlign: 'center', fontSize: 13, color: '#9b9892' }}>
              No friends yet. Search a username above to send a friend request!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {friends.map((f) => (
                <div key={f.friendshipId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#302e2b', padding: '10px 12px', borderRadius: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {renderAvatar(f.avatar_url)}
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{f.username}</div>
                      <div style={{ fontSize: 11, color: '#81b64c', fontFamily: 'monospace' }}>{f.elo} Elo</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      onClick={() => onChallengeFriend(f)}
                      style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                    >
                      ⚔️ Challenge
                    </button>
                    <button
                      onClick={() => removeFriend(f.friendshipId)}
                      title="Remove friend"
                      style={{ background: '#262522', color: '#9b9892', border: 'none', borderRadius: 6, padding: '6px 8px', fontSize: 12, cursor: 'pointer' }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
