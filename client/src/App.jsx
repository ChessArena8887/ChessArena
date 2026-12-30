import { useState, useEffect, useRef } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import { io } from 'socket.io-client';
import { supabase } from './supabase';
import AuthModal from './AuthModal';
import SettingsModal from './SettingsModal';
import PuzzlesModal from './PuzzlesModal';
import LearnModal from './LearnModal';
import FriendsModal from './FriendsModal';
import StatsModal from './StatsModal';
import CustomPositionModal from './CustomPositionModal';
import StaffModal from './StaffModal';
import AppealModal from './AppealModal';
import ReportModal from './ReportModal';
import PlayerProfileModal from './PlayerProfileModal';
import SupportChatModal from './SupportChatModal';
import LeaderboardModal from './LeaderboardModal';
import SpectateModal from './SpectateModal';
import ClubsModal from './ClubsModal';
import BlogModal from './BlogModal';
import ForumModal from './ForumModal';
import TournamentsModal from './TournamentsModal';
import FeedbackModal from './FeedbackModal';
import InboxModal from './InboxModal';
import {
  START_FEN, BOARD_THEMES, BOTS, PIECE_ICONS,
  getMaterialStats, getEvalScore, playSound, chooseBotMove,
  formatTime, calculateNewElo, analyzeGameMoves, evaluateSingleMove,
  evaluateFairPlayRisk
} from './chessEngine';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';
const socket = io(SERVER_URL);

const SHADOW_NAMES = [
  'ChessTactician99', 'KnightRider_US', 'EndgameWizard', 'RookLiftPro',
  'PawnStorm24', 'BishopPair88', 'KingSafetyFirst', 'BlitzHawk_07',
];

const LOBBY_FLOATING_PIECES = [
  { char: '♞', top: '8%',  left: '4%',  size: 54, dur: 9,    delay: 0,   rot: -14 },
  { char: '♕', top: '16%', left: '88%', size: 62, dur: 11,   delay: 1.2, rot: 12 },
  { char: '♜', top: '74%', left: '6%',  size: 50, dur: 10,   delay: 0.6, rot: 16 },
  { char: '♗', top: '80%', left: '90%', size: 56, dur: 12,   delay: 2.1, rot: -18 },
  { char: '♚', top: '44%', left: '2%',  size: 64, dur: 13,   delay: 1.5, rot: 10 },
  { char: '♙', top: '36%', left: '93%', size: 42, dur: 8.5,  delay: 0.4, rot: -12 },
  { char: '♛', top: '10%', left: '46%', size: 46, dur: 11.5, delay: 2.6, rot: 14 },
  { char: '♘', top: '85%', left: '48%', size: 52, dur: 9.5,  delay: 1.8, rot: -10 },
  { char: '♝', top: '60%', left: '84%', size: 48, dur: 10.5, delay: 0.9, rot: 15 },
  { char: '♖', top: '24%', left: '14%', size: 44, dur: 12.5, delay: 2.2, rot: -15 },
];

function getLocalDateKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeNextDailyStreak(prof) {
  const today = getLocalDateKey(0);
  const yesterday = getLocalDateKey(-1);
  const lastDate = prof?.last_active_date || '';
  const prevStreak = prof?.daily_streak || 0;
  const prevBest = prof?.best_streak || prevStreak || 1;

  if (lastDate === today) {
    const keep = Math.max(1, prevStreak);
    return { daily_streak: keep, best_streak: Math.max(prevBest, keep), last_active_date: today, changed: false };
  }
  const nextStreak = lastDate === yesterday ? prevStreak + 1 : 1;
  return {
    daily_streak: nextStreak,
    best_streak: Math.max(prevBest, nextStreak),
    last_active_date: today,
    changed: true,
  };
}

