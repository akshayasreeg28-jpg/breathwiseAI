import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BookOpen,
  Bot,
  CalendarClock,
  Compass,
  Home,
  Leaf,
  LogIn,
  LogOut,
  Menu,
  TrainFront,
  Users,
  Wind,
  X,
} from 'lucide-react';
import {
  auth,
  createCommunityReport,
  deleteCommunityReport,
  loadCommunityLeaderboard,
  loadCommunityReports,
  loadImpactLogsFromCloud,
  loadIndoorProgressFromCloud,
  loadRoutinesFromCloud,
  loadUserProfile,
  saveImpactLogToCloud,
  saveIndoorProgressToCloud,
  saveRoutineToCloud,
  saveUserProfile,
  signInWithGoogle,
  signOutUser,
  upsertCommunityProfile,
} from './firebase';
import { useToast } from './components/Toast';
import { WelcomeOnboardingPage } from './pages/WelcomeOnboardingPage';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { BreatheBotPage } from './pages/BreatheBotPage';
import { RoutineGeneratorPage } from './pages/RoutineGeneratorPage';
import { IndoorLabPage } from './pages/IndoorLabPage';
import { MobilityPlannerPage } from './pages/MobilityPlannerPage';
import { ImpactDashboardPage } from './pages/ImpactDashboardPage';
import { CommunityHubPage } from './pages/CommunityHubPage';
import { EducationCenterPage } from './pages/EducationCenterPage';
import type {
  AqiStandard,
  CommandInsightResponse,
  CommunityProfile,
  CommunityReport,
  DailyRoutine,
  EnvironmentData,
  ImpactLog,
  NavPage,
  UserProfile,
} from './types';

const DEFAULT_PROFILE: UserProfile = {
  userId: 'preview-household',
  displayName: 'Guest Household',
  city: 'New Delhi',
  area: 'Connaught Place',
  pinCode: '110001',
  countryCode: 'IN',
  lat: 28.6315,
  lon: 77.2167,
  familyCount: 3,
  hasChildren: true,
  hasElderly: true,
  hasOutdoorWorkers: false,
  hasPets: false,
  lifestyle: 'Working professional',
  primaryTransport: 'Public transport',
  homeType: 'Apartment',
  hasVentilation: true,
  hasAirPurifier: false,
  hasIndoorPlants: true,
  preferences: ['Health protection', 'Reduced vehicle emissions'],
  alertThreshold: 150,
  onboardingCompleted: false,
};

