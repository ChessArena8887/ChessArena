import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';

function generateSupportAiReply(text, profile) {
  const q = text.toLowerCase();

  if (q.includes('ban') || q.includes('appeal') || q.includes('suspend')) {
    return {
      reply: profile?.is_banned
        ? `I see your account currently has an active suspension (${profile.ban_reason || 'Rule violation'}). ${profile.unappealable_ban ? 'This ban was marked permanent and unappealable by the Site Owner.' : 'You can submit your 1-time appeal using the red banner at the top of the screen, or I can transfer you to a Moderator right now.'}`
        : 'Your account is in good standing with no active bans! If you are asking about another account or a false ban, click "Transfer to Mod / Support Rep" below.',
      suggestTransfer: true,
    };
  }

  if (q.includes('bot') || q.includes('flag') || q.includes('anti-cheat') || q.includes('anticheat') || q.includes('shadow')) {
    return {
      reply: profile?.fair_play_flagged
        ? `Your account currently has a Fair-Play review flag (${profile.flag_reason || 'automated accuracy/timing check'}), which routes rated matchmaking to practice bots until reviewed. Would you like me to transfer you to a Moderator to review your account?`
        : 'ChessArena automatically checks online games for engine-level accuracy and robotic move timing. Your account is currently clear! Need a staff member to inspect a specific match?',
      suggestTransfer: Boolean(profile?.fair_play_flagged),
    };
  }

  if (q.includes('elo') || q.includes('rating') || q.includes('abort') || q.includes('resign') || q.includes('quit')) {
    return {
      reply: 'Rated Bullet (1m), Blitz (3m), and Rapid (10m) each track their own Elo. You can abort before Move 1 with 0 Elo change; after Move 1, resigning or closing the tab awards the win and rating points to your opponent.',
      suggestTransfer: false,
    };
  }

  if (q.includes('focus') || q.includes('hide') || q.includes('theme') || q.includes('avatar') || q.includes('username')) {
    return {
      reply: 'You can toggle 🎯 Focus Mode (to hide your opponent’s name, avatar, and Elo during games), change your username, flag, or profile picture right inside ⚙️ Settings!',
      suggestTransfer: false,
    };
  }

  if (q.includes('mod') || q.includes('staff') || q.includes('human') || q.includes('rep') || q.includes('agent') || q.includes('help')) {
    return {
      reply: 'I can connect you straight to a live ChessArena Moderator or Support Rep with our full chat history. Click the transfer button below!',
      suggestTransfer: true,
    };
  }

  return {
    reply: "I'm not 100% sure I solved that for you—would you like me to transfer this conversation to a live ChessArena Moderator / Support Rep so a human can help?",
    suggestTransfer: true,
  };
}