export default function App() {
  const [screen, setScreen] = useState('lobby');
  const [mode, setMode] = useState('online');
  const [shadowBotMatch, setShadowBotMatch] = useState(false);
  const [shadowAlias, setShadowAlias] = useState('Opponent');
  const [themeKey, setThemeKey] = useState('green');
  const [selectedBot, setSelectedBot] = useState(BOTS[2]);
  const [showFriendBox, setShowFriendBox] = useState(false);
  const [roomId, setRoomId] = useState('room1');
  const [timeControl, setTimeControl] = useState(180);
  const [color, setColor] = useState('w');
  const [turn, setTurn] = useState('w');
  const [fen, setFen] = useState(START_FEN);
  const [moves, setMoves] = useState([]);
  const [fenHistory, setFenHistory] = useState([START_FEN]);
  const [soundOn, setSoundOn] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [time, setTime] = useState({ w: 180, b: 180 });
  const [status, setStatus] = useState('');
  const [drawOfferState, setDrawOfferState] = useState(null);
  const [rematchState, setRematchState] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [opponentElo, setOpponentElo] = useState(800);
  const [opponentProfile, setOpponentProfile] = useState(null);

  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState({
    username: '', avatar_url: '♟', country: '🇺🇸',
    role: 'player', is_banned: false, ban_reason: '', unappealable_ban: false, ban_expires_at: null,
    fair_play_flagged: false, flag_reason: '',
    elo: 800, bullet_elo: 800, blitz_elo: 800, rapid_elo: 800,
    wins: 0, losses: 0, draws: 0,
    brilliant_count: 0, great_count: 0, best_count: 0, tricky_count: 0, miss_count: 0,
    daily_streak: 1, best_streak: 1, last_active_date: '',
  });
  const [eloChange, setEloChange] = useState(null);
  const [authModalTab, setAuthModalTab] = useState('signup');
  const [banLogoutPopup, setBanLogoutPopup] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showSupportChat, setShowSupportChat] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showSpectateModal, setShowSpectateModal] = useState(false);
  const [showClubs, setShowClubs] = useState(false);
  const [showBlog, setShowBlog] = useState(false);
  const [showForum, setShowForum] = useState(false);
  const [showTournaments, setShowTournaments] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showInbox, setShowInbox] = useState(false);
  const [unreadInboxCount, setUnreadInboxCount] = useState(0);
  const [unreadFeedbackCount, setUnreadFeedbackCount] = useState(0);
  const [feedbackToast, setFeedbackToast] = useState(null);
  const [tournaments, setTournaments] = useState([]);
  const [activeTournamentId, setActiveTournamentId] = useState(null);
  const [clubsInitialView, setClubsInitialView] = useState('browse');
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== 'undefined' ? window.innerWidth >= 920 : true);
  const [viewport, setViewport] = useState(() => ({ w: typeof window !== 'undefined' ? window.innerWidth : 1200, h: typeof window !== 'undefined' ? window.innerHeight : 800 }));
  const [liveGames, setLiveGames] = useState([]);
  const [spectatePlayers, setSpectatePlayers] = useState(null);
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [showPuzzles, setShowPuzzles] = useState(false);
  const [showLearn, setShowLearn] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showCustomPos, setShowCustomPos] = useState(false);
  const [showStaffPanel, setShowStaffPanel] = useState(false);
  const [showAppealModal, setShowAppealModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportInitialTarget, setReportInitialTarget] = useState('');
  const [viewedPlayer, setViewedPlayer] = useState(null);

  const [premove, setPremove] = useState(null);
  const [analyzeMode, setAnalyzeMode] = useState(false);
  const [analysisData, setAnalysisData] = useState(null);
  const [sandboxLine, setSandboxLine] = useState([]);
  const [viewIndex, setViewIndex] = useState(0);
  const [lastMove, setLastMove] = useState(null);
  const [selectedSquare, setSelectedSquare] = useState('');
  const [optionSquares, setOptionSquares] = useState({});
  const [pendingPromotion, setPendingPromotion] = useState(null);

  const botGameRef = useRef(new Chess());
  const onlineGameRef = useRef(new Chess());
  const premoveRef = useRef(null);
  const moveListEndRef = useRef(null);
  const chatEndRef = useRef(null);
  const ratingAppliedRef = useRef(false);
  const moveTimestampsRef = useRef([]);
  const lastTurnStartRef = useRef(Date.now());
  const shadowBotMatchRef = useRef(false);

  const userRef = useRef(null);
  const profileRef = useRef(profile);
  const colorRef = useRef(color);
  const modeRef = useRef(mode);
  const roomIdRef = useRef(roomId);
  const opponentEloRef = useRef(opponentElo);
  const opponentProfileRef = useRef(opponentProfile);
  const timeControlRef = useRef(timeControl);
  const movesRef = useRef(moves);
  const fenHistoryRef = useRef(fenHistory);
  const screenRef = useRef(screen);
  const statusRef = useRef(status);
  const selectedBotRef = useRef(selectedBot);

  useEffect(() => { userRef.current = user; }, [user]);
  useEffect(() => { profileRef.current = profile; }, [profile]);
  useEffect(() => { colorRef.current = color; }, [color]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { roomIdRef.current = roomId; }, [roomId]);
  useEffect(() => { opponentEloRef.current = opponentElo; }, [opponentElo]);
  useEffect(() => { opponentProfileRef.current = opponentProfile; }, [opponentProfile]);
  useEffect(() => { timeControlRef.current = timeControl; }, [timeControl]);
  useEffect(() => { movesRef.current = moves; }, [moves]);
  useEffect(() => { fenHistoryRef.current = fenHistory; }, [fenHistory]);
  useEffect(() => { screenRef.current = screen; }, [screen]);
  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { selectedBotRef.current = selectedBot; }, [selectedBot]);
  useEffect(() => { shadowBotMatchRef.current = shadowBotMatch; }, [shadowBotMatch]);

  const getTcEloField = (tc = timeControlRef.current) => {
    if (tc === 60) return 'bullet_elo';
    if (tc === 600) return 'rapid_elo';
    return 'blitz_elo';
  };

  const getActiveTcElo = (prof = profileRef.current, tc = timeControlRef.current) => {
    const field = getTcEloField(tc);
    return prof?.[field] ?? prof?.elo ?? 800;
  };

  const loadOrCreateProfile = async (authUser) => {
    if (!authUser) return;
    const defaultName = authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'Player';
    const { data } = await supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle();
    if (data) {
      if (data.is_banned && data.ban_expires_at && new Date(data.ban_expires_at).getTime() <= Date.now()) {
        data.is_banned = false;
        data.ban_reason = '';
        data.unappealable_ban = false;
        data.ban_expires_at = null;
        await supabase.from('profiles').update({
          is_banned: false,
          ban_reason: '',
          unappealable_ban: false,
          ban_expires_at: null,
        }).eq('id', authUser.id);
      }
      const streakInfo = computeNextDailyStreak(data);
      const merged = {
        avatar_url: '♟', country: '🇺🇸', username: defaultName,
        role: 'player', is_banned: false, ban_reason: '', unappealable_ban: false, ban_expires_at: null,
        fair_play_flagged: false, flag_reason: '',
        bullet_elo: data.elo ?? 800, blitz_elo: data.elo ?? 800, rapid_elo: data.elo ?? 800,
        brilliant_count: 0, great_count: 0, best_count: 0, tricky_count: 0, miss_count: 0,
        ...data,
        daily_streak: streakInfo.daily_streak,
        best_streak: streakInfo.best_streak,
        last_active_date: streakInfo.last_active_date,
      };
      setProfile(merged);
      profileRef.current = merged;
      if (streakInfo.changed) {
        await supabase.from('profiles').update({
          daily_streak: streakInfo.daily_streak,
          best_streak: streakInfo.best_streak,
          last_active_date: streakInfo.last_active_date,
        }).eq('id', authUser.id);
      }
    } else {
      const today = getLocalDateKey(0);
      const fresh = {
        id: authUser.id, username: defaultName, avatar_url: '♟', country: '🇺🇸',
        role: 'player', is_banned: false, ban_reason: '', unappealable_ban: false, ban_expires_at: null,
        fair_play_flagged: false, flag_reason: '',
        elo: 800, bullet_elo: 800, blitz_elo: 800, rapid_elo: 800,
        wins: 0, losses: 0, draws: 0,
        brilliant_count: 0, great_count: 0, best_count: 0, tricky_count: 0, miss_count: 0,
        daily_streak: 1, best_streak: 1, last_active_date: today,
      };
      await supabase.from('profiles').insert(fresh);
      await supabase.from('player_notifications').insert({
        recipient_id: authUser.id,
        sender_name: 'ChessArena Team',
        sender_role: 'system',
        title: '♞ Welcome to ChessArena, ' + defaultName + '!',
        body: 'Welcome to playchessarena.org! Jump into rated Bullet, Blitz, or Rapid matches, solve tactical Puzzles, join Clubs & Tournaments, or chat on the Chess Forum. Good luck and have fun!',
        is_read: false,
      });
      setUnreadInboxCount(1);
      setProfile(fresh);
      profileRef.current = fresh;
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const u = session?.user ?? null;
      setUser(u);
      userRef.current = u;
      if (u) loadOrCreateProfile(u);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      userRef.current = u;
      if (u) {
        setAuthModalTab(null);
        loadOrCreateProfile(u);
      }
    });
    return () => subscription.unsubscribe();
  }, []);
  const handleSaveProfileSettings = async ({ username, avatar_url, country }) => {
    if (!userRef.current) return;
    const updated = { ...profileRef.current, username, avatar_url, country };
    setProfile(updated);
    profileRef.current = updated;

    await supabase.from('profiles').upsert({
      id: userRef.current.id,
      username,
      avatar_url,
      country,
      role: updated.role || 'player',
      is_banned: Boolean(updated.is_banned),
      ban_reason: updated.ban_reason || '',
      unappealable_ban: Boolean(updated.unappealable_ban),
      fair_play_flagged: Boolean(updated.fair_play_flagged),
      flag_reason: updated.flag_reason || '',
      elo: updated.elo,
      bullet_elo: updated.bullet_elo ?? updated.elo,
      blitz_elo: updated.blitz_elo ?? updated.elo,
      rapid_elo: updated.rapid_elo ?? updated.elo,
      wins: updated.wins,
      losses: updated.losses,
      draws: updated.draws,
      brilliant_count: updated.brilliant_count || 0,
      great_count: updated.great_count || 0,
      best_count: updated.best_count || 0,
      tricky_count: updated.tricky_count || 0,
      miss_count: updated.miss_count || 0,
      daily_streak: updated.daily_streak || 1,
      best_streak: updated.best_streak || 1,
      last_active_date: updated.last_active_date || getLocalDateKey(0),
      updated_at: new Date().toISOString(),
    });
  };

  const recordCompletedGame = async (resultScore, oppElo = 800, gameMode = modeRef.current, overrideMoves = null, overrideFens = null) => {
    const activeUser = userRef.current;
    const activeProfile = profileRef.current;
    if (!activeUser || ratingAppliedRef.current) return;
    ratingAppliedRef.current = true;

    const isShadowMatch = shadowBotMatchRef.current;
    const myCol = colorRef.current;
    const tc = timeControlRef.current;
    const tcField = getTcEloField(tc);
    const currentTcElo = getActiveTcElo(activeProfile, tc);

    const gameMoves = overrideMoves || movesRef.current || [];
    const gameFens = overrideFens || fenHistoryRef.current || [];
    const computed = gameMoves.length > 0 ? analyzeGameMoves(gameFens, gameMoves) : null;
    const myCounts = computed?.counts?.[myCol] || { brilliant: 0, great: 0, best: 0, tricky: 0, miss: 0 };
    const myAcc = computed?.accuracy?.[myCol] ?? 100;
    const streakInfo = computeNextDailyStreak(activeProfile);

    let nextFlagged = Boolean(activeProfile.fair_play_flagged);
    let nextFlagReason = activeProfile.flag_reason || '';
    let newlyFlagged = false;

    if (gameMode === 'online' && !isShadowMatch && !nextFlagged) {
      const isStaffMember = ['owner', 'head_of_staff', 'mod'].includes(activeProfile.role);
      const check = evaluateFairPlayRisk({
        accuracy: myAcc,
        moveTimesMs: moveTimestampsRef.current,
        movesCount: gameMoves.length,
        playerElo: currentTcElo,
        isStaff: isStaffMember,
      });
      if (check.flagged) {
        nextFlagged = true;
        nextFlagReason = check.reason;
        newlyFlagged = true;
      }
    }

    let newTcElo = currentTcElo;
    let delta = 0;

    if (gameMode === 'online' && !isShadowMatch) {
      const calc = calculateNewElo(currentTcElo, oppElo, resultScore);
      newTcElo = calc.newElo;
      delta = calc.delta;
      setEloChange(delta);
    } else if (isShadowMatch) {
      setEloChange(0);
    }

    const updated = {
      ...activeProfile,
      fair_play_flagged: nextFlagged,
      flag_reason: nextFlagReason,
      elo: (gameMode === 'online' && !isShadowMatch) ? newTcElo : activeProfile.elo,
      [tcField]: newTcElo,
      wins: activeProfile.wins + (gameMode === 'online' && !isShadowMatch && resultScore === 1 ? 1 : 0),
      losses: activeProfile.losses + (gameMode === 'online' && !isShadowMatch && resultScore === 0 ? 1 : 0),
      draws: activeProfile.draws + (gameMode === 'online' && !isShadowMatch && resultScore === 0.5 ? 1 : 0),
      brilliant_count: (activeProfile.brilliant_count || 0) + (myCounts.brilliant || 0),
      great_count: (activeProfile.great_count || 0) + (myCounts.great || 0),
      best_count: (activeProfile.best_count || 0) + (myCounts.best || 0),
      tricky_count: (activeProfile.tricky_count || 0) + (myCounts.tricky || 0),
      miss_count: (activeProfile.miss_count || 0) + (myCounts.miss || 0),
      daily_streak: streakInfo.daily_streak,
      best_streak: streakInfo.best_streak,
      last_active_date: streakInfo.last_active_date,
    };

    setProfile(updated);
    profileRef.current = updated;

    await supabase.from('profiles').upsert({
      id: activeUser.id,
      username: updated.username || activeUser.user_metadata?.full_name || activeUser.email?.split('@')[0] || 'Player',
      avatar_url: updated.avatar_url || '♟',
      country: updated.country || '🇺🇸',
      role: updated.role || 'player',
      is_banned: Boolean(updated.is_banned),
      ban_reason: updated.ban_reason || '',
      unappealable_ban: Boolean(updated.unappealable_ban),
      fair_play_flagged: nextFlagged,
      flag_reason: nextFlagReason,
      ...(newlyFlagged ? { flagged_at: new Date().toISOString() } : {}),
      elo: updated.elo,
      bullet_elo: updated.bullet_elo ?? 800,
      blitz_elo: updated.blitz_elo ?? 800,
      rapid_elo: updated.rapid_elo ?? 800,
      wins: updated.wins,
      losses: updated.losses,
      draws: updated.draws,
      brilliant_count: updated.brilliant_count,
      great_count: updated.great_count,
      best_count: updated.best_count,
      tricky_count: updated.tricky_count,
      miss_count: updated.miss_count,
      daily_streak: updated.daily_streak,
      best_streak: updated.best_streak,
      last_active_date: updated.last_active_date,
      updated_at: new Date().toISOString(),
    });

    if (newlyFlagged) {
      await supabase.from('mod_logs').insert({
        actor_id: activeUser.id,
        actor_name: '🤖 Anti-Cheat Engine',
        target_id: activeUser.id,
        target_name: updated.username || 'Player',
        action: 'Auto-Flagged to Bot Shadow Pool',
        reason: nextFlagReason,
      });
    }

    if (gameMoves.length > 0 && gameMode !== 'self' && !isShadowMatch) {
      const resultStr = resultScore === 1 ? 'win' : resultScore === 0 ? 'loss' : 'draw';
      const oppName = gameMode === 'bot' ? selectedBotRef.current.name : (opponentProfileRef.current?.username || 'Online Opponent');
      const oppRating = gameMode === 'bot' ? selectedBotRef.current.elo : oppElo;

      await supabase.from('match_history').insert({
        user_id: activeUser.id,
        mode: gameMode,
        time_control: tc,
        player_color: myCol,
        opponent_name: oppName,
        opponent_elo: oppRating,
        result: resultStr,
        elo_delta: delta,
        accuracy: myAcc,
        brilliants: myCounts.brilliant || 0,
        moves: gameMoves,
        fen_history: gameFens,
      });
    }
  };

    useEffect(() => {
    const handleOrientationResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewport({ w, h });
      if (w < 920) setSidebarOpen(false);
    };
    window.addEventListener('resize', handleOrientationResize);
    window.addEventListener('orientationchange', handleOrientationResize);
    return () => {
      window.removeEventListener('resize', handleOrientationResize);
      window.removeEventListener('orientationchange', handleOrientationResize);
    };
  }, []);

  const isLandscapePhone = viewport.w > viewport.h && viewport.h < 540;
  const dynamicBoardMax = isLandscapePhone ? Math.max(240, viewport.h - 145) : 460;

    useEffect(() => {
    if (profile?.role !== 'owner') {
      setUnreadFeedbackCount(0);
      return;
    }

    supabase
      .from('player_feedback')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false)
      .then(({ count }) => setUnreadFeedbackCount(count || 0));

    const channel = supabase
      .channel('owner-feedback-inbox')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'player_feedback' },
        (payload) => {
          setUnreadFeedbackCount((c) => c + 1);
          setFeedbackToast(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.role]);

    useEffect(() => {
    if (!user?.id) {
      setUnreadInboxCount(0);
      return;
    }

    supabase
      .from('player_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', user.id)
      .eq('is_read', false)
      .then(({ count }) => setUnreadInboxCount(count || 0));

    const inboxChannel = supabase
      .channel('player-inbox-' + user.id)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'player_notifications', filter: 'recipient_id=eq.' + user.id },
        () => {
          setUnreadInboxCount((c) => c + 1);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(inboxChannel);
    };
  }, [user?.id]);

    useEffect(() => {
    if (!user?.id) return;

    const banChannel = supabase
      .channel('realtime-ban-watch-' + user.id)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: 'id=eq.' + user.id },
        async (payload) => {
          const updated = payload.new;
          if (updated && updated.is_banned && !profileRef.current?.is_banned) {
            if (screenRef.current === 'game' && !statusRef.current) {
              if (modeRef.current === 'online') {
                socket.emit('resignGame', { roomId: roomIdRef.current });
                await recordCompletedGame(0, opponentEloRef.current, 'online');
              } else if (modeRef.current === 'bot') {
                await recordCompletedGame(0, selectedBotRef.current.elo, 'bot');
              }
            } else if (screenRef.current === 'searching') {
              socket.emit('cancelRandom');
            }

            const reasonMsg = updated.ban_reason || 'Violation of ChessArena rules';
            await supabase.auth.signOut();
            setUser(null);
            userRef.current = null;
            setScreen('lobby');
            setAuthModalTab('login');
            setBanLogoutPopup(reasonMsg);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(banChannel);
    };
  }, [user?.id]);

  useEffect(() => { premoveRef.current = premove; }, [premove]);
  const triggerSound = (type) => { if (soundOn) playSound(type); };
  const clearSelection = () => { setSelectedSquare(''); setOptionSquares({}); };

  useEffect(() => {
    const el = moveListEndRef.current?.parentElement;
    if (el) el.scrollTop = el.scrollHeight;
  }, [moves]);

  useEffect(() => {
    if (!analyzeMode) return;
    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft') {
        if (sandboxLine.length > 0) setSandboxLine((prev) => prev.slice(0, -1));
        else setViewIndex((i) => Math.max(0, i - 1));
        clearSelection();
      }
      if (e.key === 'ArrowRight') {
        setSandboxLine([]);
        setViewIndex((i) => Math.min(fenHistory.length - 1, i + 1));
        clearSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [analyzeMode, fenHistory.length, sandboxLine.length]);

  useEffect(() => {
    socket.on('searching', () => setScreen('searching'));
    socket.on('liveGamesList', (list) => setLiveGames(list || []));
    socket.on('tournamentsList', (list) => setTournaments(list || []));
    socket.on('spectatorCount', (cnt) => setSpectatorCount(cnt || 0));
    socket.on('spectateError', (msg) => alert(msg));
    socket.on('spectateStarted', ({ roomId: rId, fen: curFen, history, time: curTime, white, black, spectators }) => {
      const g = new Chess();
      const fens = [START_FEN];
      for (const san of (history || [])) {
        g.move(san);
        fens.push(g.fen());
      }
      onlineGameRef.current = g;
      ratingAppliedRef.current = true;
      setShadowBotMatch(false);
      setEloChange(null);
      setChatMessages([]);
      clearSelection();
      setPremove(null);
      setAnalyzeMode(false);
      setAnalysisData(null);
      setSandboxLine([]);
      setViewIndex(0);
      setFenHistory(fens);
      fenHistoryRef.current = fens;
      setPendingPromotion(null);
      setLastMove(null);

      setMode('spectate');
      modeRef.current = 'spectate';
      setRoomId(rId);
      roomIdRef.current = rId;
      setColor('w');
      colorRef.current = 'w';
      setSpectatePlayers({ w: white, b: black });
      setSpectatorCount(spectators || 1);
      setOpponentProfile(black);
      setOpponentElo(black?.elo || 800);
      setTurn(curFen.split(' ')[1] || 'w');
      setFen(curFen);
      setMoves(history || []);
      movesRef.current = history || [];
      setTime(curTime);
      setStatus('');
      setShowSpectateModal(false);
      setScreen('game');
    });

    socket.on('matchStarted', ({ roomId: rId, tournamentId: tId, color: assignedColor, fen: startFen, time: initTime, opponentElo: oppRating, opponentProfile: oppProf }) => {
      setShowTournaments(false);
      setActiveTournamentId(tId || null);
      onlineGameRef.current = new Chess();
      ratingAppliedRef.current = false;
      moveTimestampsRef.current = [];
      lastTurnStartRef.current = Date.now();
      setShadowBotMatch(false);
      shadowBotMatchRef.current = false;
      setEloChange(null);
      setChatMessages([]);
      setChatInput('');
      clearSelection();
      setPremove(null);
      setAnalyzeMode(false);
      setAnalysisData(null);
      setSandboxLine([]);
      setViewIndex(0);
      setFenHistory([startFen]);
      fenHistoryRef.current = [startFen];
      setPendingPromotion(null);
      setLastMove(null);

      setMode('online');
      modeRef.current = 'online';
      setRoomId(rId);
      roomIdRef.current = rId;
      setColor(assignedColor);
      colorRef.current = assignedColor;
      setOpponentElo(oppRating || 800);
      opponentEloRef.current = oppRating || 800;
      setOpponentProfile(oppProf || null);
      opponentProfileRef.current = oppProf || null;

      setTurn('w');
      setFen(startFen);
      setMoves([]);
      movesRef.current = [];
      setTime(initTime);
      setStatus('');
      setDrawOfferState(null);
      setRematchState(null);
      setScreen('game');
      triggerSound('move');
    });

    socket.on('boardState', (newFen) => {
      clearSelection();
      setPendingPromotion(null);
      const prevGame = onlineGameRef.current;
      if (prevGame.fen() !== newFen) {
        const legalMoves = prevGame.moves({ verbose: true });
        let matched = null;
        for (const m of legalMoves) {
          prevGame.move(m);
          if (prevGame.fen().split(' ')[0] === newFen.split(' ')[0]) { matched = m; break; }
          prevGame.undo();
        }
        if (matched) {
          const hist = prevGame.history();
          setLastMove({ from: matched.from, to: matched.to });
          setMoves(hist);
          movesRef.current = hist;
          setFenHistory((p) => { const next = [...p, newFen]; fenHistoryRef.current = next; return next; });
          triggerSound(prevGame.inCheck() ? 'check' : matched.captured ? 'capture' : 'move');
        } else {
          onlineGameRef.current = new Chess(newFen);
          setFenHistory((p) => { const next = [...p, newFen]; fenHistoryRef.current = next; return next; });
          triggerSound('move');
        }
      }
      const nextTurn = newFen.split(' ')[1] || 'w';
      if (nextTurn === colorRef.current) {
        lastTurnStartRef.current = Date.now();
      }
      setFen(newFen);
      setTurn(nextTurn);

      if (nextTurn === colorRef.current && premoveRef.current) {
        const queued = premoveRef.current;
        setPremove(null);
        const verifyGame = new Chess(newFen);
        try {
          if (verifyGame.move({ from: queued.from, to: queued.to, promotion: 'q' })) {
            setTimeout(() => socket.emit('makeMove', { roomId: roomIdRef.current, move: { from: queued.from, to: queued.to, promotion: 'q' } }), 60);
          }
        } catch (e) {}
      }
    });

    socket.on('clockUpdate', (newTime) => setTime(newTime));
    socket.on('drawOffered', () => setDrawOfferState('received'));
    socket.on('drawCleared', () => setDrawOfferState((prev) => (prev === 'declined' ? 'declined' : null)));
    socket.on('drawDeclined', () => { setDrawOfferState('declined'); setTimeout(() => setDrawOfferState((prev) => (prev === 'declined' ? null : prev)), 3000); });
    socket.on('rematchRequested', () => setRematchState('received'));
    socket.on('rematchUnavailable', () => setRematchState('unavailable'));

    socket.on('chatMessage', (msg) => {
      setChatMessages((prev) => [...prev.slice(-49), msg]);
      setTimeout(() => {
        const box = chatEndRef.current?.parentElement;
        if (box) box.scrollTop = box.scrollHeight;
      }, 30);
    });

    socket.on('autoChatReport', async ({ reportedUserId, reportedUsername, category, strikeCount, chatLogs }) => {
      const { error } = await supabase.from('player_reports').insert({
        reporter_id: reportedUserId || userRef.current?.id || null,
        reporter_name: '🤖 Automated Chat Filter',
        reported_user_id: reportedUserId || userRef.current?.id || null,
        reported_username: reportedUsername || 'Player',
        category: ` ( offenses)`,
        details: `Automated Chat Filter Report ( offenses detected on this account).

--- MATCH CHAT LOGS ---
`,
        status: 'pending',
      });
      if (error) console.error('AutoChatReport insert error:', error);
    });

    socket.on('matchResult', ({ winner, elos }) => {
      const myCol = colorRef.current;
      const oppElo = elos ? (myCol === 'w' ? elos.b : elos.w) : opponentEloRef.current;
      if (winner === 'draw') {
        recordCompletedGame(0.5, oppElo || 800, 'online');
      } else {
        recordCompletedGame(winner === myCol ? 1 : 0, oppElo || 800, 'online');
      }
    });

    socket.on('gameAborted', (msg) => {
      clearSelection();
      setPremove(null);
      setPendingPromotion(null);
      setEloChange(null);
      setStatus(msg || 'Game aborted (no rating change).');
      triggerSound('gameOver');
    });

    socket.on('gameOver', (msg) => {
      clearSelection();
      setPremove(null);
      setPendingPromotion(null);
      setStatus(msg);
      triggerSound('gameOver');
    });

    socket.on('roomFull', () => { setScreen('lobby'); alert('Room is full!'); });

    return () => {
      socket.off('searching'); socket.off('liveGamesList'); socket.off('tournamentsList'); socket.off('spectatorCount'); socket.off('spectateError'); socket.off('spectateStarted'); socket.off('matchStarted'); socket.off('boardState');
      socket.off('clockUpdate'); socket.off('drawOffered'); socket.off('drawCleared'); socket.off('drawDeclined'); socket.off('rematchRequested'); socket.off('rematchUnavailable'); socket.off('chatMessage'); socket.off('matchResult');
      socket.off('gameAborted'); socket.off('gameOver'); socket.off('roomFull');
    };
  }, [soundOn]);

  useEffect(() => {
    const isActiveOnlineMatch = screen === 'game' && mode === 'online' && !status && !analyzeMode && moves.length > 0;
    if (!isActiveOnlineMatch) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = 'Leaving now will count as an automatic resignation!';
      return e.returnValue;
    };

    const handlePageHide = () => {
      socket.emit('resignGame', { roomId: roomIdRef.current });
      recordCompletedGame(0, opponentEloRef.current, 'online');
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [screen, mode, status, analyzeMode, moves.length]);
  useEffect(() => {
    if (screen !== 'game' || (mode !== 'bot' && mode !== 'self') || status) return;
    const timer = setInterval(() => {
      const game = botGameRef.current;
      if (game.history().length === 0) return;
      const activeTurn = game.turn();
      setTime((prev) => {
        const nextVal = Math.max(0, prev[activeTurn] - 1);
        if (nextVal === 0) {
          setPremove(null);
          if (mode === 'self') {
            setStatus(`Time out! ${activeTurn === 'w' ? 'Black' : 'White'} wins!`);
          } else {
            const humanWon = activeTurn !== colorRef.current;
            const oppText = shadowBotMatchRef.current ? shadowAlias : selectedBot.name;
            setStatus(`Time out! ${humanWon ? 'You win!' : `${oppText} wins!`}`);
            recordCompletedGame(humanWon ? 1 : 0, selectedBot.elo, 'bot');
          }
          triggerSound('gameOver');
        }
        return { ...prev, [activeTurn]: nextVal };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [screen, mode, status, soundOn, selectedBot, shadowAlias]);

  const requireAuth = () => {
    if (!user) {
      setAuthModalTab('signup');
      return false;
    }
    if (profileRef.current?.is_banned) {
      setShowAppealModal(true);
      return false;
    }
    return true;
  };

  const triggerBotReplyIfNeeded = (game, botObj, humanCol) => {
    if (game.isGameOver() || game.turn() === humanCol) return;
    const delayMs = shadowBotMatchRef.current ? (650 + Math.floor(Math.random() * 900)) : 340;
    setTimeout(() => {
      if (game.isGameOver() || game.turn() === humanCol) return;
      const reply = chooseBotMove(game, botObj);
      if (reply) {
        const exec = game.move(reply);
        const botFen = game.fen();
        const botHist = game.history();
        const botFens = [...fenHistoryRef.current, botFen];
        setLastMove({ from: exec.from, to: exec.to });
        setFen(botFen);
        setTurn(game.turn());
        setMoves(botHist);
        movesRef.current = botHist;
        setFenHistory(botFens);
        fenHistoryRef.current = botFens;
        triggerSound(game.isGameOver() ? 'gameOver' : game.inCheck() ? 'check' : exec.captured ? 'capture' : 'move');
        if (game.isGameOver()) {
          setPremove(null);
          const lost = game.isCheckmate();
          const oppText = shadowBotMatchRef.current ? shadowAlias : botObj.name;
          setStatus(lost ? `Checkmate! ${oppText} wins!` : 'Draw!');
          recordCompletedGame(lost ? 0 : 0.5, botObj.elo, 'bot', botHist, botFens);
          return;
        }
        if (premoveRef.current) {
          const q = premoveRef.current;
          setPremove(null);
          setTimeout(() => executeMove(q.from, q.to, 'q'), 80);
        }
      }
    }, delayMs);
  };

  const startBotGame = (bot = selectedBot, isShadow = false) => {
    if (!requireAuth()) return;
    const fresh = new Chess();
    botGameRef.current = fresh;
    ratingAppliedRef.current = false;
    moveTimestampsRef.current = [];
    lastTurnStartRef.current = Date.now();
    setShadowBotMatch(isShadow);
    shadowBotMatchRef.current = isShadow;
    setEloChange(null);
    clearSelection();
    setPremove(null);
    setAnalyzeMode(false);
    setAnalysisData(null);
    setSandboxLine([]);
    setViewIndex(0);
    setFenHistory([fresh.fen()]);
    fenHistoryRef.current = [fresh.fen()];
    setPendingPromotion(null);
    setLastMove(null);
    setSelectedBot(bot);
    selectedBotRef.current = bot;
    setMode('bot');
    modeRef.current = 'bot';
    setColor('w');
    colorRef.current = 'w';
    setTurn('w');
    setFen(fresh.fen());
    setMoves([]);
    movesRef.current = [];
    setTime({ w: timeControl, b: timeControl });
    setStatus('');
    setScreen('game');
    triggerSound('move');
  };

  const startShadowBotOnlineMatch = () => {
    const myRating = getActiveTcElo(profileRef.current, timeControl);
    const closestBot = BOTS.reduce((best, b) =>
      Math.abs(b.elo - myRating) < Math.abs(best.elo - myRating) ? b : best
    , BOTS[2]);
    const alias = SHADOW_NAMES[Math.floor(Math.random() * SHADOW_NAMES.length)];
    setShadowAlias(alias);
    setOpponentElo(closestBot.elo);
    opponentEloRef.current = closestBot.elo;
    setOpponentProfile(null);
    opponentProfileRef.current = null;
    setScreen('searching');

    setTimeout(() => {
      startBotGame(closestBot, true);
    }, 1100);
  };

  const startCustomPositionGame = ({ fen: customFen, opponentType, bot, playerColor }) => {
    if (!requireAuth()) return;
    const customGame = new Chess(customFen);
    botGameRef.current = customGame;
    ratingAppliedRef.current = false;
    setShadowBotMatch(false);
    shadowBotMatchRef.current = false;
    setOpponentProfile(null);
    opponentProfileRef.current = null;
    setEloChange(null);
    clearSelection();
    setPremove(null);
    setAnalyzeMode(false);
    setAnalysisData(null);
    setSandboxLine([]);
    setViewIndex(0);
    setFenHistory([customGame.fen()]);
    fenHistoryRef.current = [customGame.fen()];
    setPendingPromotion(null);
    setLastMove(null);
    setShowCustomPos(false);

    const nextMode = opponentType === 'self' ? 'self' : 'bot';
    const chosenColor = opponentType === 'self' ? customGame.turn() : playerColor;

    setSelectedBot(bot);
    selectedBotRef.current = bot;
    setMode(nextMode);
    modeRef.current = nextMode;
    setColor(chosenColor);
    colorRef.current = chosenColor;
    setTurn(customGame.turn());
    setFen(customGame.fen());
    setMoves([]);
    movesRef.current = [];
    setTime({ w: timeControl, b: timeControl });
    setStatus('');
    setScreen('game');
    triggerSound('move');

    if (nextMode === 'bot' && customGame.turn() !== chosenColor) {
      triggerBotReplyIfNeeded(customGame, bot, chosenColor);
    }
  };

  const buildMatchPayload = (extra = {}) => {
    const u = userRef.current;
    const p = profileRef.current;
    const fallbackName = u?.user_metadata?.full_name || u?.email?.split('@')[0] || 'Player';
    return {
      ...extra,
      timeControl,
      userId: u?.id || null,
      username: p?.username || fallbackName,
      avatar_url: p?.avatar_url || '♟',
      country: p?.country || '🇺🇸',
      role: p?.role || 'player',
      elo: getActiveTcElo(p, timeControl),
    };
  };

  const playRandom = () => {
    if (!requireAuth()) return;
    if (profileRef.current?.fair_play_flagged) {
      startShadowBotOnlineMatch();
      return;
    }
    socket.emit('findRandom', buildMatchPayload());
  };
  const cancelRandom = () => { socket.emit('cancelRandom'); setScreen('lobby'); };
  const joinPrivateRoom = () => {
    if (!requireAuth()) return;
    if (profileRef.current?.fair_play_flagged) {
      startShadowBotOnlineMatch();
      return;
    }
    if (roomId.trim()) socket.emit('joinRoom', buildMatchPayload({ roomId }));
  };

  const handleOpenSavedReview = (savedGame) => {
    const savedMoves = savedGame.moves || [];
    const savedFens = savedGame.fen_history || [START_FEN];
    const computed = analyzeGameMoves(savedFens, savedMoves);

    setShowStats(false);
    setShadowBotMatch(false);
    setMode(savedGame.mode || 'online');
    setColor(savedGame.player_color || 'w');
    setOpponentElo(savedGame.opponent_elo || 800);
    setMoves(savedMoves);
    setFenHistory(savedFens);
    setFen(savedFens[savedFens.length - 1] || START_FEN);
    setStatus(`Saved Match (${savedGame.result?.toUpperCase()})`);
    setAnalysisData(computed);
    setSandboxLine([]);
    setAnalyzeMode(true);
    setViewIndex(savedFens.length - 1);
    clearSelection();
    setPremove(null);
    setScreen('game');
  };

  const activeSandboxStep = sandboxLine.length > 0 ? sandboxLine[sandboxLine.length - 1] : null;
  const displayedFen = analyzeMode
    ? (activeSandboxStep ? activeSandboxStep.afterFen : (fenHistory[viewIndex] || fen))
    : fen;

  const isPromotionMove = (fromSq, toSq) => {
    if (!fromSq || !toSq) return false;
    const from = fromSq.toLowerCase();
    const to = toSq.toLowerCase();
    const g = analyzeMode ? new Chess(displayedFen) : ((mode === 'bot' || mode === 'self') ? botGameRef.current : new Chess(fen));
    const piece = g.get(from);
    if (!piece || piece.type !== 'p') return false;
    if ((piece.color === 'w' && to[1] !== '8') || (piece.color === 'b' && to[1] !== '1')) return false;
    return g.moves({ square: from, verbose: true }).some((m) => m.to === to);
  };

  const queuePremove = (from, to) => {
    if (from === to || mode === 'self') return false;
    const g = mode === 'bot' ? botGameRef.current : new Chess(fen);
    const piece = g.get(from);
    if (!piece || piece.color !== color) return false;
    clearSelection();
    setPremove({ from, to });
    return true;
  };

  const executeSandboxMove = (from, to, promo = 'q') => {
    const priorSans = [...moves.slice(0, viewIndex), ...sandboxLine.map((s) => s.san)];
    const actualGameSan = sandboxLine.length === 0 ? moves[viewIndex] : null;
    const evaluated = evaluateSingleMove(displayedFen, { from, to, promotion: promo }, priorSans, actualGameSan);
    if (!evaluated) return false;

    const gAfter = new Chess(evaluated.afterFen);
    triggerSound(gAfter.inCheck() ? 'check' : 'move');
    setSandboxLine((prev) => [...prev, evaluated]);
    return true;
  };

  const executeMove = (from, to, promotionPiece = null) => {
    if (!user) return false;
    clearSelection();

    if (analyzeMode) {
      if (!promotionPiece && isPromotionMove(from, to)) {
        setPendingPromotion({ from, to });
        return false;
      }
      return executeSandboxMove(from, to, promotionPiece || 'q');
    }

    if (status) return false;
    if (mode !== 'self' && turn !== color) return queuePremove(from, to);
    if (!promotionPiece && isPromotionMove(from, to)) {
      setPendingPromotion({ from, to });
      return false;
    }
    const promo = promotionPiece || 'q';

    if (mode === 'online') {
      const temp = new Chess(fen);
      try { if (!temp.move({ from, to, promotion: promo })) return false; } catch (e) { return false; }
      const elapsed = Date.now() - lastTurnStartRef.current;
      if (elapsed > 0 && elapsed < 120000) {
        moveTimestampsRef.current.push(elapsed);
      }
      socket.emit('makeMove', { roomId, move: { from, to, promotion: promo } });
      return true;
    }

    const game = botGameRef.current;
    if (mode === 'bot' && game.turn() !== color) return false;

    try {
      const moverSide = game.turn();
      const move = game.move({ from, to, promotion: promo });
      if (!move) return false;
      const afterFen = game.fen();
      const afterHist = game.history();
      const nextFens = [...fenHistoryRef.current, afterFen];
      setLastMove({ from: move.from, to: move.to });
      setFen(afterFen);
      setTurn(game.turn());
      setMoves(afterHist);
      movesRef.current = afterHist;
      setFenHistory(nextFens);
      fenHistoryRef.current = nextFens;
      triggerSound(game.isGameOver() ? 'gameOver' : game.inCheck() ? 'check' : move.captured ? 'capture' : 'move');

      if (game.isGameOver()) {
        setPremove(null);
        const won = game.isCheckmate();
        if (mode === 'self') {
          setStatus(won ? `Checkmate! ${moverSide === 'w' ? 'White' : 'Black'} wins!` : 'Draw!');
        } else {
          const oppText = shadowBotMatchRef.current ? shadowAlias : selectedBot.name;
          setStatus(won ? `Checkmate! You beat ${oppText}!` : 'Draw!');
          recordCompletedGame(won ? 1 : 0.5, selectedBot.elo, 'bot', afterHist, nextFens);
        }
        return true;
      }

      if (mode === 'bot') {
        triggerBotReplyIfNeeded(game, selectedBot, color);
      }
      return true;
    } catch (e) { return false; }
  };
  const getMoveOptions = (square) => {
    const g = analyzeMode ? new Chess(displayedFen) : ((mode === 'bot' || mode === 'self') ? botGameRef.current : new Chess(fen));
    const piece = g.get(square);
    if (!piece) { clearSelection(); return false; }

    if (!analyzeMode && mode !== 'self') {
      if (piece.color !== color) { clearSelection(); return false; }
      if (turn !== color) {
        setSelectedSquare(square);
        setOptionSquares({ [square]: { backgroundColor: 'rgba(235, 77, 75, 0.5)' } });
        return true;
      }
    } else if (piece.color !== g.turn()) {
      clearSelection();
      return false;
    }

    const legal = g.moves({ square, verbose: true });
    if (legal.length === 0) { clearSelection(); return false; }
    const highlights = { [square]: { backgroundColor: 'rgba(255, 255, 51, 0.5)' } };
    for (const m of legal) {
      highlights[m.to] = {
        background: g.get(m.to)
          ? 'radial-gradient(circle, rgba(0,0,0,0) 62%, rgba(0,0,0,0.28) 66%)'
          : 'radial-gradient(circle, rgba(0,0,0,0.26) 24%, transparent 26%)',
        borderRadius: '50%',
      };
    }
    setSelectedSquare(square);
    setOptionSquares(highlights);
    return true;
  };

  const handleSquareClick = ({ square }) => {
    if (!user || pendingPromotion) return;
    if (!analyzeMode && status) return;

    if (!analyzeMode && premove && (premove.from === square || premove.to === square)) {
      setPremove(null);
      clearSelection();
      return;
    }
    if (selectedSquare === square) { clearSelection(); return; }
    if (selectedSquare) {
      if ((analyzeMode || mode === 'self' || turn === color) && isPromotionMove(selectedSquare, square)) {
        clearSelection();
        setPendingPromotion({ from: selectedSquare, to: square });
        return;
      }
      if (executeMove(selectedSquare, square)) return;
    }

    const g = analyzeMode ? new Chess(displayedFen) : ((mode === 'bot' || mode === 'self') ? botGameRef.current : new Chess(fen));
    const piece = g.get(square);
    const allowedColor = (analyzeMode || mode === 'self') ? g.turn() : color;
    if (piece && piece.color === allowedColor) getMoveOptions(square);
    else { setPremove(null); clearSelection(); }
  };

  const handlePieceDrop = ({ sourceSquare, targetSquare }) => {
    if (!user || pendingPromotion) return false;
    if (analyzeMode || mode === 'self') {
      if (isPromotionMove(sourceSquare, targetSquare)) {
        clearSelection();
        setPendingPromotion({ from: sourceSquare, to: targetSquare });
        return true;
      }
      return executeMove(sourceSquare, targetSquare);
    }
    if (turn !== color) return queuePremove(sourceSquare, targetSquare);
    if (isPromotionMove(sourceSquare, targetSquare)) {
      clearSelection();
      setPendingPromotion({ from: sourceSquare, to: targetSquare });
      return true;
    }
    return executeMove(sourceSquare, targetSquare);
  };

  const sendChatMessage = (textToSend) => {
    const clean = (textToSend ?? chatInput).trim();
    if (!clean || mode !== 'online' || shadowBotMatch) return;
    socket.emit('chatMessage', { roomId, text: clean, sender: displayName, userId: user?.id || null });
    if (textToSend === undefined) setChatInput('');
  };

  const handleOfferDraw = () => {
    if (mode !== 'online' || status || moves.length === 0 || drawOfferState === 'sent') return;
    socket.emit('offerDraw', { roomId });
    setDrawOfferState('sent');
  };

  const handleRespondDraw = (accept) => {
    if (mode !== 'online' || status) return;
    socket.emit('respondDraw', { roomId, accept });
    setDrawOfferState(null);
  };

  const handleRequestRematch = () => {
    if (mode === 'bot' && !shadowBotMatch) { startBotGame(selectedBot, false); return; }
    if (mode === 'online' && !shadowBotMatch) { socket.emit('requestRematch', { roomId }); setRematchState('sent'); }
  };

  const handleAcceptRematch = () => {
    if (mode === 'online' && !shadowBotMatch) { socket.emit('acceptRematch', { roomId }); }
  };

  const handleResign = () => {
    if (mode === 'spectate') { socket.emit('leaveSpectate', { roomId }); setSpectatePlayers(null); setScreen('lobby'); return; }
    if (mode === 'online' && !status) {
      if (moves.length === 0) {
        socket.emit('abortGame', { roomId });
        setScreen('lobby');
        return;
      }
      socket.emit('resignGame', { roomId });
      recordCompletedGame(0, opponentEloRef.current, 'online');
      setStatus('You resigned. Opponent wins!');
      triggerSound('gameOver');
      return;
    }
    if (mode === 'bot' && !status && moves.length > 0) {
      recordCompletedGame(0, selectedBot.elo, 'bot');
    }
    setShadowBotMatch(false);
    setScreen('lobby');
  };

  const startGameReview = () => {
    const computed = analyzeGameMoves(fenHistory, moves);
    setAnalysisData(computed);
    setSandboxLine([]);
    setAnalyzeMode(true);
    setViewIndex(fenHistory.length - 1);
    clearSelection();
    setPremove(null);
  };

  const selectReviewPly = (plyIndex) => {
    setSandboxLine([]);
    clearSelection();
    setViewIndex(plyIndex);
  };

  const currentReview = analyzeMode
    ? (activeSandboxStep || (viewIndex > 0 ? analysisData?.reviews?.[viewIndex - 1] : null))
    : null;

  const combinedSquareStyles = {
    ...(!analyzeMode && lastMove ? {
      [lastMove.from]: { backgroundColor: 'rgba(255, 255, 51, 0.36)' },
      [lastMove.to]: { backgroundColor: 'rgba(255, 255, 51, 0.44)' },
    } : {}),
    ...(analyzeMode && currentReview ? {
      [currentReview.from]: { backgroundColor: 'rgba(255, 255, 51, 0.28)' },
      [currentReview.to]: { backgroundColor: currentReview.badge.bg, boxShadow: `inset 0 0 0 3px ${currentReview.badge.color}` },
    } : {}),
    ...(!analyzeMode && premove ? {
      [premove.from]: { backgroundColor: 'rgba(235, 77, 75, 0.55)' },
      [premove.to]: { backgroundColor: 'rgba(235, 77, 75, 0.65)' },
    } : {}),
    ...optionSquares,
  };

  const movePairs = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({
      num: Math.floor(i / 2) + 1,
      w: moves[i],
      wPly: i + 1,
      wRev: analysisData?.reviews?.[i] || null,
      b: moves[i + 1] || '',
      bPly: i + 2,
      bRev: analysisData?.reviews?.[i + 1] || null,
    });
  }

  const oppColor = color === 'w' ? 'b' : 'w';
  const isRealOnlineOpp = mode === 'online' && !shadowBotMatch;
  const hideOpponentInfo = focusMode && !analyzeMode && !status && mode !== 'self';
  const oppLabel = hideOpponentInfo
    ? 'Anonymous Opponent'
    : mode === 'self'
      ? `Yourself (${oppColor === 'w' ? 'White' : 'Black'})`
      : shadowBotMatch
        ? `${shadowAlias} (${oppColor === 'w' ? 'White' : 'Black'})`
        : mode === 'bot'
          ? selectedBot.name
          : (opponentProfile?.username || `Opponent (${oppColor === 'w' ? 'White' : 'Black'})`);
  const oppDisplayElo = hideOpponentInfo ? 'Hidden' : mode === 'self' ? 'Pass & Play' : shadowBotMatch ? selectedBot.elo : mode === 'bot' ? selectedBot.elo : (opponentProfile?.elo || opponentElo);
  const oppAvatarVal = opponentProfile?.avatar_url || '👤';
  const oppIsCustomImg = !hideOpponentInfo && isRealOnlineOpp && (oppAvatarVal.startsWith('data:') || oppAvatarVal.startsWith('http'));

  const displayName = profile?.username || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'You';
  const playerFlag = profile?.country || '🇺🇸';
  const activeTcRating = getActiveTcElo(profile, timeControl);
  const dailyStreak = profile?.daily_streak || 1;
  const bestStreak = profile?.best_streak || dailyStreak;
  const isOwner = profile?.role === 'owner';
  const isHeadOfStaff = profile?.role === 'head_of_staff';
  const isStaff = isOwner || isHeadOfStaff || profile?.role === 'mod';
  const avatarVal = profile?.avatar_url || '♟';
  const isCustomAvatar = avatarVal.startsWith('data:') || avatarVal.startsWith('http');

  const renderRoleTag = (roleVal = profile?.role) => {
    if (roleVal === 'owner') {
      return <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>👑 OWNER</span>;
    }
    if (roleVal === 'head_of_staff') {
      return <span style={{ background: '#a855f7', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🎖️ HEAD OF STAFF</span>;
    }
    if (roleVal === 'mod') {
      return <span style={{ background: '#3b82f6', color: '#fff', fontSize: 10, fontWeight: 900, padding: '2px 6px', borderRadius: 4 }}>🛡️ STAFF</span>;
    }
    return null;
  };

  const renderAvatarBadge = (size = 36, fontSize = 18) => (
    <div style={{ width: size, height: size, borderRadius: 6, background: '#81b64c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize, overflow: 'hidden', flexShrink: 0 }}>
      {isCustomAvatar ? (
        <img src={avatarVal} alt={displayName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <span>{avatarVal}</span>
      )}
    </div>
  );

  const openOpponentPublicProfile = () => {
    if (!isRealOnlineOpp || hideOpponentInfo) return;
    setViewedPlayer({
      targetUserId: opponentProfile?.userId || null,
      fallbackProfile: opponentProfile || { username: oppLabel, elo: opponentElo },
    });
  };

  const openMyPublicProfile = () => {
    if (!user) return;
    setViewedPlayer({
      targetUserId: user.id,
      fallbackProfile: profile,
    });
  };

  const { capturedBy, advantage } = getMaterialStats(displayedFen);
  const evalScore = analyzeMode ? getEvalScore(displayedFen) : 0;
  const whiteBarPct = Math.min(95, Math.max(5, 50 + evalScore * 4.5));
  const activeTheme = BOARD_THEMES[themeKey] || BOARD_THEMES.green;
  const boardOptions = { darkSquareStyle: { backgroundColor: activeTheme.dark }, lightSquareStyle: { backgroundColor: activeTheme.light } };

  const clockBadgeStyle = (pColor) => {
    const active = turn === pColor && !status;
    return {
      background: active ? '#ffffff' : '#1f1e1b',
      color: active ? '#1f1e1b' : '#9b9892',
      padding: '8px 16px', borderRadius: 6, fontFamily: 'monospace', fontSize: 22, fontWeight: 800, minWidth: 84, textAlign: 'center',
    };
  };

  const renderCapturedRow = (side) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 18, marginTop: 2 }}>
      <span style={{ fontSize: 15, letterSpacing: '-1px', color: '#dcdad5' }}>{capturedBy[side].join('')}</span>
      {advantage[side] && (
        <span style={{ fontSize: 12, fontWeight: 800, color: '#81b64c', background: '#302e2b', padding: '1px 6px', borderRadius: 4 }}>
          {advantage[side]}
        </span>
      )}
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', width: '100%', background: '#302e2b', color: '#fff', fontFamily: 'system-ui, sans-serif', display: 'flex', flexDirection: 'column', position: 'relative', overflowX: 'hidden' }}>
      <style>{`
        @keyframes lobbyFloatDrift {
          0%, 100% { transform: translateY(0px) rotate(var(--rot, 0deg)) scale(1); }
          50% { transform: translateY(-20px) rotate(calc(var(--rot, 0deg) + 8deg)) scale(1.06); }
        }
      `}</style>

      {screen !== 'game' && (
        <div aria-hidden="true" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 0 }}>
          {LOBBY_FLOATING_PIECES.map((p, i) => (
            <span
              key={i}
              style={{
                position: 'absolute', top: p.top, left: p.left, fontSize: p.size,
                color: '#81b64c', opacity: 0.14, filter: 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.45))',
                '--rot': `${p.rot}deg`, animation: `lobbyFloatDrift ${p.dur}s ease-in-out ${p.delay}s infinite`, userSelect: 'none',
              }}
            >
              {p.char}
            </span>
          ))}
        </div>
      )}

            {isOwner && feedbackToast && (
        <div style={{ position: 'relative', zIndex: 15, background: '#3a3525', borderBottom: '1px solid #f7c631', color: '#f7c631', padding: '8px 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12, fontSize: 12, fontWeight: 800 }}>
          <span>📬 New Feedback from {feedbackToast.sender_name}: "{String(feedbackToast.message || '').slice(0, 70)}..."</span>
          <button onClick={() => { setFeedbackToast(null); setShowFeedback(true); }} style={{ background: '#f7c631', color: '#1f1e1b', border: 'none', borderRadius: 5, padding: '4px 10px', fontWeight: 900, fontSize: 11, cursor: 'pointer' }}>Open Inbox</button>
          <button onClick={() => setFeedbackToast(null)} style={{ background: 'transparent', color: '#dcdad5', border: 'none', fontWeight: 700, cursor: 'pointer' }}>✕</button>
        </div>
      )}

      {user && profile?.is_banned && (
        <div style={{ position: 'relative', zIndex: 3, background: profile?.unappealable_ban ? '#7f1d1d' : '#ca3431', color: '#fff', padding: '10px 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12, fontWeight: 800, fontSize: 13 }}>
          <span>
            {profile?.unappealable_ban ? '⛔ Permanently banned (unappealable)' : '🔨 Your account is suspended by ChessArena Staff.'} Reason: {profile.ban_reason || 'Rule violation'}{profile.ban_expires_at ? ' • Ends: ' + new Date(profile.ban_expires_at).toLocaleString() : ''}
          </span>
          {!profile?.unappealable_ban && (
            <button onClick={() => setShowAppealModal(true)} style={{ background: '#fff', color: '#ca3431', border: 'none', borderRadius: 6, padding: '5px 12px', fontWeight: 900, fontSize: 12, cursor: 'pointer' }}>
              📝 Appeal Ban (1 Attempt)
            </button>
          )}
        </div>
      )}

      <header style={{ position: 'relative', zIndex: 12, background: '#262522', padding: '10px 18px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottom: '1px solid #1e1d1a' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={() => setSidebarOpen((o) => !o)}
            title={sidebarOpen ? 'Collapse Sidebar' : 'Expand Sidebar'}
            style={{ background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 8, width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 900, cursor: 'pointer' }}
          >
            {sidebarOpen ? '◀' : '☰'}
          </button>

          <div
            onClick={() => {
              if (screen === 'searching') cancelRandom();
              if (screen === 'game' && !status && !analyzeMode) {
                handleResign();
                return;
              }
              setPendingPromotion(null);
              setAnalyzeMode(false);
              setSandboxLine([]);
              setShadowBotMatch(false);
              setScreen('lobby');
            }}
            style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
          >
            <span style={{ fontSize: 28, color: '#81b64c' }}>♞</span>
            <span style={{ fontSize: 21, fontWeight: 800 }}>ChessArena</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', gap: 6, background: '#302e2b', padding: '4px 6px', borderRadius: 8, border: '1px solid #45423d' }}>
            {Object.values(BOARD_THEMES).map((t) => (
              <button key={t.id} onClick={() => setThemeKey(t.id)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 6, border: themeKey === t.id ? '1.5px solid #81b64c' : '1.5px solid transparent', background: themeKey === t.id ? '#262522' : 'transparent', color: themeKey === t.id ? '#fff' : '#bab8b2', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                <span style={{ display: 'inline-flex', width: 14, height: 14, borderRadius: 3, overflow: 'hidden' }}>
                  <span style={{ flex: 1, background: t.light }} /><span style={{ flex: 1, background: t.dark }} />
                </span>
                <span>{t.name}</span>
              </button>
            ))}
          </div>

          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#302e2b', padding: '4px 10px 4px 6px', borderRadius: 8, border: '1px solid #45423d' }}>
              <div onClick={openMyPublicProfile} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }} title="View your public profile & stats">
                {renderAvatarBadge(26, 14)}
                {profile?.title && <span style={{ background: '#ca3431', color: '#fff', fontSize: 10, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>{profile.title}</span>}
                <span style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{displayName}</span>
                <span style={{ fontSize: 15, lineHeight: 1 }}>{playerFlag}</span>
                {renderRoleTag()}
              </div>
              <span title={"Daily Streak: " + dailyStreak + "d (Best: " + bestStreak + "d)"} style={{ background: '#262522', color: '#f7c631', fontFamily: 'monospace', fontWeight: 800, fontSize: 12, padding: '2px 7px', borderRadius: 5 }}>🔥 {dailyStreak}d</span>
              <span onClick={() => setShowStats(true)} style={{ background: '#262522', color: '#81b64c', fontFamily: 'monospace', fontWeight: 800, fontSize: 12, padding: '2px 7px', borderRadius: 5, cursor: 'pointer' }}>{activeTcRating} Elo</span>
              <button onClick={async () => { await supabase.auth.signOut(); setUser(null); setScreen('lobby'); setAuthModalTab('signup'); }} style={{ background: '#262522', color: '#bab8b2', border: 'none', borderRadius: 5, padding: '4px 8px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Log Out</button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => setAuthModalTab('signup')} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, padding: '7px 14px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>Sign Up</button>
              <button onClick={() => setAuthModalTab('login')} style={{ background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 8, padding: '7px 14px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Log In</button>
            </div>
          )}
        </div>
      </header>

            {banLogoutPopup && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99, padding: 16 }}>
          <div style={{ background: '#262522', border: '2px solid #ca3431', borderRadius: 12, padding: 24, maxWidth: 420, width: '100%', textAlign: 'center', color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.8)' }}>
            <div style={{ fontSize: 42, marginBottom: 8 }}>🔨</div>
            <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 900, color: '#ff6b6b' }}>Session Ended — Please Log Back In</h2>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#dcdad5', lineHeight: 1.45 }}>
              Your account was suspended by ChessArena Staff. Any active match was automatically resigned.
            </p>
            <div style={{ background: '#1f1e1b', border: '1px solid #383632', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#f7c631', fontWeight: 700, marginBottom: 16 }}>
              Reason: {banLogoutPopup}
            </div>
            <button
              onClick={() => { setBanLogoutPopup(null); setAuthModalTab('login'); }}
              style={{ width: '100%', padding: '11px 16px', background: '#ca3431', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 900, fontSize: 14, cursor: 'pointer' }}
            >
              Please Log Back In
            </button>
          </div>
        </div>
      )}
      {authModalTab && !user && <AuthModal initialTab={authModalTab} onClose={() => { if (userRef.current) setAuthModalTab(null); }} />}
      {showLearn && <LearnModal themeKey={themeKey} soundOn={soundOn} onClose={() => setShowLearn(false)} />}
      {showPuzzles && <PuzzlesModal themeKey={themeKey} soundOn={soundOn} onClose={() => setShowPuzzles(false)} />}
      {showStaffPanel && isStaff && <StaffModal user={user} profile={profile} onClose={() => setShowStaffPanel(false)} />}
      {showAppealModal && user && <AppealModal user={user} profile={profile} onClose={() => setShowAppealModal(false)} />}
      {showReportModal && user && <ReportModal user={user} profile={profile} initialTarget={reportInitialTarget} onClose={() => setShowReportModal(false)} />}
      {showSupportChat && <SupportChatModal user={user} profile={profile} onClose={() => setShowSupportChat(false)} />}
      {showSpectateModal && <SpectateModal socket={socket} liveGames={liveGames} onWatchGame={(rId) => socket.emit('spectateRoom', { roomId: rId })} onClose={() => setShowSpectateModal(false)} />}
      {showLeaderboard && <LeaderboardModal currentUser={user} onSelectPlayer={(p) => { setShowLeaderboard(false); setViewedPlayer({ targetUserId: p.id, fallbackProfile: p }); }} onClose={() => setShowLeaderboard(false)} />}
      {viewedPlayer && (
        <PlayerProfileModal
          currentUser={user}
          targetUserId={viewedPlayer.targetUserId}
          fallbackProfile={viewedPlayer.fallbackProfile}
          onReviewSavedGame={handleOpenSavedReview}
          onReportPlayer={(targetName) => {
            setViewedPlayer(null);
            setReportInitialTarget(targetName);
            setShowReportModal(true);
          }}
          onClose={() => setViewedPlayer(null)}
        />
      )}
      {showCustomPos && <CustomPositionModal themeKey={themeKey} onStartCustomGame={startCustomPositionGame} onClose={() => setShowCustomPos(false)} />}
      {showStats && <StatsModal user={user} profile={profile} onReviewSavedGame={handleOpenSavedReview} onClose={() => setShowStats(false)} />}
      {showBlog && <BlogModal user={user} profile={profile} onClose={() => setShowBlog(false)} />}
      {showInbox && user && <InboxModal user={user} profile={profile} onUnreadChange={(cnt) => setUnreadInboxCount(cnt)} onClose={() => setShowInbox(false)} />}
      {showFeedback && <FeedbackModal user={user} profile={profile} onUnreadChange={(cnt) => setUnreadFeedbackCount(cnt)} onClose={() => setShowFeedback(false)} />}
      {showTournaments && <TournamentsModal socket={socket} tournaments={tournaments} user={user} profile={profile} onJoinTournament={(t) => { setTimeControl(t.timeControl); socket.emit('joinTournament', buildMatchPayload({ tournamentId: t.id, timeControl: t.timeControl })); }} onClose={() => setShowTournaments(false)} />}
      {showForum && <ForumModal user={user} profile={profile} onSelectPlayer={(p) => { setShowForum(false); setViewedPlayer({ targetUserId: p.id, fallbackProfile: p }); }} onClose={() => setShowForum(false)} />}
      {showClubs && <ClubsModal user={user} profile={profile} initialView={clubsInitialView} onSelectPlayer={(p) => { setShowClubs(false); setViewedPlayer({ targetUserId: p.id, fallbackProfile: p }); }} onClose={() => setShowClubs(false)} />}
      {showFriends && (
        <FriendsModal
          user={user}
          onChallengeFriend={(friend) => {
            const code = `friend_${friend.username || 'match'}_${Math.floor(100 + Math.random() * 900)}`;
            setRoomId(code); setShowFriends(false); setShowFriendBox(true);
            socket.emit('joinRoom', buildMatchPayload({ roomId: code }));
          }}
          onClose={() => setShowFriends(false)}
        />
      )}
      {showSettings && (
        <SettingsModal
          user={user}
          profile={profile}
          soundOn={soundOn}
          onToggleSound={() => setSoundOn((s) => !s)}
          focusMode={focusMode}
          onToggleFocusMode={() => setFocusMode((f) => !f)}
          onOpenSupport={() => { setShowSettings(false); setShowSupportChat(true); }}
          onSaveProfile={handleSaveProfileSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      <div style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', minHeight: 0 }}>
        {sidebarOpen && (
          <aside style={{ width: 224, flexShrink: 0, background: '#21201d', borderRight: '1px solid #1a1917', padding: '14px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 900, color: '#8b8882', letterSpacing: '0.08em', padding: '0 10px 6px' }}>PLAY & COMPETE</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <button onClick={() => { if (screen === 'game' && !status && !analyzeMode) { handleResign(); return; } setAnalyzeMode(false); setScreen('lobby'); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: screen === 'lobby' ? '#363d2e' : 'transparent', color: screen === 'lobby' ? '#81b64c' : '#eae8e3', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>♟️</span><span>Play Online</span>
                  </button>
                  <button onClick={() => { if (requireAuth()) setScreen('bots'); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: screen === 'bots' ? '#363d2e' : 'transparent', color: screen === 'bots' ? '#81b64c' : '#eae8e3', fontWeight: 700, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>🤖</span><span>Play Bots</span>
                  </button>
                  <button onClick={() => setShowLeaderboard(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#f7c631', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>🏆</span><span>Leaderboard</span>
                  </button>
                  <button onClick={() => { if (requireAuth()) setShowTournaments(true); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#f7c631', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>🏟️</span><span>Tournaments</span>
                  </button>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 10, fontWeight: 900, color: '#8b8882', letterSpacing: '0.08em', padding: '0 10px 6px' }}>LEARN & WATCH</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    <button onClick={() => setShowLearn(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#f7c631', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>🎓</span><span>Learn Chess</span>
                  </button>
                  <button onClick={() => setShowPuzzles(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#81b64c', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>🧩</span><span>Puzzles</span>
                  </button>
                  <button onClick={() => { if (requireAuth()) setShowCustomPos(true); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#dcdad5', fontWeight: 700, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>🛠️</span><span>Custom Position</span>
                  </button>
                  <button onClick={() => setShowSpectateModal(true)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#60a5fa', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span>👁️</span><span>Watch Live</span></span>
                    {liveGames.length > 0 && <span style={{ background: '#25313c', color: '#60a5fa', fontSize: 11, padding: '1px 6px', borderRadius: 999 }}>{liveGames.length}</span>}
                  </button>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 10, fontWeight: 900, color: '#8b8882', letterSpacing: '0.08em', padding: '0 10px 6px' }}>SOCIAL & STATS</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                      <button onClick={() => { if (requireAuth()) setShowInbox(true); }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: unreadInboxCount > 0 ? '#60a5fa' : '#dcdad5', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span>📨</span><span>My Inbox</span></span>
                    {unreadInboxCount > 0 && (
                      <span style={{ background: '#60a5fa', color: '#1f1e1b', fontSize: 11, fontWeight: 900, padding: '1px 7px', borderRadius: 999 }}>{unreadInboxCount}</span>
                    )}
                  </button>
                  <button onClick={() => setShowBlog(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#81b64c', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>📰</span><span>News & Blog</span>
                  </button>
                  <button onClick={() => setShowForum(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#60a5fa', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>💬</span><span>Chess Forum</span>
                  </button>
                  <button onClick={() => { if (requireAuth()) { setClubsInitialView('browse'); setShowClubs(true); } }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#81b64c', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>🏛️</span><span>Communities</span>
                  </button>
                  <button onClick={() => { if (requireAuth()) { setClubsInitialView('leaderboard'); setShowClubs(true); } }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#f7c631', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>🏆</span><span>Club Rankings</span>
                  </button>
                  <button onClick={() => { if (requireAuth()) setShowFriends(true); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#dcdad5', fontWeight: 700, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>👥</span><span>Friends</span>
                  </button>
                  <button onClick={() => { if (requireAuth()) setShowStats(true); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#dcdad5', fontWeight: 700, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                    <span>📊</span><span>Stats & History</span>
                  </button>
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid #32302c', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {isStaff && (
                <button
                  onClick={() => setShowStaffPanel(true)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8,
                    background: isOwner ? '#3a3525' : isHeadOfStaff ? '#2d2538' : '#25313c',
                    color: isOwner ? '#f7c631' : isHeadOfStaff ? '#c084fc' : '#60a5fa',
                    border: '1px solid ' + (isOwner ? '#f7c631' : isHeadOfStaff ? '#a855f7' : '#3b82f6'),
                    fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left',
                  }}
                >
                  <span>{isOwner ? '👑' : isHeadOfStaff ? '🎖️' : '🛡️'}</span>
                  <span>{isOwner ? 'Owner Panel' : isHeadOfStaff ? 'Head of Staff' : 'Mod Panel'}</span>
                </button>
              )}

              <button onClick={() => setShowSettings(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: focusMode ? '#363d2e' : 'transparent', color: focusMode ? '#81b64c' : '#dcdad5', fontWeight: 700, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                <span>⚙️</span><span>Settings{focusMode ? ' (🎯)' : ''}</span>
              </button>

                            <button onClick={() => { if (requireAuth()) { setFeedbackToast(null); setShowFeedback(true); } }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: isOwner && unreadFeedbackCount > 0 ? '#f7c631' : '#81b64c', fontWeight: 800, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span>{isOwner ? '📬' : '💡'}</span><span>{isOwner ? 'Owner Inbox' : 'Send Feedback'}</span></span>
                {isOwner && unreadFeedbackCount > 0 && (
                  <span style={{ background: '#f7c631', color: '#1f1e1b', fontSize: 11, fontWeight: 900, padding: '1px 7px', borderRadius: 999 }}>{unreadFeedbackCount}</span>
                )}
              </button>

              <button onClick={() => { if (requireAuth()) { setReportInitialTarget(''); setShowReportModal(true); } }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, border: 'none', background: 'transparent', color: '#ff6b6b', fontWeight: 700, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                <span>🚨</span><span>Report Player</span>
              </button>
            </div>
          </aside>
        )}

        <main style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
        {screen !== 'game' ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'center', justifyContent: 'center', maxWidth: 920, width: '100%' }}>
            <div style={{ width: '100%', maxWidth: 440, borderRadius: 8, overflow: 'hidden', boxShadow: '0 12px 32px rgba(0,0,0,0.45)' }}>
              <Chessboard options={{ ...boardOptions, position: START_FEN, allowDragging: false }} />
            </div>

            {screen === 'bots' ? (
              <div style={{ background: '#262522', padding: 24, borderRadius: 10, width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 14, boxShadow: '0 12px 32px rgba(0,0,0,0.4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <button onClick={() => setScreen('lobby')} style={{ background: '#302e2b', color: '#dcdad5', border: 'none', borderRadius: 6, padding: '6px 12px', fontWeight: 700, cursor: 'pointer' }}>← Back</button>
                  <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Play Bots (Unrated)</h2>
                  <span style={{ width: 54 }} />
                </div>

                <div style={{ background: '#302e2b', padding: 14, borderRadius: 8, display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div style={{ width: 50, height: 50, borderRadius: 8, background: '#262522', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>{selectedBot.avatar}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 800, fontSize: 17 }}>{selectedBot.name}</span>
                      <span style={{ background: '#262522', color: '#9b9892', padding: '2px 7px', borderRadius: 4, fontSize: 12, fontWeight: 700 }}>{selectedBot.elo}</span>
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: 12, color: '#bab8b2' }}>{selectedBot.bio}</p>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 240, overflowY: 'auto' }}>
                  {BOTS.map((bot) => (
                    <div key={bot.id} onClick={() => setSelectedBot(bot)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, background: selectedBot.id === bot.id ? '#363d2e' : '#302e2b', border: selectedBot.id === bot.id ? '2px solid #81b64c' : '2px solid transparent', cursor: 'pointer' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 22 }}>{bot.avatar}</span>
                        <span style={{ fontWeight: 700, fontSize: 15 }}>{bot.name}</span>
                      </div>
                      <span style={{ background: '#262522', color: selectedBot.id === bot.id ? '#81b64c' : '#dcdad5', padding: '3px 9px', borderRadius: 5, fontFamily: 'monospace', fontWeight: 800, fontSize: 13 }}>{bot.elo}</span>
                    </div>
                  ))}
                </div>

                <button onClick={() => startBotGame(selectedBot)} style={{ width: '100%', padding: '15px 20px', fontSize: 18, fontWeight: 800, background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' }}>
                  {user ? `Play ${selectedBot.name} (Unrated)` : '🔒 Sign Up to Play'}
                </button>
              </div>
            ) : (
              <div style={{ background: '#262522', padding: 28, borderRadius: 10, width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 14, boxShadow: '0 12px 32px rgba(0,0,0,0.4)' }}>
                <div style={{ textAlign: 'center' }}>
                  <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>Play Chess</h1>
                  <p style={{ margin: '6px 0 0', color: '#9b9892', fontSize: 14 }}>Choose your time control and mode</p>
                  {user ? (
                    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ background: 'rgba(247, 198, 49, 0.14)', border: '1px solid #f7c631', borderRadius: 8, padding: '6px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 800 }}>
                        <span style={{ color: '#f7c631' }}>🔥 {dailyStreak}-Day Streak!</span>
                        <span style={{ color: '#bab8b2' }}>Best: {bestStreak}d</span>
                      </div>
                      <div onClick={() => setShowStats(true)} title="Click to open full stats" style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: '8px 10px', display: 'flex', justifyContent: 'space-around', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                        <span>⚡ <strong style={{ color: '#f7c631' }}>{profile.bullet_elo ?? profile.elo}</strong></span>
                        <span>🔥 <strong style={{ color: '#81b64c' }}>{profile.blitz_elo ?? profile.elo}</strong></span>
                        <span>⏱️ <strong style={{ color: '#5c8bb0' }}>{profile.rapid_elo ?? profile.elo}</strong></span>
                        <span>!! <strong style={{ color: '#1baca6' }}>{profile.brilliant_count || 0}</strong></span>
                      </div>
                    </div>
                  ) : (
                    <div onClick={() => setAuthModalTab('signup')} style={{ marginTop: 10, background: '#302e2b', border: '1px solid #81b64c', borderRadius: 8, padding: '8px 12px', fontSize: 12, fontWeight: 700, color: '#81b64c', cursor: 'pointer' }}>
                      🔒 Sign up or log in to start a match
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {[{ label: '⚡ 1 Min', sub: 'Bullet', sec: 60 }, { label: '🔥 3 Min', sub: 'Blitz', sec: 180 }, { label: '⏱️ 10 Min', sub: 'Rapid', sec: 600 }].map((tc) => (
                    <button key={tc.sec} onClick={() => setTimeControl(tc.sec)} disabled={screen === 'searching'} style={{ flex: 1, padding: '12px 6px', borderRadius: 8, border: timeControl === tc.sec ? '2px solid #81b64c' : '2px solid #383632', background: timeControl === tc.sec ? '#363d2e' : '#302e2b', color: '#fff', cursor: 'pointer' }}>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{tc.label}</div>
                      <div style={{ fontSize: 11, color: '#9b9892', marginTop: 2 }}>{tc.sub}</div>
                    </button>
                  ))}
                </div>

                {screen === 'searching' ? (
                  <div style={{ background: '#302e2b', padding: 20, borderRadius: 8, textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#81b64c', marginBottom: 12 }}>Finding a {timeControl / 60}-min opponent...</div>
                    <button onClick={cancelRandom} style={{ width: '100%', padding: 12, background: '#3d3b37', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 700, cursor: 'pointer' }}>Cancel Search</button>
                  </div>
                ) : (
                  <>
                    <button onClick={playRandom} style={{ width: '100%', padding: '16px 20px', fontSize: 19, fontWeight: 800, background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' }}>
                      {user ? 'Play Online (Rated)' : '🔒 Sign Up to Play Online'}
                    </button>
                    <button onClick={() => { if (requireAuth()) setScreen('bots'); }} style={{ width: '100%', padding: 13, background: '#302e2b', color: '#fff', border: '1px solid #3d3b37', borderRadius: 8, fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
                      {user ? '🤖 Play Bots (Unrated)' : '🔒 Play Bots (Sign Up Required)'}
                    </button>
                    <button onClick={() => { if (requireAuth()) setShowCustomPos(true); }} style={{ width: '100%', padding: 12, background: '#302e2b', color: '#81b64c', border: '1px solid #45423d', borderRadius: 8, fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>
                      {user ? '🛠️ Custom Position (vs Bot / Self)' : '🔒 Custom Position (Sign Up Required)'}
                    </button>
                    {!showFriendBox ? (
                      <button onClick={() => { if (requireAuth()) setShowFriendBox(true); }} style={{ width: '100%', padding: 12, background: '#302e2b', color: '#dcdad5', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
                        {user ? '🤝 Play a Friend (Room Code)' : '🔒 Play a Friend (Sign Up Required)'}
                      </button>
                    ) : (
                      <div style={{ background: '#302e2b', padding: 12, borderRadius: 8, display: 'flex', gap: 8 }}>
                        <input value={roomId} onChange={(e) => setRoomId(e.target.value)} placeholder="Room name" style={{ flex: 1, padding: '10px 12px', borderRadius: 6, background: '#262522', color: '#fff', border: '1px solid #45423d' }} />
                        <button onClick={joinPrivateRoom} style={{ padding: '10px 16px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 700, cursor: 'pointer' }}>Join</button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: isLandscapePhone ? 'nowrap' : 'wrap', gap: isLandscapePhone ? 12 : 20, alignItems: 'stretch', justifyContent: 'center', maxWidth: 960, width: '100%' }}>
            {analyzeMode && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <span style={{ fontSize: 11, fontFamily: 'monospace', fontWeight: 800 }}>{evalScore > 0 ? `+${evalScore}` : evalScore}</span>
                <div style={{ width: 20, height: 460, background: '#1a1917', borderRadius: 6, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', border: '1px solid #3d3b37' }}>
                  <div style={{ width: '100%', height: `${whiteBarPct}%`, background: '#f0f0f0', transition: 'height 0.2s ease' }} />
                </div>
              </div>
            )}

            <div style={{ width: '100%', maxWidth: dynamicBoardMax, display: 'flex', flexDirection: 'column', gap: isLandscapePhone ? 6 : 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#262522', padding: '8px 12px', borderRadius: 8 }}>
                <div
                  onClick={openOpponentPublicProfile}
                  title={!hideOpponentInfo && isRealOnlineOpp ? `Click to view ${oppLabel}'s profile, stats & add friend` : undefined}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: !hideOpponentInfo && isRealOnlineOpp ? 'pointer' : 'default' }}
                >
                  <div style={{ width: 36, height: 36, borderRadius: 6, background: '#3d3b37', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, overflow: 'hidden', flexShrink: 0 }}>
                    {hideOpponentInfo ? '🎯' : mode === 'self' ? '🪞' : shadowBotMatch ? '👤' : mode === 'bot' ? selectedBot.avatar : oppIsCustomImg ? <img src={oppAvatarVal} alt={oppLabel} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : oppAvatarVal}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: 15, textDecoration: !hideOpponentInfo && isRealOnlineOpp ? 'underline dotted #81b64c' : 'none' }}>{oppLabel}</span>
                      {!hideOpponentInfo && isRealOnlineOpp && opponentProfile?.country && <span style={{ fontSize: 15 }}>{opponentProfile.country}</span>}
                      {!hideOpponentInfo && isRealOnlineOpp && renderRoleTag(opponentProfile?.role)}
                      <span style={{ fontWeight: 700, fontSize: 14, color: '#bab8b2' }}>({oppDisplayElo})</span>
                    </div>
                    {renderCapturedRow(oppColor)}
                  </div>
                </div>
                <div style={clockBadgeStyle(oppColor)}>{formatTime(time[oppColor])}</div>
              </div>

              <div style={{ position: 'relative', borderRadius: 8, overflow: 'hidden' }}>
                <Chessboard
                  options={{
                    ...boardOptions,
                    position: displayedFen,
                    boardOrientation: color === 'w' ? 'white' : 'black',
                    allowDragging: mode !== 'spectate' && (analyzeMode || !status) && !pendingPromotion,
                    squareStyles: combinedSquareStyles,
                    onSquareClick: handleSquareClick,
                    onPieceDrag: ({ square }) => { if ((analyzeMode || !status) && !pendingPromotion) getMoveOptions(square); },
                    onPieceDrop: handlePieceDrop,
                  }}
                />

                {analyzeMode && currentReview && (
                  <div style={{ position: 'absolute', top: 10, right: 10, background: '#1f1e1b', border: `2px solid ${currentReview.badge.color}`, borderRadius: 999, padding: '5px 12px', display: 'flex', alignItems: 'center', gap: 6, boxShadow: '0 6px 18px rgba(0,0,0,0.65)', zIndex: 15 }}>
                    <span style={{ background: currentReview.badge.color, color: '#fff', fontWeight: 900, fontSize: 12, padding: '2px 6px', borderRadius: 999 }}>{currentReview.badge.symbol}</span>
                    <span style={{ fontWeight: 800, fontSize: 13, color: '#fff' }}>{currentReview.san} — {currentReview.badge.label}</span>
                  </div>
                )}

                {pendingPromotion && (
                  <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20 }}>
                    <div style={{ background: '#262522', padding: 18, borderRadius: 12, border: '2px solid #81b64c', textAlign: 'center' }}>
                      <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 12 }}>Promote Pawn To</div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        {[{ code: 'q', label: 'Queen' }, { code: 'r', label: 'Rook' }, { code: 'b', label: 'Bishop' }, { code: 'n', label: 'Knight' }].map((p) => (
                          <button key={p.code} onClick={() => { const { from, to } = pendingPromotion; setPendingPromotion(null); executeMove(from, to, p.code); }} style={{ width: 64, padding: '10px 4px', borderRadius: 8, background: '#302e2b', border: '2px solid #45423d', color: '#fff', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <span style={{ fontSize: 32 }}>{PIECE_ICONS[new Chess(displayedFen).turn()][p.code]}</span>
                            <span style={{ fontSize: 11, color: '#9b9892' }}>{p.label}</span>
                          </button>
                        ))}
                      </div>
                      <button onClick={() => setPendingPromotion(null)} style={{ marginTop: 12, background: 'transparent', border: 'none', color: '#9b9892', fontSize: 12, cursor: 'pointer' }}>Cancel</button>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#262522', padding: '8px 12px', borderRadius: 8 }}>
                <div onClick={openMyPublicProfile} title="Click to view your profile & game history" style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  {renderAvatarBadge(36, 18)}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {profile?.title && <span style={{ background: '#ca3431', color: '#fff', fontSize: 10, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>{profile.title}</span>}
                      <span style={{ fontWeight: 700, fontSize: 15 }}>{displayName}</span>
                      <span style={{ fontSize: 16, lineHeight: 1 }}>{playerFlag}</span>
                      {renderRoleTag()}
                      <span style={{ fontWeight: 700, fontSize: 14, color: '#bab8b2' }}>({activeTcRating})</span>
                      {premove && !analyzeMode && (
                        <span onClick={(e) => { e.stopPropagation(); setPremove(null); }} style={{ background: '#eb4d4b', color: '#fff', fontSize: 11, fontWeight: 800, padding: '2px 7px', borderRadius: 4, cursor: 'pointer' }}>
                          Pre-move: {premove.from}→{premove.to} ✕
                        </span>
                      )}
                    </div>
                    {renderCapturedRow(color)}
                  </div>
                </div>
                <div style={clockBadgeStyle(color)}>{formatTime(time[color])}</div>
              </div>
            </div>

            <div style={{ background: '#262522', borderRadius: 10, width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 420 }}>
              <div>
                <div style={{ padding: '14px 16px', borderBottom: '1px solid #383632', fontWeight: 800, fontSize: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{analyzeMode ? '🔍 Game Review' : 'Move History'}</span>
                  <span style={{ fontSize: 12, color: '#9b9892' }}>
                    {analyzeMode ? (sandboxLine.length > 0 ? `What-If (+${sandboxLine.length})` : `Move ${viewIndex} / ${fenHistory.length - 1}`) : `${moves.length} plies`}
                  </span>
                </div>

                {analyzeMode && analysisData && (
                  <div style={{ padding: '10px 14px', background: '#1f1e1b', borderBottom: '1px solid #383632' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
                      <span>White Accuracy: <strong style={{ color: '#81b64c' }}>{analysisData.accuracy.w}%</strong></span>
                      <span>Black Accuracy: <strong style={{ color: '#81b64c' }}>{analysisData.accuracy.b}%</strong></span>
                    </div>

                    {sandboxLine.length > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#2d2538', border: '1px solid #a855f7', borderRadius: 6, padding: '5px 8px', marginBottom: 6, fontSize: 11 }}>
                        <span style={{ color: '#e9d5ff', fontWeight: 700 }}>🧪 {sandboxLine.map((s) => s.san).join(' → ')}</span>
                        <button onClick={() => { setSandboxLine([]); clearSelection(); }} style={{ background: '#a855f7', color: '#fff', border: 'none', borderRadius: 4, padding: '2px 7px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>Back to Game</button>
                      </div>
                    )}

                    {currentReview ? (
                      <div style={{ background: '#262522', borderLeft: `4px solid ${currentReview.badge.color}`, borderRadius: 6, padding: '8px 10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: currentReview.badge.color }}>
                          <span>{currentReview.badge.symbol}</span>
                          <span>{currentReview.san} is {currentReview.badge.label}</span>
                        </div>
                        <div style={{ fontSize: 12, color: '#dcdad5', marginTop: 3, lineHeight: 1.35 }}>{currentReview.note}</div>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: '#9b9892', textAlign: 'center' }}>Use ◀ ▶ arrows or drag any piece on the board to test alternative moves!</div>
                    )}
                  </div>
                )}

                <div style={{ maxHeight: analyzeMode ? 210 : 215, overflowY: 'auto', padding: '8px 0' }}>
                  {movePairs.length === 0 ? (
                    <div style={{ padding: 20, textAlign: 'center', color: '#9b9892', fontSize: 14 }}>Make the first move to start notation.</div>
                  ) : movePairs.map((pair, idx) => (
                    <div key={pair.num} style={{ display: 'grid', gridTemplateColumns: '42px 1fr 1fr', padding: '4px 14px', background: idx % 2 === 0 ? '#2b2926' : 'transparent', fontSize: 13, fontFamily: 'monospace', alignItems: 'center' }}>
                      <span style={{ color: '#8b8882' }}>{pair.num}.</span>
                      <span onClick={() => analyzeMode && selectReviewPly(pair.wPly)} style={{ fontWeight: 700, padding: '3px 6px', borderRadius: 4, cursor: analyzeMode ? 'pointer' : 'default', background: analyzeMode && sandboxLine.length === 0 && viewIndex === pair.wPly ? '#3d3b37' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <span>{pair.w}</span>
                        {analyzeMode && pair.wRev && <span style={{ background: pair.wRev.badge.color, color: '#fff', fontSize: 10, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>{pair.wRev.badge.symbol}</span>}
                      </span>
                      <span onClick={() => analyzeMode && pair.b && selectReviewPly(pair.bPly)} style={{ fontWeight: 700, padding: '3px 6px', borderRadius: 4, cursor: analyzeMode && pair.b ? 'pointer' : 'default', background: analyzeMode && sandboxLine.length === 0 && viewIndex === pair.bPly ? '#3d3b37' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <span>{pair.b}</span>
                        {analyzeMode && pair.bRev && <span style={{ background: pair.bRev.badge.color, color: '#fff', fontSize: 10, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>{pair.bRev.badge.symbol}</span>}
                      </span>
                    </div>
                  ))}
                  <div ref={moveListEndRef} />
                </div>
              </div>

              {mode === 'online' && !analyzeMode && (
                <div style={{ borderTop: '1px solid #383632', background: '#1f1e1b', padding: '10px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#dcdad5' }}>💬 Match Chat</span>
                    {focusMode && <span style={{ fontSize: 11, color: '#81b64c', fontWeight: 700 }}>🎯 Muted (Focus Mode)</span>}
                  </div>

                  {focusMode ? (
                    <div style={{ fontSize: 11, color: '#9b9892', padding: '4px 0' }}>
                      Chat is hidden while Focus Mode is ON.
                    </div>
                  ) : (
                    <>
                      <div style={{ maxHeight: 95, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8, fontSize: 12 }}>
                        {chatMessages.length === 0 ? (
                          <span style={{ color: '#8b8882', fontSize: 11 }}>Say good luck or GG to your opponent!</span>
                        ) : chatMessages.map((m, idx) => (
                          <div key={idx} style={{ lineHeight: 1.35 }}>
                            <strong style={{ color: m.sender === displayName ? '#81b64c' : '#f7c631' }}>{m.sender}:</strong>{' '}
                            <span style={{ color: '#eae8e3' }}>{m.text}</span>
                          </div>
                        ))}
                        <div ref={chatEndRef} />
                      </div>

                      <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
                        {['👋 GLHF!', '🤔 Nice move!', '🤝 GG!'].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => sendChatMessage(preset)}
                            style={{ flex: 1, background: '#2b2926', color: '#dcdad5', border: '1px solid #3d3b37', borderRadius: 5, padding: '4px 0', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>

                      <form
                        onSubmit={(e) => { e.preventDefault(); sendChatMessage(); }}
                        style={{ display: 'flex', gap: 6 }}
                      >
                        <input
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          maxLength={180}
                          placeholder="Send a message..."
                          style={{ flex: 1, padding: '6px 9px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }}
                        />
                        <button
                          type="submit"
                          style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, padding: '6px 11px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                        >
                          Send
                        </button>
                      </form>
                    </>
                  )}
                </div>
              )}

              <div style={{ padding: 16, borderTop: '1px solid #383632', background: '#21201d' }}>
                {analyzeMode ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => selectReviewPly(0)} disabled={viewIndex === 0 && sandboxLine.length === 0} style={{ flex: 1, padding: '10px 0', background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 6, cursor: 'pointer' }}>⏮</button>
                      <button onClick={() => { if (sandboxLine.length > 0) setSandboxLine((s) => s.slice(0, -1)); else selectReviewPly(Math.max(0, viewIndex - 1)); }} disabled={viewIndex === 0 && sandboxLine.length === 0} style={{ flex: 1, padding: '10px 0', background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 6, cursor: 'pointer' }}>◀</button>
                      <button onClick={() => selectReviewPly(Math.min(fenHistory.length - 1, viewIndex + 1))} disabled={viewIndex >= fenHistory.length - 1 && sandboxLine.length === 0} style={{ flex: 1, padding: '10px 0', background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 6, cursor: 'pointer' }}>▶</button>
                      <button onClick={() => selectReviewPly(fenHistory.length - 1)} disabled={viewIndex >= fenHistory.length - 1 && sandboxLine.length === 0} style={{ flex: 1, padding: '10px 0', background: '#302e2b', color: '#fff', border: '1px solid #45423d', borderRadius: 6, cursor: 'pointer' }}>⏭</button>
                    </div>
                    <button onClick={() => { setAnalyzeMode(false); setAnalysisData(null); setSandboxLine([]); setShadowBotMatch(false); setScreen('lobby'); }} style={{ width: '100%', padding: '11px 16px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 800, cursor: 'pointer' }}>Back to Lobby</button>
                  </div>
                ) : status ? (
                  <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#81b64c' }}>{status}</div>
                    {mode === 'self' ? (
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#9b9892' }}>🪞 Custom Pass & Play Match</div>
                    ) : (mode === 'bot' && !shadowBotMatch) ? (
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#9b9892' }}>🤖 Unrated Bot Match (Elo unchanged)</div>
                    ) : eloChange !== null && (
                      <div style={{ fontSize: 14, fontWeight: 800, color: eloChange >= 0 ? '#81b64c' : '#ff6b6b', fontFamily: 'monospace' }}>
                        New Rating: {activeTcRating} ({eloChange >= 0 ? `+${eloChange}` : eloChange})
                      </div>
                    )}
                    <button onClick={startGameReview} style={{ width: '100%', padding: '12px 16px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 800, cursor: 'pointer' }}>🔍 Analyze Game</button>
                    {((mode === 'online' && !shadowBotMatch) || (mode === 'bot' && !shadowBotMatch)) && rematchState !== 'unavailable' && (
                      rematchState === 'received' ? (
                        <button onClick={handleAcceptRematch} style={{ width: '100%', padding: '11px 16px', background: '#f7c631', color: '#1f1e1b', border: 'none', borderRadius: 6, fontWeight: 900, cursor: 'pointer' }}>✅ Accept Opponent's Rematch!</button>
                      ) : (
                        <button onClick={handleRequestRematch} disabled={rematchState === 'sent'} style={{ width: '100%', padding: '11px 16px', background: rematchState === 'sent' ? '#3d3b37' : '#302e2b', color: rematchState === 'sent' ? '#f7c631' : '#fff', border: '1px solid #81b64c', borderRadius: 6, fontWeight: 800, cursor: rematchState === 'sent' ? 'default' : 'pointer' }}>
                          {rematchState === 'sent' ? '⏳ Rematch Offer Sent...' : '🔁 Rematch'}
                        </button>
                      )
                    )}
                    {activeTournamentId && <button onClick={() => { setShadowBotMatch(false); setScreen('lobby'); setShowTournaments(true); }} style={{ width: '100%', padding: '11px 16px', background: '#f7c631', color: '#1f1e1b', border: 'none', borderRadius: 6, fontWeight: 900, cursor: 'pointer' }}>🏟️ Back to Arena Standings</button>}
                    <button onClick={() => { setActiveTournamentId(null); setShadowBotMatch(false); setScreen('lobby'); }} style={{ width: '100%', padding: '11px 16px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 800, cursor: 'pointer' }}>Back to Lobby</button>
                  </div>
                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {mode === 'online' && !shadowBotMatch && moves.length > 0 && (
                      drawOfferState === 'received' ? (
                        <div style={{ background: '#2d2b27', border: '1px solid #f7c631', borderRadius: 6, padding: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#f7c631' }}>½ Opponent offers a draw</span>
                          <div style={{ display: 'flex', gap: 5 }}>
                            <button onClick={() => handleRespondDraw(true)} style={{ background: '#81b64c', color: '#fff', border: 'none', borderRadius: 5, padding: '5px 9px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>Accept</button>
                            <button onClick={() => handleRespondDraw(false)} style={{ background: '#ca3431', color: '#fff', border: 'none', borderRadius: 5, padding: '5px 9px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>Decline</button>
                          </div>
                        </div>
                      ) : (
                        <button onClick={handleOfferDraw} disabled={drawOfferState === 'sent'} style={{ width: '100%', padding: '9px 14px', background: '#302e2b', color: drawOfferState === 'sent' ? '#f7c631' : drawOfferState === 'declined' ? '#ff6b6b' : '#dcdad5', border: '1px solid #45423d', borderRadius: 6, fontWeight: 800, fontSize: 13, cursor: drawOfferState === 'sent' ? 'default' : 'pointer' }}>
                          {drawOfferState === 'sent' ? '⏳ Draw Offer Sent...' : drawOfferState === 'declined' ? '✕ Draw Offer Declined' : '½ Offer Draw'}
                        </button>
                      )
                    )}
                    <button onClick={handleResign} style={{ width: '100%', padding: '10px 16px', background: moves.length === 0 ? '#302e2b' : '#3b2424', color: moves.length === 0 ? '#dcdad5' : '#ff6b6b', border: `1px solid ${moves.length === 0 ? '#45423d' : '#ca3431'}`, borderRadius: 6, fontWeight: 800, cursor: 'pointer' }}>
                    {mode === 'spectate' ? ('👁️ Leave Spectating (' + spectatorCount + ' watching)') : moves.length === 0 ? '🚫 Abort Game (No Rating Change)' : '🏳️ Resign Match'}
                  </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        </main>
      </div>
      <footer style={{ position: 'relative', zIndex: 2, background: '#1f1e1b', borderTop: '1px solid #1a1917', padding: '10px 18px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, fontSize: 12, color: '#9b9892' }}>
        <span>♞ ChessArena</span>
        <a href="/privacy.html" target="_blank" rel="noreferrer" style={{ color: '#81b64c', textDecoration: 'none', fontWeight: 700 }}>Privacy Policy</a>
        <span>•</span>
        <a href="/terms.html" target="_blank" rel="noreferrer" style={{ color: '#81b64c', textDecoration: 'none', fontWeight: 700 }}>Terms of Service</a>
      </footer>
    </div>
  );
}