function createStarterRoutine(city: string, aqi: number): DailyRoutine {
  const isUnhealthy = aqi > 200;
  return {
    dateKey: new Date().toISOString().slice(0, 10),
    city,
    aqiAtGeneration: aqi,
    items: [
      {
        id: 'slot-morning',
        time: '06:30 AM',
        title: 'Morning Preparation',
        category: 'Morning',
        actions: [
          `Check ${city} morning AQI before outdoor exercise.`,
          isUnhealthy
            ? 'Replace outdoor jogging with indoor stretching or mobility.'
            : 'Take a gentle walk in tree-lined inner lanes.',
        ],
        aiReason: 'Cold morning air often traps particulates near street level.',
        exposureRisk: isUnhealthy ? 'High' : 'Moderate',
        ecoBenefit: 'Encourages mindful energy-free morning exercise.',
        completed: false,
      },
      {
        id: 'slot-commute',
        time: '08:00 AM',
        title: 'Low-Emission Commute',
        category: 'Commute',
        actions: [
          'Choose metro, bus, or carpool where practical.',
          isUnhealthy ? 'Wear a properly fitted N95 respirator outdoors.' : 'Carry reusable water bottle and tote bag.',
        ],
        aiReason: 'Public transit lowers per-passenger tailpipe exhaust during peak traffic.',
        exposureRisk: isUnhealthy ? 'Moderate' : 'Low',
        ecoBenefit: 'Avoids ~1.3–2.0 kg CO₂ on a typical urban commute.',
        completed: false,
      },
      {
        id: 'slot-indoor',
        time: '12:00 PM',
        title: 'Midday Indoor Air Care',
        category: 'Indoor',
        actions: [
          'Run kitchen exhaust ventilation while preparing lunch.',
          'Wet-mop dusty entryways rather than dry sweeping.',
        ],
        aiReason: 'Cooking fumes and settled dust are major controllable indoor PM2.5 sources.',
        exposureRisk: 'Low',
        ecoBenefit: 'Zero-cost actions that improve household respiratory comfort.',
        completed: false,
      },
      {
        id: 'slot-evening',
        time: '05:00 PM',
        title: 'Evening Air Check',
        category: 'Evening',
        actions: [
          'Re-check local AQI before children’s outdoor play.',
          isUnhealthy ? 'Keep windows closed and host indoor family reading/games.' : 'Open opposite windows briefly if AQI is Satisfactory.',
        ],
        aiReason: 'Evening rush-hour emissions and falling temperatures can elevate PM2.5.',
        exposureRisk: isUnhealthy ? 'High' : 'Low',
        ecoBenefit: 'Reduces unnecessary AC/heating load when natural ventilation is safe.',
        completed: false,
      },
      {
        id: 'slot-night',
        time: '08:00 PM',
        title: 'Sustainable Evening Wind-Down',
        category: 'Sustainable',
        actions: [
          'Switch off standby appliances and set AC to 25°C.',
          'Review tomorrow’s air quality forecast.',
        ],
        aiReason: 'Lower electricity demand reduces fossil-fuel power generation.',
        exposureRisk: 'Low',
        ecoBenefit: 'Saves ~1.5–2.1 kg CO₂ equivalent per evening.',
        completed: false,
      },
    ],
  };
}

const DEMO_LEADERBOARD: CommunityProfile[] = [
  {
    userId: 'demo-1',
    displayName: 'Ananya R.',
    city: 'Bengaluru',
    badge: 'Community Champion',
    sustainableActions: 18,
    lowEmissionJourneys: 14,
    co2AvoidedKg: 26.4,
    joinedChallenges: ['public-transport-7d'],
    isDemo: true,
  },
  {
    userId: 'demo-2',
    displayName: 'Rohan & Family',
    city: 'New Delhi',
    badge: 'Sustainable Household',
    sustainableActions: 11,
    lowEmissionJourneys: 7,
    co2AvoidedKg: 17.8,
    joinedChallenges: ['no-idling-campaign', 'cleaner-cooking'],
    isDemo: true,
  },
  {
    userId: 'demo-3',
    displayName: 'Meera K.',
    city: 'Chennai',
    badge: 'Clean Air Contributor',
    sustainableActions: 6,
    lowEmissionJourneys: 5,
    co2AvoidedKg: 9.2,
    joinedChallenges: ['walk-cycle-challenge'],
    isDemo: true,
  },
];

const DEMO_REPORTS: CommunityReport[] = [
  {
    id: 'demo-rep-1',
    userId: 'demo-1',
    authorName: 'Community Observer',
    category: 'road_dust',
    description: 'Unpaved road shoulder kicking up dry dust during afternoon traffic.',
    city: 'New Delhi',
    area: 'Outer Ring Road Service Lane',
    latitude: 28.634,
    longitude: 77.224,
    reportedAt: '2026-11-27 09:30',
    isDemo: true,
  },
];

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: typeof Home }> = [
  { id: 'welcome', label: 'Welcome', icon: Compass },
  { id: 'command', label: 'Command Center', icon: Activity },
  { id: 'breathebot', label: 'BreatheBot AI', icon: Bot },
  { id: 'routine', label: 'Daily Routine', icon: CalendarClock },
  { id: 'indoor', label: 'Indoor Air Lab', icon: Home },
  { id: 'mobility', label: 'Mobility Planner', icon: TrainFront },
  { id: 'impact', label: 'My Impact', icon: Leaf },
  { id: 'community', label: 'Community Hub', icon: Users },
  { id: 'education', label: 'Education', icon: BookOpen },
];

