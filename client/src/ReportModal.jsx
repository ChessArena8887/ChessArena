import { useState } from 'react';
import { supabase } from './supabase';

const REPORT_CATEGORIES = [
  'Fair Play / Engine Use',
  'Harassment / Abusive Behavior',
  'Stalling / Intentional Disconnect',
  'Inappropriate Username / Avatar',
  'Other Rule Violation',
];

export default function ReportModal({ user, profile, initialTarget = '', onClose }) {
  const [targetUsername, setTargetUsername] = useState(initialTarget);
  const [category, setCategory] = useState(REPORT_CATEGORIES[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const reporterName = profile?.username || user?.email?.split('@')[0] || 'Player';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanTarget = targetUsername.trim();
    const cleanDetails = details.trim();
    if (!cleanTarget || !cleanDetails || !user) return;

    if (cleanTarget.toLowerCase() === reporterName.toLowerCase()) {
      setErrorMsg('You cannot report your own account.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    const { data: foundProfile } = await supabase
      .from('profiles')
      .select('id, username')
      .ilike('username', cleanTarget)
      .limit(1)
      .maybeSingle();

    await supabase.from('player_reports').insert({
      reporter_id: user.id,
      reporter_name: reporterName,
      reported_username: foundProfile?.username || cleanTarget,
      reported_user_id: foundProfile?.id || null,
      category,
      details: cleanDetails,
      status: 'pending',
    });

    setSubmitting(false);
    setSubmitted(true);
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 65, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 460, padding: 24, color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>🚨 Report a Player</h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#9b9892', fontSize: 20, cursor: 'pointer' }}>✕</button>
        </div>

        {submitted ? (
          <div style={{ background: '#302e2b', border: '1px solid #81b64c', borderRadius: 8, padding: 18, textAlign: 'center' }}>
            <div style={{ fontSize: 28, marginBottom: 6 }}>✅</div>
            <div style={{ fontWeight: 800, fontSize: 16, color: '#81b64c', marginBottom: 6 }}>Report Sent to Staff</div>
            <p style={{ margin: 0, fontSize: 13, color: '#dcdad5' }}>
              Thank you for keeping ChessArena fair. Our Moderators, Head of Staff, and Owner will review your report.
            </p>
            <button onClick={onClose} style={{ marginTop: 14, padding: '9px 18px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 7, fontWeight: 800, cursor: 'pointer' }}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {errorMsg && (
              <div style={{ background: 'rgba(202, 52, 49, 0.2)', border: '1px solid #ca3431', color: '#ff6b6b', padding: '8px 10px', borderRadius: 6, fontSize: 12, fontWeight: 700 }}>
                {errorMsg}
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#bab8b2', marginBottom: 5 }}>
                PLAYER USERNAME
              </label>
              <input
                required
                value={targetUsername}
                onChange={(e) => setTargetUsername(e.target.value)}
                placeholder="Enter exact username..."
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#bab8b2', marginBottom: 5 }}>
                REASON CATEGORY
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13 }}
              >
                {REPORT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#bab8b2', marginBottom: 5 }}>
                DETAILS / EVIDENCE
              </label>
              <textarea
                rows={4}
                required
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe what happened (e.g., suspicious moves, stalling, or rule violation)..."
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13, resize: 'vertical', fontFamily: 'inherit' }}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{ width: '100%', padding: '12px 16px', background: '#ca3431', color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 800, cursor: 'pointer' }}
            >
              {submitting ? 'Submitting Report...' : '🚨 Submit Report'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
