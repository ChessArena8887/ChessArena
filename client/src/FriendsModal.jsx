import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';
import { checkAndFilterCommunityText } from './chatFilter';

export default function FriendsModal({ user, profile, onChallengeFriend, onClose }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [friends, setFriends] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [sentIds, setSentIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Direct Messaging state
  const [activeChatFriend, setActiveChatFriend] = useState(null);
  const [dmMessages, setDmMessages] = useState([]);
  const [dmInput, setDmInput] = useState('');
  const [dmError, setDmError] = useState('');
  const [sendingDm, setSendingDm] = useState(false);
  const [unreadBySender, setUnreadBySender] = useState({});

  const dmEndRef = useRef(null);
  const myUsername = profile?.username || user?.email?.split('@')[0] || 'Player';
  const isBanned = Boolean(profile?.is_banned);

  const loadUnreadCounts = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('friend_messages')
      .select('sender_id')
      .eq('recipient_id', user.id)
      .eq('is_read', false);

    const counts = {};
    (data || []).forEach((row) => {
      counts[row.sender_id] = (counts[row.sender_id] || 0) + 1;
    });
    setUnreadBySender(counts);
  };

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
        .select('id, username, avatar_url, elo, country, title')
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
    loadUnreadCounts();
  };

  useEffect(() => {
    loadRelationships();
  }, [user]);

  const openFriendChat = async (friend) => {
    setActiveChatFriend(friend);
    setDmError('');
    setDmInput('');

    const { data } = await supabase
      .from('friend_messages')
      .select('*')
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${friend.id}),and(sender_id.eq.${friend.id},recipient_id.eq.${user.id})`)
      .order('created_at', { ascending: true })
      .limit(80);

    setDmMessages(data || []);

    // Mark messages from this friend as read
    await supabase
      .from('friend_messages')
      .update({ is_read: true })
      .eq('sender_id', friend.id)
      .eq('recipient_id', user.id)
      .eq('is_read', false);

    setUnreadBySender((prev) => ({ ...prev, [friend.id]: 0 }));

    setTimeout(() => {
      const box = dmEndRef.current?.parentElement;
      if (box) box.scrollTop = box.scrollHeight;
    }, 40);
  };

  useEffect(() => {
    if (!user || !activeChatFriend) return;

    const channel = supabase
      .channel(`dm-${user.id}-${activeChatFriend.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'friend_messages' },
        async (payload) => {
          const msg = payload.new;
          const isThisConvo =
            (msg.sender_id === activeChatFriend.id && msg.recipient_id === user.id) ||
            (msg.sender_id === user.id && msg.recipient_id === activeChatFriend.id);
          if (!isThisConvo) return;

          setDmMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          if (msg.sender_id === activeChatFriend.id) {
            await supabase.from('friend_messages').update({ is_read: true }).eq('id', msg.id);
          }
          setTimeout(() => {
            const box = dmEndRef.current?.parentElement;
            if (box) box.scrollTop = box.scrollHeight;
          }, 40);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, activeChatFriend]);

  const handleSendDm = async (e) => {
    e.preventDefault();
    if (!user || !activeChatFriend || sendingDm || isBanned) return;
    setDmError('');

    const check = await checkAndFilterCommunityText({
      rawText: dmInput,
      maxLen: 500,
      user,
      username: myUsername,
      sourceLabel: `Friend DM with ${activeChatFriend.username}`,
    });

    if (!check.ok) {
      setDmError(check.reason);
      return;
    }

    setSendingDm(true);
    const { data: inserted, error } = await supabase
      .from('friend_messages')
      .insert({
        sender_id: user.id,
        sender_name: myUsername,
        recipient_id: activeChatFriend.id,
        recipient_name: activeChatFriend.username || 'Friend',
        body: check.text,
        is_read: false,
      })
      .select()
      .single();

    if (!error && inserted) {
      setDmMessages((prev) => (prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted]));
      setDmInput('');
      setTimeout(() => {
        const box = dmEndRef.current?.parentElement;
        if (box) box.scrollTop = box.scrollHeight;
      }, 40);
    } else if (error) {
      setDmError(error.message || 'Could not send message.');
    }
    setSendingDm(false);
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const clean = searchQuery.trim();
    if (!clean) return;
    const { data } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, elo, country, title')
      .ilike('username', `%${clean}%`)
      .neq('id', user.id)
      .limit(10);
    setSearchResults(data || []);
  };

  const handleAddFriend = async (targetUser) => {
    setFeedback('');
    const { error } = await supabase.from('friendships').insert({
      sender_id: user.id,
      receiver_id: targetUser.id,
      status: 'pending',
    });
    if (!error) {
      setFeedback(`Friend request sent to ${targetUser.username}!`);
      loadRelationships();
    }
  };

  const handleAcceptRequest = async (friendshipId) => {
    await supabase.from('friendships').update({ status: 'accepted' }).eq('id', friendshipId);
    loadRelationships();
  };

  const handleDeclineOrRemove = async (friendshipId) => {
    await supabase.from('friendships').delete().eq('id', friendshipId);
    if (activeChatFriend?.friendshipId === friendshipId) setActiveChatFriend(null);
    loadRelationships();
  };

  const friendIds = new Set(friends.map((f) => f.id));

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 66, padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 640, maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 22px 55px rgba(0,0,0,0.7)' }}>
        <div style={{ padding: '16px 20px', background: '#1f1e1b', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#81b64c' }}>
              {activeChatFriend ? `💬 Chat with ${activeChatFriend.username}` : '👥 Friends & Direct Messages'}
            </h2>
            <div style={{ fontSize: 12, color: '#9b9892', marginTop: 2 }}>
              {activeChatFriend
                ? `${activeChatFriend.elo || 800} Elo • Protected by ChessArena Chat Filter`
                : 'Add friends, challenge them to a match, or send direct messages'}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {activeChatFriend && (
              <>
                <button
                  onClick={() => onChallengeFriend(activeChatFriend)}
                  style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 11px', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                >
                  ⚔️ Challenge
                </button>
                <button
                  onClick={() => setActiveChatFriend(null)}
                  style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                >
                  ← Friends
                </button>
              </>
            )}
            <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '6px 11px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
          </div>
        </div>

        {activeChatFriend ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {dmMessages.length === 0 ? (
                <div style={{ padding: 32, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>
                  No messages yet. Say hi or ask {activeChatFriend.username} for a match!
                </div>
              ) : dmMessages.map((m) => {
                const isMine = m.sender_id === user.id;
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: isMine ? 'flex-end' : 'flex-start',
                      maxWidth: '78%',
                      background: isMine ? '#363d2e' : '#302e2b',
                      border: isMine ? '1px solid #81b64c' : '1px solid #45423d',
                      borderRadius: 10,
                      padding: '8px 12px',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 800, color: isMine ? '#81b64c' : '#f7c631', marginBottom: 2 }}>
                      {isMine ? 'You' : m.sender_name}
                    </div>
                    <div style={{ fontSize: 13, color: '#fff', whiteSpace: 'pre-wrap', lineHeight: 1.4 }}>{m.body}</div>
                    <div style={{ fontSize: 10, color: '#8b8882', textAlign: 'right', marginTop: 3 }}>
                      {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                );
              })}
              <div ref={dmEndRef} />
            </div>

            {dmError && (
              <div style={{ background: '#3b2424', color: '#ff6b6b', padding: '7px 14px', fontSize: 12, fontWeight: 800 }}>
                🛡️ {dmError}
              </div>
            )}

            {isBanned ? (
              <div style={{ padding: 12, background: '#3b2424', borderTop: '1px solid #ca3431', color: '#ff6b6b', fontSize: 12, fontWeight: 800, textAlign: 'center' }}>
                🔨 Your account is suspended — you cannot send messages.
              </div>
            ) : (
              <form onSubmit={handleSendDm} style={{ padding: 12, background: '#1f1e1b', borderTop: '1px solid #383632', display: 'flex', gap: 8 }}>
                <input
                  value={dmInput}
                  onChange={(e) => setDmInput(e.target.value)}
                  maxLength={500}
                  placeholder={`Message ${activeChatFriend.username}...`}
                  style={{ flex: 1, padding: '9px 12px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
                />
                <button
                  type="submit"
                  disabled={sendingDm}
                  style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '9px 16px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
                >
                  Send
                </button>
              </form>
            )}
          </div>
        ) : (
          <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8 }}>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search players by username..."
                style={{ flex: 1, padding: '9px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
              />
              <button type="submit" style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 16px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
                Search
              </button>
            </form>

            {feedback && (
              <div style={{ background: 'rgba(129, 182, 76, 0.16)', border: '1px solid #81b64c', color: '#81b64c', padding: '8px 12px', borderRadius: 6, fontSize: 12, fontWeight: 800 }}>
                {feedback}
              </div>
            )}

            {searchResults.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892' }}>SEARCH RESULTS</div>
                {searchResults.map((p) => {
                  const alreadyFriend = friendIds.has(p.id);
                  const alreadySent = sentIds.includes(p.id);
                  return (
                    <div key={p.id} style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: '9px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 18 }}>{p.avatar_url || '♟'}</span>
                        {p.title && <span style={{ background: '#ca3431', color: '#fff', fontSize: 10, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>{p.title}</span>}
                        <strong style={{ fontSize: 14 }}>{p.username}</strong>
                        <span style={{ fontSize: 12, color: '#9b9892' }}>({p.elo || 800})</span>
                      </div>
                      {alreadyFriend ? (
                        <span style={{ fontSize: 12, color: '#81b64c', fontWeight: 800 }}>✓ Friends</span>
                      ) : alreadySent ? (
                        <span style={{ fontSize: 12, color: '#f7c631', fontWeight: 700 }}>Pending</span>
                      ) : (
                        <button onClick={() => handleAddFriend(p)} style={{ background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 11px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
                          + Add Friend
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {incoming.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#f7c631' }}>INCOMING REQUESTS ({incoming.length})</div>
                {incoming.map((req) => (
                  <div key={req.friendshipId} style={{ background: '#302e2b', border: '1px solid #f7c631', borderRadius: 8, padding: '9px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, fontSize: 14 }}>{req.avatar_url || '♟'} {req.username} ({req.elo || 800})</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => handleAcceptRequest(req.friendshipId)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>Accept</button>
                      <button onClick={() => handleDeclineOrRemove(req.friendshipId)} style={{ background: '#3d3b37', color: '#dcdad5', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892' }}>MY FRIENDS ({friends.length})</div>
              {loading ? (
                <div style={{ padding: 20, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>Loading friends...</div>
              ) : friends.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#9b9892', fontSize: 13 }}>
                  No friends added yet. Search a player's username above to add them!
                </div>
              ) : friends.map((f) => {
                const unread = unreadBySender[f.id] || 0;
                return (
                  <div key={f.friendshipId} style={{ background: '#302e2b', border: unread > 0 ? '1.5px solid #60a5fa' : '1px solid #45423d', borderRadius: 9, padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 20 }}>{f.avatar_url || '♟'}</span>
                      {f.title && <span style={{ background: '#ca3431', color: '#fff', fontSize: 10, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>{f.title}</span>}
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 14 }}>{f.username} {f.country || ''}</div>
                        <div style={{ fontSize: 11, color: '#9b9892' }}>{f.elo || 800} Elo</div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        onClick={() => openFriendChat(f)}
                        style={{ background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 11px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                      >
                        💬 Message{unread > 0 ? ` (${unread})` : ''}
                      </button>
                      <button
                        onClick={() => onChallengeFriend(f)}
                        style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 11px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                      >
                        ⚔️ Play
                      </button>
                      <button
                        onClick={() => handleDeclineOrRemove(f.friendshipId)}
                        title="Remove Friend"
                        style={{ background: '#3b2424', color: '#ff6b6b', border: '1px solid #ca3431', borderRadius: 6, padding: '6px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