export default function App() {
  const { showToast } = useToast();
  const [activePage, setActivePage] = useState<NavPage>('welcome');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [env, setEnv] = useState<EnvironmentData | null>(null);
  const [loadingEnv, setLoadingEnv] = useState(false);
  const [insight, setInsight] = useState<CommandInsightResponse | null>(null);
  const [loadingInsight, setLoadingInsight] = useState(false);

  const [todayRoutine, setTodayRoutine] = useState<DailyRoutine>(() =>
    createStarterRoutine(DEFAULT_PROFILE.city, 180)
  );
  const [yesterdayRoutine, setYesterdayRoutine] = useState<DailyRoutine | null>(null);

  const [indoorCompletedIds, setIndoorCompletedIds] = useState<string[]>(['exhaust-cooking']);
  const [roomSizeSqFt, setRoomSizeSqFt] = useState(180);
  const [filterLastChanged, setFilterLastChanged] = useState('2026-09-15');

  const [impactLogs, setImpactLogs] = useState<ImpactLog[]>([]);
  const [joinedChallenges, setJoinedChallenges] = useState<string[]>(['public-transport-7d']);
  const [reports, setReports] = useState<CommunityReport[]>(DEMO_REPORTS);
  const [leaderboard, setLeaderboard] = useState<CommunityProfile[]>(DEMO_LEADERBOARD);

  // Fetch environmental readings for current profile coordinates
  const loadEnvironment = useCallback(
    async (prof: UserProfile, preferredStandard?: AqiStandard) => {
      setLoadingEnv(true);
      try {
        const params = new URLSearchParams({
          lat: String(prof.lat),
          lon: String(prof.lon),
          city: prof.city,
          country: prof.countryCode,
          threshold: String(prof.alertThreshold || 150),
        });
        if (preferredStandard) params.set('standard', preferredStandard);

        const res = await fetch(`/api/environment?${params.toString()}`);
        const data = (await res.json()) as EnvironmentData;
        setEnv(data);
        return data;
      } catch {
        setEnv(null);
        return null;
      } finally {
        setLoadingEnv(false);
      }
    },
    []
  );

  const fetchCommandInsight = useCallback(async (prof: UserProfile, envData: EnvironmentData) => {
    setLoadingInsight(true);
    try {
      const res = await fetch('/api/ai/command-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: prof, env: envData }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as CommandInsightResponse;
      setInsight(data);
    } catch {
      // Keep graceful UI fallback
    } finally {
      setLoadingInsight(false);
    }
  }, []);

  // Auth & Cloud Hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);

      if (user) {
        try {
          const cloudProfile = await loadUserProfile(user.uid);
          const resolvedProfile: UserProfile = cloudProfile
            ? { ...DEFAULT_PROFILE, ...cloudProfile, userId: user.uid }
            : {
                ...DEFAULT_PROFILE,
                userId: user.uid,
                displayName: user.displayName || 'Household Member',
                email: user.email || '',
              };

          if (!cloudProfile) {
            await saveUserProfile(resolvedProfile);
          }
          setProfile(resolvedProfile);

          const [routines, indoor, logs, cloudReports, cloudBoard] = await Promise.all([
            loadRoutinesFromCloud(user.uid).catch(() => []),
            loadIndoorProgressFromCloud(user.uid).catch(() => null),
            loadImpactLogsFromCloud(user.uid).catch(() => []),
            loadCommunityReports().catch(() => []),
            loadCommunityLeaderboard().catch(() => []),
          ]);

          const todayKey = new Date().toISOString().slice(0, 10);
          const todayMatch = routines.find((r) => r.dateKey === todayKey);
          const prevMatch = routines.find((r) => r.dateKey !== todayKey) || null;
          if (todayMatch) setTodayRoutine(todayMatch);
          if (prevMatch) setYesterdayRoutine(prevMatch);

          if (indoor) {
            setIndoorCompletedIds(indoor.completedActionIds);
            setRoomSizeSqFt(indoor.roomSizeSqFt);
            setFilterLastChanged(indoor.filterLastChanged);
          }

          setImpactLogs(logs);
          if (cloudReports.length > 0) {
            setReports([...cloudReports, ...DEMO_REPORTS]);
          }
          if (cloudBoard.length > 0) {
            const merged = [...cloudBoard, ...DEMO_LEADERBOARD].slice(0, 10);
            setLeaderboard(merged);
            const mine = cloudBoard.find((b) => b.userId === user.uid);
            if (mine?.joinedChallenges) setJoinedChallenges(mine.joinedChallenges);
          }

          const envData = await loadEnvironment(resolvedProfile);
          if (envData) void fetchCommandInsight(resolvedProfile, envData);
        } catch (err) {
          console.error('Cloud hydration error:', err);
        }
      } else {
        const envData = await loadEnvironment(DEFAULT_PROFILE);
        if (envData) void fetchCommandInsight(DEFAULT_PROFILE, envData);
      }
    });

    return () => unsub();
  }, [loadEnvironment, fetchCommandInsight]);

  const handleSaveProfile = async (updated: UserProfile) => {
    const withUid = authUser
      ? {
          ...updated,
          userId: authUser.uid,
          displayName: updated.displayName || authUser.displayName || 'Household Member',
          email: authUser.email || updated.email || '',
        }
      : updated;
    setProfile(withUid);

    if (authUser) {
      await saveUserProfile(withUid);
    }
    const envData = await loadEnvironment(withUid);
    if (envData) void fetchCommandInsight(withUid, envData);
  };

  const handleSelectLocation = async (loc: {
    city: string;
    area: string;
    pinCode: string;
    countryCode: string;
    lat: number;
    lon: number;
  }) => {
    const updated = { ...profile, ...loc };
    await handleSaveProfile(updated);
  };

  const handleUpdateAlertThreshold = async (threshold: number) => {
    const updated = { ...profile, alertThreshold: threshold };
    await handleSaveProfile(updated);
  };

  const handleUpdateRoutine = async (routine: DailyRoutine) => {
    setTodayRoutine(routine);
    if (authUser) {
      await saveRoutineToCloud(authUser.uid, routine);
    }
  };

  const handleSaveIndoor = async (ids: string[], roomSq: number, filterDate: string) => {
    setIndoorCompletedIds(ids);
    setRoomSizeSqFt(roomSq);
    setFilterLastChanged(filterDate);
    if (authUser) {
      await saveIndoorProgressToCloud(authUser.uid, ids, roomSq, filterDate);
    }
  };

  const syncCommunityProfile = async (
    nextLogs: ImpactLog[],
    nextIndoorCount: number,
    nextChallenges: string[]
  ) => {
    if (!authUser) return;
    const totalActions = nextLogs.length + nextIndoorCount;
    const totalJourneys = nextLogs.filter((l) => l.category === 'mobility').length;
    const totalCo2 = nextLogs.reduce((s, l) => s + l.co2AvoidedKg, 0);
    const badge =
      totalActions >= 12
        ? 'Community Champion'
        : totalActions >= 5
        ? 'Sustainable Household'
        : 'Clean Air Contributor';

    const myEntry: CommunityProfile = {
      userId: authUser.uid,
      displayName: profile.displayName || authUser.displayName || 'Clean Air Neighbor',
      city: profile.city,
      badge,
      sustainableActions: totalActions,
      lowEmissionJourneys: totalJourneys,
      co2AvoidedKg: Number(totalCo2.toFixed(2)),
      joinedChallenges: nextChallenges,
    };

    await upsertCommunityProfile(myEntry);
    setLeaderboard((prev) => {
      const others = prev.filter((p) => p.userId !== authUser.uid);
      return [myEntry, ...others].sort((a, b) => b.co2AvoidedKg - a.co2AvoidedKg);
    });
  };

  const handleLogImpact = async (log: ImpactLog) => {
    const nextLogs = [log, ...impactLogs];
    setImpactLogs(nextLogs);
    if (authUser) {
      await saveImpactLogToCloud(authUser.uid, log);
      await syncCommunityProfile(nextLogs, indoorCompletedIds.length, joinedChallenges);
    }
  };

  const handleToggleChallenge = async (challengeId: string) => {
    const exists = joinedChallenges.includes(challengeId);
    const next = exists
      ? joinedChallenges.filter((id) => id !== challengeId)
      : [...joinedChallenges, challengeId];
    setJoinedChallenges(next);
    if (authUser) {
      await syncCommunityProfile(impactLogs, indoorCompletedIds.length, next);
    }
    showToast(exists ? 'Left challenge.' : 'Joined community challenge!', 'success');
  };

  const handleSubmitReport = async (report: CommunityReport) => {
    if (!authUser) {
      setReports((prev) => [report, ...prev]);
      showToast('Observation added in preview mode. Sign in with Google to save to community cloud.', 'info');
      return;
    }
    await createCommunityReport({ ...report, userId: authUser.uid });
    setReports((prev) => [report, ...prev]);
  };

  const handleDeleteReport = async (reportId: string) => {
    if (authUser) {
      await deleteCommunityReport(reportId);
    }
    setReports((prev) => prev.filter((r) => r.id !== reportId));
    showToast('Observation removed.', 'info');
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in with Google. Your household data syncs to Cloud Firestore.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in cancelled or failed.', 'info');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setProfile(DEFAULT_PROFILE);
    showToast('Signed out.', 'info');
  };

  const userCo2Kg = impactLogs.reduce((s, l) => s + l.co2AvoidedKg, 0);

  return (
    <div className="min-h-screen bg-[#F5F8F6] text-[#202B27] flex flex-col md:flex-row">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-[#164E3B]/10 z-20">
        <div className="px-5 py-5 border-b border-[#164E3B]/10 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#164E3B] text-white flex items-center justify-center shrink-0">
            <Wind className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-lg text-[#164E3B] whitespace-nowrap">
            BreatheWise AI
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#164E3B] text-white'
                    : 'text-[#5A6B64] hover:text-[#202B27] hover:bg-[#F5F8F6]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Account & Live Location Summary */}
        <div className="p-4 border-t border-[#164E3B]/10 space-y-3">
          <div className="text-xs text-[#5A6B64]">
            <div className="font-semibold text-[#202B27] truncate">{profile.city}</div>
            <div className="font-mono-data mt-0.5">
              {env && !env.unavailable ? `AQI ${env.aqi} · ${env.category}` : 'Air feed checking'}
            </div>
          </div>

          {authReady && authUser ? (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#164E3B]/10">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#202B27] truncate">
                  {authUser.displayName || 'Signed In'}
                </div>
                <div className="text-[11px] text-[#5A6B64] truncate">Cloud Sync Active</div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="p-2 rounded-lg text-[#5A6B64] hover:text-[#E76F51] hover:bg-[#F5F8F6] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[#B9E4CD]/45 text-[#164E3B] text-xs font-semibold hover:bg-[#B9E4CD]/70 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#164E3B]/10 px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActivePage('welcome')}
          className="flex items-center gap-2 font-display font-bold text-base text-[#164E3B] whitespace-nowrap cursor-pointer"
        >
          <Wind className="w-4 h-4" />
          BreatheWise AI
        </button>

        <div className="flex items-center gap-2">
          {!authUser && (
            <button
              type="button"
              onClick={handleSignIn}
              className="px-3 py-1.5 rounded-lg bg-[#164E3B] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Sign in
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            className="p-2 rounded-lg border border-[#164E3B]/15 text-[#202B27] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Slide-Down Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-[#164E3B]/10 px-4 py-3 grid grid-cols-2 gap-1.5 z-20">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActivePage(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium cursor-pointer ${
                  active ? 'bg-[#164E3B] text-white' : 'bg-[#F5F8F6] text-[#202B27]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Desktop Workspace Top Bar */}
        <header className="hidden md:flex items-center justify-between gap-8 px-8 py-4 bg-white/80 backdrop-blur border-b border-[#164E3B]/10 sticky top-0 z-10">
          <div className="text-sm font-medium text-[#5A6B64] whitespace-nowrap">
            {NAV_ITEMS.find((n) => n.id === activePage)?.label} ·{' '}
            <span className="text-[#202B27]">{profile.city}</span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="text-xs font-mono-data text-[#164E3B] whitespace-nowrap">
              {env && !env.unavailable ? `AQI ${env.aqi} (${env.category})` : 'Checking air quality'}
            </span>
            <button
              type="button"
              onClick={() => setActivePage('breathebot')}
              className="px-4 py-2 rounded-xl bg-[#164E3B] text-white text-xs font-semibold hover:bg-[#123F30] transition-colors whitespace-nowrap cursor-pointer"
            >
              Ask BreatheBot
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 md:pb-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activePage === 'welcome' && (
                <WelcomeOnboardingPage
                  profile={profile}
                  onSaveProfile={handleSaveProfile}
                  onNavigate={setActivePage}
                />
              )}
              {activePage === 'command' && (
                <CommandCenterPage
                  profile={profile}
                  env={env}
                  loadingEnv={loadingEnv}
                  insight={insight}
                  loadingInsight={loadingInsight}
                  impactLogs={impactLogs}
                  onRefreshEnv={async (std) => {
                    const updated = await loadEnvironment(profile, std);
                    if (updated) void fetchCommandInsight(profile, updated);
                  }}
                  onSelectLocation={handleSelectLocation}
                  onUpdateAlertThreshold={handleUpdateAlertThreshold}
                  onRefreshInsight={async () => {
                    if (env) await fetchCommandInsight(profile, env);
                  }}
                  onNavigate={setActivePage}
                />
              )}
              {activePage === 'breathebot' && <BreatheBotPage profile={profile} env={env} />}
              {activePage === 'routine' && (
                <RoutineGeneratorPage
                  profile={profile}
                  env={env}
                  todayRoutine={todayRoutine}
                  yesterdayRoutine={yesterdayRoutine}
                  onUpdateTodayRoutine={handleUpdateRoutine}
                />
              )}
              {activePage === 'indoor' && (
                <IndoorLabPage
                  profile={profile}
                  env={env}
                  completedIds={indoorCompletedIds}
                  roomSizeSqFt={roomSizeSqFt}
                  filterLastChanged={filterLastChanged}
                  onSaveIndoorState={handleSaveIndoor}
                />
              )}
              {activePage === 'mobility' && (
                <MobilityPlannerPage profile={profile} env={env} onLogImpact={handleLogImpact} />
              )}
              {activePage === 'impact' && (
                <ImpactDashboardPage
                  profile={profile}
                  impactLogs={impactLogs}
                  indoorCompletedCount={indoorCompletedIds.length}
                  onLogImpact={handleLogImpact}
                />
              )}
              {activePage === 'community' && (
                <CommunityHubPage
                  profile={profile}
                  currentUid={authUser?.uid || null}
                  isSignedIn={Boolean(authUser)}
                  joinedChallengeIds={joinedChallenges}
                  onToggleChallenge={handleToggleChallenge}
                  reports={reports}
                  onSubmitReport={handleSubmitReport}
                  onDeleteReport={handleDeleteReport}
                  leaderboard={leaderboard}
                  userCo2Kg={userCo2Kg}
                  userActionsCount={impactLogs.length + indoorCompletedIds.length}
                />
              )}
              {activePage === 'education' && <EducationCenterPage profile={profile} env={env} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Quick Bar (<= 15% mobile height) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-[#164E3B]/10 grid grid-cols-5 z-30"
      >
        {[
          { id: 'command' as NavPage, label: 'Air', icon: Activity },
          { id: 'breathebot' as NavPage, label: 'Bot', icon: Bot },
          { id: 'routine' as NavPage, label: 'Routine', icon: CalendarClock },
          { id: 'indoor' as NavPage, label: 'Indoor', icon: Home },
          { id: 'impact' as NavPage, label: 'Impact', icon: Leaf },
        ].map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePage(item.id)}
              className={`py-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#164E3B] font-semibold' : 'text-[#5A6B64]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