export default function SupportChatModal({ user, profile, onClose }) {
  const playerName = profile?.username || user?.email?.split('@')[0] || 'Player';
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: `Hi ${playerName}! 👋 I'm the ChessArena Support AI. Ask me anything about ratings, Fair-Play flags, bans/appeals, or settings—or transfer to a live Mod / Support Rep anytime.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [suggestTransfer, setSuggestTransfer] = useState(false);
  const [transferred, setTransferred] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [myTickets, setMyTickets] = useState([]);
  const endRef = useRef(null);

  const loadMyTickets = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('support_tickets')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5);
    setMyTickets(data || []);
  };

  useEffect(() => {
    loadMyTickets();
  }, [user]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, suggestTransfer, transferred]);

  const handleSend = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    const userMsg = { sender: 'user', text };
    const { reply, suggestTransfer: shouldSuggest } = generateSupportAiReply(text, profile);
    const aiMsg = { sender: 'ai', text: reply };

    setMessages((prev) => [...prev, userMsg, aiMsg]);
    setInput('');
    if (shouldSuggest) setSuggestTransfer(true);
  };

  const handleTransferToStaff = async () => {
    if (transferring || transferred) return;
    setTransferring(true);

    const transcriptText = messages
      .map((m) => `${m.sender === 'user' ? playerName : 'Support AI'}: ${m.text}`)
      .join('\n');

    const firstUserMsg = messages.find((m) => m.sender === 'user')?.text || 'Requested live support rep';

    await supabase.from('support_tickets').insert({
      user_id: user?.id || null,
      username: playerName,
      topic: firstUserMsg.slice(0, 80),
      transcript: transcriptText,
      status: 'open',
    });

    setMessages((prev) => [
      ...prev,
      {
        sender: 'system',
        text: '✅ Transferred! Your conversation has been sent to the ChessArena Mod & Support Rep queue. A staff member will review and reply shortly.',
      },
    ]);
    setTransferred(true);
    setSuggestTransfer(false);
    setTransferring(false);
    loadMyTickets();
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 65, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 500, maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #383632', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1f1e1b' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 20 }}>🤖</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15 }}>ChessArena Support AI</div>
              <div style={{ fontSize: 11, color: '#81b64c' }}>● Instant AI Help • Live Mod Escalation</div>
            </div>
          </div>
          <button onClick={onClose} style={{ background: '#302e2b', border: '1px solid #45423d', color: '#dcdad5', borderRadius: 6, padding: '4px 10px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 240, maxHeight: 360 }}>
          {messages.map((m, idx) => (
            <div
              key={idx}
              style={{
                alignSelf: m.sender === 'user' ? 'flex-end' : m.sender === 'system' ? 'center' : 'flex-start',
                maxWidth: m.sender === 'system' ? '95%' : '82%',
                background: m.sender === 'user' ? '#81b64c' : m.sender === 'system' ? '#1c3635' : '#302e2b',
                border: m.sender === 'system' ? '1px solid #1baca6' : 'none',
                color: '#fff',
                padding: '9px 12px',
                borderRadius: 10,
                fontSize: 13,
                lineHeight: 1.4,
                fontWeight: m.sender === 'user' ? 600 : 500,
              }}
            >
              {m.text}
            </div>
          ))}

          {!transferred && (
            <div style={{ marginTop: 4, background: '#1f1e1b', border: `1px solid ${suggestTransfer ? '#f7c631' : '#383632'}`, borderRadius: 8, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12, color: suggestTransfer ? '#f7c631' : '#bab8b2', fontWeight: 700 }}>
                {suggestTransfer ? '⚠️ Need a human moderator or support rep?' : 'Didn’t get the answer you needed?'}
              </div>
              <button
                type="button"
                onClick={handleTransferToStaff}
                disabled={transferring}
                style={{ background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
              >
                {transferring ? 'Transferring...' : '🙋 Transfer to Live Mod / Support Rep'}
              </button>
            </div>
          )}

          {myTickets.length > 0 && (
            <div style={{ marginTop: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#9b9892', marginBottom: 6 }}>YOUR ESCALATED SUPPORT TICKETS</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {myTickets.map((t) => (
                  <div key={t.id} style={{ background: '#1f1e1b', border: '1px solid #383632', borderRadius: 8, padding: '8px 10px', fontSize: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                      <span style={{ color: '#dcdad5' }}>{t.topic}</span>
                      <span style={{ color: t.status === 'answered' ? '#81b64c' : '#f7c631' }}>
                        {t.status === 'answered' ? '✓ Answered' : '⏳ Waiting for Mod'}
                      </span>
                    </div>
                    {t.staff_reply && (
                      <div style={{ marginTop: 4, color: '#81b64c', fontWeight: 700 }}>
                        🛡️ {t.handled_by || 'Staff'}: "{t.staff_reply}"
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={handleSend} style={{ padding: 12, borderTop: '1px solid #383632', background: '#1f1e1b', display: 'flex', gap: 8 }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask ChessArena Support AI..."
            style={{ flex: 1, padding: '10px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
          />
          <button type="submit" style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '0 16px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
