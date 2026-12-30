import { supabase } from './supabase';

// Severe terms & external links that get completely blocked
const BLOCKED_TERMS = [
  'kys',
  'kill yourself',
  'restrictedslur1',
  'restrictedslur2',
];

const LINK_PATTERN = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i;

// Profanity / trash-talk that gets masked with *** (and still counts as a filter offense)
const MASKED_WORDS = [
  'fuck', 'fucking', 'fucker', 'shit', 'shitty', 'bitch', 'asshole',
  'bastard', 'dick', 'pussy', 'cunt', 'whore', 'slut', 'stfu', 'bullshit',
];

const strikesByUser = new Map();
const recentLogsByUser = new Map();

function normalizeLeetspeak(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/(.)\1{2,}/g, '$1$1');
}

export async function checkAndFilterCommunityText({
  rawText,
  maxLen = 1000,
  user,
  username,
  sourceLabel = 'Community',
}) {
  const clean = String(rawText || '').trim().slice(0, maxLen);
  if (!clean) return { ok: false, reason: 'Text cannot be empty.' };

  const userId = user?.id || 'guest';
  const actorName = username || user?.email?.split('@')[0] || 'Player';
  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (!recentLogsByUser.has(userId)) recentLogsByUser.set(userId, []);
  const userLogs = recentLogsByUser.get(userId);

  let violationCategory = null;
  let blockReason = null;

  if (LINK_PATTERN.test(clean)) {
    violationCategory = `Unauthorized Link Spam (${sourceLabel})`;
    blockReason = `External links are blocked in ${sourceLabel}.`;
  } else {
    const normalized = normalizeLeetspeak(clean);
    for (const term of BLOCKED_TERMS) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`\\b${escaped}\\b`, 'i');
      if (pattern.test(clean) || pattern.test(normalized)) {
        violationCategory = `Restricted Language / Harassment (${sourceLabel})`;
        blockReason = `Message blocked by ChessArena Content Filter.`;
        break;
      }
    }
  }

  let censored = clean;
  let hadProfanity = false;
  if (!blockReason) {
    for (const word of MASKED_WORDS) {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      if (regex.test(censored)) {
        hadProfanity = true;
        censored = censored.replace(regex, (m) => '*'.repeat(m.length));
      }
    }
    if (hadProfanity) {
      violationCategory = `Repeated Profanity / Toxicity (${sourceLabel})`;
    }
  }

  if (violationCategory) {
    userLogs.push(`[${timeStr}] ${actorName} in ${sourceLabel} (FLAGGED): ${clean}`);
    const nextStrikes = (strikesByUser.get(userId) || 0) + 1;
    strikesByUser.set(userId, nextStrikes);

    if (nextStrikes >= 2 && user?.id) {
      await supabase.from('player_reports').insert({
        reporter_id: user.id,
        reporter_name: '🤖 Automated Chat Filter',
        reported_user_id: user.id,
        reported_username: actorName,
        category: `${violationCategory} (${nextStrikes} offenses)`,
        details: `Automated Content Filter Report (${nextStrikes} offenses detected in ${sourceLabel}).\n\n--- ${sourceLabel.toUpperCase()} LOGS ---\n${userLogs.slice(-25).join('\n')}`,
        status: 'pending',
      });
    }
  } else {
    userLogs.push(`[${timeStr}] ${actorName} in ${sourceLabel}: ${censored}`);
  }

  if (blockReason) {
    return { ok: false, reason: blockReason };
  }

  return { ok: true, text: censored };
}