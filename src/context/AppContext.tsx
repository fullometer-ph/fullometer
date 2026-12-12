import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  extractFirebaseAuthCode,
  mapFirebaseAuthError,
  signInWithGooglePopup,
  signInWithEmail,
  signUpWithEmail,
  resendVerificationEmail,
  requestPasswordReset,
  updateFirebaseDisplayName,
  startPhoneOtpSignIn,
  normalizePhPhoneNumber,
  signOutFirebase,
  ConfirmationResult,
  FirebaseUser,
} from '../firebase';
import {
  User,
  UserRole,
  ApprovalStatus,
  PortalAccessRequest,
  ToastNotification,
  ToastVariant,
  Terminal,
  Transport_Coop,
  Route,
  Vehicle,
  Queue_Entry,
  Occupancy_Report,
  Ad_Campaign,
  OccupancyStatus,
  SmsMessage,
  RouteQueueComposite,
  SimulationPreset,
  AuthSession,
  TrafficSimulationMode,
  TrafficApiStatus,
  RouteLiveTrafficSummary,
  TrafficHotspotLive,
  TrafficSegmentTelemetry,
  TrafficSnapshot,
  ActiveRideSession,
} from '../types';
import {
  INITIAL_TERMINALS,
  INITIAL_COOPS,
  INITIAL_USERS,
  INITIAL_ROUTES,
  INITIAL_VEHICLES,
  INITIAL_QUEUES,
  INITIAL_REPORTS,
  INITIAL_ADS,
} from '../data/mockData';
import { ROLE_ACCOUNTS_META, DEMO_VALID_PINS } from '../data/roleAccounts';
import { calculateHaversineDistanceMeters } from '../utils/etaCalculator';
import { persistOfflineCorridorStops } from '../utils/offlineCorridorCache';
import {
  DAILY_POINTS_CAP,
  POINTS_PER_VALID_REPORT,
  REPORT_COOLDOWN_MS,
  computeQueueConsensus,
  computeReportWeight,
  detectReportAnomaly,
} from '../utils/trustConsensus';
import {
  MAX_RIDE_DURATION_MS,
  RIDE_UPDATE_COOLDOWN_MS,
  checkMovementConsistency,
  evaluateCorridorProximity,
} from '../utils/rideMatching';
import {
  TRAFFIC_SNAPSHOT_INTERVAL_MS,
  computeHotspotsLive,
  computeTrafficSegments,
  getTrafficMultiplierForModeAndScore,
  loadTrafficSnapshots,
  saveTrafficSnapshots,
} from '../utils/trafficEngine';

import { AppLanguage } from '../utils/i18n';

const PITCH_MODE_STORAGE_KEY = 'fullometer_pitch_mode_v1';
const DEMO_SESSION_STORAGE_KEY = 'fullometer_demo_session_v1';
const FAV_ROUTES_STORAGE_KEY = 'fullometer_fav_routes_v1';
const FAV_STOPS_STORAGE_KEY = 'fullometer_fav_stops_v1';
const ACTIVE_RIDE_STORAGE_KEY = 'fullometer_active_ride_v1';
const LANG_STORAGE_KEY = 'fullometer_lang_v1';
const THEME_STORAGE_KEY = 'fullometer_theme_v1';

const BOOTSTRAPPED_ADMIN_EMAIL = 'pamadiaaa1@gmail.com';

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadSavedDemoSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && parsed.isDemoMode && parsed.approvedRole) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function getAppRootPathname(): string {
  if (typeof window === 'undefined') return '/';
  const pathname = window.location.pathname || '/';
  if (pathname.endsWith('/portal/login')) {
    return pathname.slice(0, -'portal/login'.length) || '/';
  }
  if (pathname.endsWith('/portal/login/')) {
    return pathname.slice(0, -'portal/login/'.length) || '/';
  }
  return pathname.endsWith('/') ? pathname : `${pathname}/`;
}

function getAppBasePath(): string {
  const base = import.meta.env.BASE_URL || '/';
  if (base === './' || base === '.') {
    return getAppRootPathname();
  }
  return base.endsWith('/') ? base : `${base}/`;
}

function getPathFromLocation(): '/' | '/portal/login' {
  if (typeof window === 'undefined') return '/';
  const base = getAppBasePath();
  const pathname = window.location.pathname;
  const relativePath =
    base !== '/' && pathname.startsWith(base) ? `/${pathname.slice(base.length)}` : pathname;
  const search = new URLSearchParams(window.location.search);
  const hash = window.location.hash;
  if (
    relativePath.startsWith('/portal/login') ||
    pathname.endsWith('/portal/login') ||
    pathname.endsWith('/portal/login/') ||
    search.get('portal') === 'login' ||
    hash.includes('portal/login')
  ) {
    return '/portal/login';
  }
  return '/';
}

function timestampToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date })?.toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

interface AppContextType {
  // Auth Readiness & Real Firebase Authentication
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  currentUser: User;
  authSession: AuthSession | null;
  portalAccessRequest: PortalAccessRequest | null;
  pendingPortalRequests: PortalAccessRequest[];
  pitchModeEnabled: boolean;
  setPitchModeEnabled: (enabled: boolean) => void;
  devBypassEnabled: boolean;
  setDevBypassEnabled: (enabled: boolean) => void;
  isLoginModalOpen: boolean;
  loginModalRole: UserRole;
  openLoginModal: (preferredRole?: UserRole) => void;
  closeLoginModal: () => void;
  isSettingsModalOpen: boolean;
  openSettingsModal: () => void;
  closeSettingsModal: () => void;
  isAuthenticatedForRole: (role: UserRole) => boolean;
  requestRoleSwitch: (role: UserRole) => void;

  // Real Auth Methods
  signInWithGoogle: (
    requestedStaffRole?: Exclude<UserRole, 'Commuter'>
  ) => Promise<{ success: boolean; message: string; pendingApproval?: boolean; errorCode?: string }>;
  signInWithEmailPassword: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; message: string; errorCode?: string }>;
  registerWithEmailPassword: (params: {
    email: string;
    password: string;
    fullName: string;
  }) => Promise<{ success: boolean; message: string; errorCode?: string }>;
  sendVerificationEmailAction: () => Promise<{ success: boolean; message: string; errorCode?: string }>;
  sendPasswordResetAction: (email: string) => Promise<{ success: boolean; message: string; errorCode?: string }>;
  sendDispatcherOtp: (
    phoneNumber: string,
    recaptchaContainerId: string
  ) => Promise<{ success: boolean; confirmation?: ConfirmationResult; message: string; errorCode?: string }>;
  verifyDispatcherOtp: (params: {
    confirmation: ConfirmationResult;
    code: string;
    fullName?: string;
    assignedTerminalId?: string;
  }) => Promise<{ success: boolean; message: string; errorCode?: string }>;
  submitPortalAccessRequest: (params: {
    requestedRole: Exclude<UserRole, 'Commuter'>;
    organization: string;
    assignedTerminalId: string;
    notes?: string;
    applicantName?: string;
  }) => Promise<{ success: boolean; message: string }>;
  reviewPortalAccessRequest: (
    uid: string,
    decision: 'approved' | 'rejected',
    assignedTerminalId?: string
  ) => Promise<{ success: boolean; message: string }>;
  updateProfileDisplayName: (displayName: string) => Promise<{ success: boolean; message: string }>;

  // Legacy / Pitch Mode Demo helpers
  signInWithCredentials: (
    role: UserRole,
    identifier: string,
    secret: string
  ) => { success: boolean; message: string };
  quickDemoSignIn: (role: UserRole) => void;
  signOut: () => Promise<void>;
  switchRole: (role: UserRole) => void;

  // Navigation & Routing (/ vs /portal/login)
  currentPath: '/' | '/portal/login';
  portalPreferredRole: Exclude<UserRole, 'Commuter'>;
  navigateTo: (path: '/' | '/portal/login', preferredRole?: Exclude<UserRole, 'Commuter'>) => void;

  // Global Toast & Haptics + Loading & Search
  toasts: ToastNotification[];
  pushToast: (message: string, variant?: ToastVariant, title?: string) => void;
  dismissToast: (id: string) => void;
  triggerHaptic: (durationMs?: number) => void;
  isHydratingRoutes: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  isSearchSheetOpen: boolean;
  setIsSearchSheetOpen: (open: boolean) => void;
  isQuickReportSheetOpen: boolean;
  setIsQuickReportSheetOpen: (open: boolean) => void;

  // Terminal & Favorites
  selectedTerminalId: string;
  setSelectedTerminalId: (id: string) => void;
  activeTerminal: Terminal;
  favoriteRouteIds: string[];
  toggleFavoriteRoute: (routeId: string) => void;
  favoriteStopIds: string[];
  toggleFavoriteStop: (stopId: string) => void;

  // Master Data
  terminals: Terminal[];
  coops: Transport_Coop[];
  routes: Route[];
  vehicles: Vehicle[];
  queues: Queue_Entry[];
  reports: Occupancy_Report[];
  ads: Ad_Campaign[];
  smsMessages: SmsMessage[];

  // Commuter Features
  userLatLong: { lat: number; lng: number };
  setUserLatLong: (pos: { lat: number; lng: number }) => void;
  locationSource: 'simulated' | 'gps' | 'preset';
  locationLabel: string;
  isLocatingGps: boolean;
  gpsError: string | null;
  currentTimeMs: number;
  requestLiveGps: () => void;
  setPresetLocation: (lat: number, lng: number, label: string) => void;
  isSimulatedInTerminal: boolean;
  setIsSimulatedInTerminal: (val: boolean) => void;
  distanceToTerminalMeters: number;
  isInsideTerminalGeofence: boolean;
  rateLimitMap: Record<string, number>;
  dailyPointsEarned: number;
  dailyPointsCap: number;
  submitOccupancyReport: (
    routeId: string,
    occupancy: OccupancyStatus,
    passengerCount?: number
  ) => { success: boolean; message: string; isAnomaly?: boolean; pointsAwarded?: number; requiresAuth?: boolean };
  submitVehicleOccupancyReport: (params: {
    queueId: string;
    occupancy: OccupancyStatus;
    passengerCount?: number;
    fromActiveRide?: boolean;
  }) => { success: boolean; message: string; isAnomaly?: boolean; pointsAwarded?: number; requiresAuth?: boolean };
  activeRide: ActiveRideSession | null;
  rideReleaseNotice: string | null;
  dismissRideReleaseNotice: () => void;
  boardVehicle: (queueId: string) => { success: boolean; message: string };
  endRide: (reason?: 'manual' | 'left_route' | 'vehicle_completed' | 'expired') => void;
  submitActiveRideOccupancy: (
    occupancy: OccupancyStatus,
    passengerCount?: number
  ) => { success: boolean; message: string; isAnomaly?: boolean; pointsAwarded?: number; requiresAuth?: boolean };
  setSimulatedTrustScore: (score: number) => void;
  flagInaccurateReport: (reportId?: string) => { success: boolean; message: string };
  simulateTripperReport: (routeId?: string) => { success: boolean; message: string };

  // Dispatcher Features
  activeBayNumber: number;
  setActiveBayNumber: (bay: number) => void;
  isEmergencyPaused: boolean;
  toggleEmergencyPause: () => void;
  setBayOccupancy: (queueId: string, status: OccupancyStatus) => void;
  adjustPassengerCount: (queueId: string, delta: number) => void;
  callVehicleToBay: (queueId: string) => void;
  dispatchVehicle: (queueId: string) => void;
  addNewVehicleToQueue: (routeId: string, vehicleId: string, bayNumber: number) => void;

  // SMS Simulation
  sendSmsCommand: (rawText: string, senderPhone?: string) => { success: boolean; message: string };

  // Computed & Composites
  routeComposites: RouteQueueComposite[];

  // Persistent UI Navigation State, Theme & Language
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  commuterTab: 'rides' | 'routes' | 'map' | 'saved';
  setCommuterTab: (tab: 'rides' | 'routes' | 'map' | 'saved') => void;
  commuterViewMode: 'list' | 'map';
  setCommuterViewMode: (mode: 'list' | 'map') => void;
  selectedMapBay: number | null;
  setSelectedMapBay: (bay: number | null) => void;

  // Simulation controls
  isAutoSimulationActive: boolean;
  toggleAutoSimulation: () => void;
  simulationPreset: SimulationPreset;
  applySimulationPreset: (preset: SimulationPreset) => void;
  resetDemoData: () => void;

  // Traffic & Congestion Hotspots
  showTrafficLayer: boolean;
  setShowTrafficLayer: (show: boolean) => void;
  trafficSimMode: TrafficSimulationMode;
  setTrafficSimMode: (mode: TrafficSimulationMode) => void;
  trafficApiStatus: TrafficApiStatus;
  setTrafficApiStatus: (status: TrafficApiStatus) => void;
  trafficError: string | null;
  setTrafficError: (err: string | null) => void;
  trafficUpdatedAtMs: number;
  trafficRefreshNonce: number;
  forceRefreshTraffic: () => void;
  liveRoutesTraffic: Record<string, RouteLiveTrafficSummary>;
  updateLiveRoutesTraffic: (summary: RouteLiveTrafficSummary) => void;
  hotspotsLive: TrafficHotspotLive[];
  trafficSegments: TrafficSegmentTelemetry[];
  trafficSnapshots: TrafficSnapshot[];
  trafficEtaMultiplier: number;
  selectedHotspotId: string;
  setSelectedHotspotId: (id: string) => void;
  focusedHotspotId: string | null;
  setFocusedHotspotId: (id: string | null) => void;
  focusHotspotOnMap: (hotspotId: string) => void;
  heldBayNumbers: number[];
  toggleHoldBay: (bayNumber: number) => void;
  releaseHeldBay: (bayNumber: number) => void;

  // Ad & Route Merchant Voucher Interactions
  recordAdClick: (campaignId: string) => void;
  claimedVouchers: string[];
  claimVoucher: (campaignId: string) => void;
  addMerchantVoucher: (
    newVoucher: Omit<
      Ad_Campaign,
      'campaign_id' | 'click_count' | 'impression_count' | 'is_active' | 'redemption_count'
    >
  ) => Ad_Campaign;

  // Sound feedback helper
  playChime: (type?: 'dispatch' | 'report' | 'bell' | 'click') => void;
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [terminals] = useState<Terminal[]>(INITIAL_TERMINALS);
  const [coops] = useState<Transport_Coop[]>(INITIAL_COOPS);
  const [routes] = useState<Route[]>(INITIAL_ROUTES);
  const [vehicles] = useState<Vehicle[]>(INITIAL_VEHICLES);
  const [localQueues, setLocalQueues] = useState<Queue_Entry[]>(INITIAL_QUEUES);
  const [firestoreQueues, setFirestoreQueues] = useState<Record<string, Partial<Queue_Entry>>>({});
  const [localReports, setLocalReports] = useState<Occupancy_Report[]>(INITIAL_REPORTS);
  const [firestoreReports, setFirestoreReports] = useState<Occupancy_Report[]>([]);
  const [ads, setAds] = useState<Ad_Campaign[]>(INITIAL_ADS);

  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => loadSavedDemoSession());
  const [portalAccessRequest, setPortalAccessRequest] = useState<PortalAccessRequest | null>(null);
  const [pendingPortalRequests, setPendingPortalRequests] = useState<PortalAccessRequest[]>([]);

  // Subtle Demo / Pitch Mode (enabled automatically when a local Demo session is active)
  const [pitchModeEnabled, setPitchModeEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PITCH_MODE_STORAGE_KEY) === 'true' || Boolean(loadSavedDemoSession());
    } catch {
      return Boolean(loadSavedDemoSession());
    }
  });

  const [currentUserRole, setCurrentUserRole] = useState<UserRole>(
    () => loadSavedDemoSession()?.approvedRole || 'Commuter'
  );
  const [currentPath, setCurrentPath] = useState<'/' | '/portal/login'>(getPathFromLocation);
  const [portalPreferredRole, setPortalPreferredRole] =
    useState<Exclude<UserRole, 'Commuter'>>('Dispatcher');

  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [loginModalRole, setLoginModalRole] = useState<UserRole>('Commuter');
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);

  // Toasts & Mobile UI sheets
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [isHydratingRoutes, setIsHydratingRoutes] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearchSheetOpen, setIsSearchSheetOpen] = useState<boolean>(false);
  const [isQuickReportSheetOpen, setIsQuickReportSheetOpen] = useState<boolean>(false);

  const [favoriteRouteIds, setFavoriteRouteIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_ROUTES_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // ignore
    }
    return [];
  });
  const [favoriteStopIds, setFavoriteStopIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_STOPS_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // ignore
    }
    return [];
  });
  const [selectedTerminalId, setSelectedTerminalIdState] = useState<string>('term-bauan-pob');

  const [activeBayNumber, setActiveBayNumber] = useState<number>(1);
  const [isEmergencyPaused, setIsEmergencyPaused] = useState<boolean>(false);

  const [isSimulatedInTerminal, setIsSimulatedInTerminalState] = useState<boolean>(true);
  const [locationSource, setLocationSource] = useState<'simulated' | 'gps' | 'preset'>('simulated');
  const [locationLabel, setLocationLabel] = useState<string>('Bauan Plaza Municipal Terminal');
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [userLatLong, setUserLatLong] = useState<{ lat: number; lng: number }>({
    lat: 13.7912,
    lng: 121.0084,
  });
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(() => Date.now());

  const [rateLimitMap, setRateLimitMap] = useState<Record<string, number>>({});
  const [dailyPointsEarned, setDailyPointsEarned] = useState<number>(0);

  const [activeRide, setActiveRide] = useState<ActiveRideSession | null>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_RIDE_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as ActiveRideSession;
    } catch {
      // ignore
    }
    return null;
  });
  const [rideReleaseNotice, setRideReleaseNotice] = useState<string | null>(null);
  const [rideObservedActiveOrDeparted, setRideObservedActiveOrDeparted] = useState<boolean>(false);

  const [smsMessages, setSmsMessages] = useState<SmsMessage[]>([
    {
      id: 'sms-1',
      phone: '+639189876543',
      raw_text: 'PUNO BBJ-107',
      parsed_status: 'Puno',
      parsed_identifier: 'BBJ-107',
      is_success: true,
      timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    },
    {
      id: 'sms-2',
      phone: '+639192223344',
      raw_text: 'KALAHATI BBJ-042 BAUAN',
      parsed_status: 'Kalahati',
      parsed_identifier: 'BBJ-042',
      is_success: true,
      timestamp: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    },
  ]);

  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'fil' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });
  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, []);

  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
  }, [theme]);

  const setTheme = useCallback((next: 'light' | 'dark') => {
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const [commuterTab, setCommuterTabState] = useState<'rides' | 'routes' | 'map' | 'saved'>('rides');
  const [commuterViewMode, setCommuterViewModeState] = useState<'list' | 'map'>('list');

  const setCommuterTab = useCallback((tab: 'rides' | 'routes' | 'map' | 'saved') => {
    setCommuterTabState(tab);
    setCommuterViewModeState(tab === 'map' ? 'map' : 'list');
  }, []);

  const setCommuterViewMode = useCallback((mode: 'list' | 'map') => {
    setCommuterViewModeState(mode);
    setCommuterTabState((prev) => (mode === 'map' ? 'map' : prev === 'map' ? 'rides' : prev));
  }, []);

  const [selectedMapBay, setSelectedMapBay] = useState<number | null>(1);

  const [isAutoSimulationActive, setIsAutoSimulationActive] = useState<boolean>(false);
  const [simulationPreset, setSimulationPreset] = useState<SimulationPreset>('steady');

  const [showTrafficLayer, setShowTrafficLayerState] = useState<boolean>(false);
  const [trafficSimMode, setTrafficSimModeState] = useState<TrafficSimulationMode>('auto');
  const [trafficApiStatus, setTrafficApiStatus] = useState<TrafficApiStatus>('simulated');
  const [trafficError, setTrafficError] = useState<string | null>(null);
  const [trafficUpdatedAtMs, setTrafficUpdatedAtMs] = useState<number>(() => Date.now());
  const [trafficRefreshNonce, setTrafficRefreshNonce] = useState<number>(0);
  const [liveRoutesTraffic, setLiveRoutesTraffic] = useState<Record<string, RouteLiveTrafficSummary>>({});
  const [trafficSnapshots, setTrafficSnapshots] = useState<TrafficSnapshot[]>(() => loadTrafficSnapshots());
  const [selectedHotspotId, setSelectedHotspotId] = useState<string>('san-pascual-palengke');
  const [focusedHotspotId, setFocusedHotspotId] = useState<string | null>(null);
  const [heldBayNumbers, setHeldBayNumbers] = useState<number[]>([]);

  const toastCounterRef = useRef(0);

  // Sound Synthesizer & Haptic helpers
  const triggerHaptic = useCallback((durationMs = 15) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(durationMs);
      }
    } catch {
      // Haptics unavailable
    }
  }, []);

  const playChime = useCallback((type: 'dispatch' | 'report' | 'bell' | 'click' = 'click') => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;

      if (type === 'dispatch') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.36);
      } else if (type === 'report') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.start(now);
        osc.stop(now + 0.4);
      } else if (type === 'bell') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(987.77, now);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.42);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, now);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
      }
    } catch {
      // Audio unavailable
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, variant: ToastVariant = 'info', title?: string) => {
      toastCounterRef.current += 1;
      const id = `toast-${Date.now()}-${toastCounterRef.current}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, variant, createdAtMs: Date.now() }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Brief initial skeleton transition for perceived responsiveness
  useEffect(() => {
    const timer = setTimeout(() => setIsHydratingRoutes(false), 380);
    return () => clearTimeout(timer);
  }, []);

  const setSelectedTerminalId = useCallback(
    (id: string) => {
      if (id === selectedTerminalId) return;
      setIsHydratingRoutes(true);
      setSelectedTerminalIdState(id);
      setTimeout(() => setIsHydratingRoutes(false), 260);
    },
    [selectedTerminalId]
  );

  // SPA URL routing (/ vs /portal/login)
  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(getPathFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback(
    (path: '/' | '/portal/login', preferredRole?: Exclude<UserRole, 'Commuter'>) => {
      if (preferredRole) {
        setPortalPreferredRole(preferredRole);
      }
      setCurrentPath(path);
      try {
        const base = getAppBasePath();
        const targetUrl = path === '/' ? base : `${base}portal/login`;
        if (window.location.pathname !== targetUrl) {
          window.history.pushState({}, '', targetUrl);
        }
      } catch {
        // Fallback if pushState is restricted
      }
      if (path === '/') {
        setCurrentUserRole((prev) => (pitchModeEnabled ? prev : authSession?.approvedRole || 'Commuter'));
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      playChime('click');
    },
    [pitchModeEnabled, authSession?.approvedRole, playChime]
  );

  // Sync Firebase Auth state & Firestore user profile + isolated PII
  const hydrateFirebaseUser = useCallback(async (fbUser: FirebaseUser) => {
    const providerId = fbUser.providerData?.[0]?.providerId || 'password';
    const providerType =
      providerId === 'google.com'
        ? 'google'
        : providerId === 'phone'
        ? 'phone'
        : 'password';

    const isOwnerAdmin =
      fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && fbUser.emailVerified;

    const fallbackName =
      fbUser.displayName ||
      (fbUser.email ? fbUser.email.split('@')[0] : fbUser.phoneNumber || 'Batangas Commuter');

    const userRef = doc(db, 'users', fbUser.uid);
    let profileData: Record<string, unknown> | null = null;

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        profileData = snap.data();
      } else {
        const defaultRole: UserRole = isOwnerAdmin ? 'System_Admin' : 'Commuter';
        const defaultPayload = {
          uid: fbUser.uid,
          displayName: fallbackName.slice(0, 100),
          role: defaultRole,
          approvalStatus: 'approved',
          trustScore: isOwnerAdmin ? 5.0 : 3.0,
          dailyPointsEarned: 0,
          dailyPointsDate: todayDateKey(),
          favoriteRouteIds: [],
          favoriteStopIds: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, defaultPayload);
        profileData = {
          ...defaultPayload,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('permission-denied')) {
        handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
      }
    }

    // Store isolated PII contact document (readable only by owner or admin)
    try {
      const contactRef = doc(db, 'users', fbUser.uid, 'private', 'contact');
      const contactPayload: Record<string, unknown> = {
        uid: fbUser.uid,
        provider: providerType,
        updatedAt: serverTimestamp(),
      };
      if (fbUser.email) contactPayload.email = fbUser.email.slice(0, 160);
      if (fbUser.phoneNumber) contactPayload.phoneNumber = fbUser.phoneNumber.slice(0, 32);
      await setDoc(contactRef, contactPayload, { merge: true });
    } catch {
      // Non-fatal if offline; retried on next sign-in
    }

    // Fetch staff portal request status if any
    let reqData: PortalAccessRequest | null = null;
    try {
      const reqSnap = await getDoc(doc(db, 'portal_access_requests', fbUser.uid));
      if (reqSnap.exists()) {
        const d = reqSnap.data();
        reqData = {
          uid: String(d.uid || fbUser.uid),
          applicantName: String(d.applicantName || fallbackName),
          requestedRole: d.requestedRole as Exclude<UserRole, 'Commuter'>,
          assignedTerminalId: String(d.assignedTerminalId || 'term-bauan-pob'),
          organization: String(d.organization || ''),
          notes: d.notes ? String(d.notes) : undefined,
          status: (d.status as ApprovalStatus) || 'pending',
          reviewedBy: d.reviewedBy ? String(d.reviewedBy) : undefined,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
        };
      }
    } catch {
      // ignore if offline
    }
    setPortalAccessRequest(reqData);

    const resolvedRole = isOwnerAdmin
      ? 'System_Admin'
      : ((profileData?.role as UserRole) || 'Commuter');
    const resolvedApproval: ApprovalStatus = isOwnerAdmin
      ? 'approved'
      : ((profileData?.approvalStatus as ApprovalStatus) || 'approved');
    const resolvedName = String(profileData?.displayName || fallbackName);
    const resolvedTrust = Number(profileData?.trustScore ?? (isOwnerAdmin ? 5.0 : 3.0));
    const savedDailyDate = String(profileData?.dailyPointsDate || todayDateKey());
    const resolvedDailyPts =
      savedDailyDate === todayDateKey() ? Number(profileData?.dailyPointsEarned ?? 0) : 0;

    if (Array.isArray(profileData?.favoriteRouteIds)) {
      setFavoriteRouteIds(profileData.favoriteRouteIds as string[]);
    }
    if (Array.isArray(profileData?.favoriteStopIds)) {
      setFavoriteStopIds(profileData.favoriteStopIds as string[]);
    }
    setDailyPointsEarned(resolvedDailyPts);

    const session: AuthSession = {
      userId: fbUser.uid,
      uid: fbUser.uid,
      role: resolvedApproval === 'approved' ? resolvedRole : 'Commuter',
      approvedRole: resolvedRole,
      approvalStatus: resolvedApproval,
      fullName: resolvedName,
      email: fbUser.email || '',
      phoneNumber: fbUser.phoneNumber || undefined,
      emailVerified: fbUser.emailVerified || providerType === 'phone',
      provider: providerType,
      staffCode:
        resolvedRole === 'Commuter'
          ? `COMM-${fbUser.uid.slice(0, 6).toUpperCase()}`
          : ROLE_ACCOUNTS_META[resolvedRole].sampleStaffCode,
      assignedTerminalId: profileData?.assignedTerminalId
        ? String(profileData.assignedTerminalId)
        : undefined,
      isDemoMode: false,
      signedInAt: new Date().toISOString(),
    };

    try {
      localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    setAuthSession(session);
    setUsers((prev) => {
      const exists = prev.some((u) => u.user_id === fbUser.uid);
      const nextUser: User = {
        user_id: fbUser.uid,
        email: fbUser.email || undefined,
        phone_number: fbUser.phoneNumber || '+63',
        full_name: resolvedName,
        role: session.role,
        approval_status: resolvedApproval,
        assigned_terminal_id: session.assignedTerminalId,
        trust_score: resolvedTrust,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      return exists ? prev.map((u) => (u.user_id === fbUser.uid ? nextUser : u)) : [nextUser, ...prev];
    });

    if (resolvedApproval === 'approved' && resolvedRole !== 'Commuter') {
      setCurrentUserRole(resolvedRole);
    } else {
      setCurrentUserRole('Commuter');
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        await hydrateFirebaseUser(fbUser);
      } else {
        setPortalAccessRequest(null);
        setPendingPortalRequests([]);
        setAuthSession((prev) => (prev?.isDemoMode ? prev : null));
        if (!pitchModeEnabled) {
          setCurrentUserRole('Commuter');
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [hydrateFirebaseUser, pitchModeEnabled]);

  // Real-time Firestore listener for Occupancy Reports (Guest-readable, bounded by terminalId + limit)
  useEffect(() => {
    if (!authReady) return;
    const reportsPath = 'occupancy_reports';
    const q = query(
      collection(db, reportsPath),
      where('terminalId', '==', selectedTerminalId),
      limit(40)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const docs: Occupancy_Report[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            report_id: String(data.reportId || d.id),
            queue_id: String(data.queueId || ''),
            vehicle_id: String(data.vehicleId || ''),
            reporter_id: String(data.reporterId || ''),
            reporter_name: String(data.reporterName || 'Commuter'),
            reporter_type: (data.reporterType as Occupancy_Report['reporter_type']) || 'Passenger_Crowdsourced',
            reported_occupancy: (data.reportedOccupancy as OccupancyStatus) || 'Kalahati',
            reported_count: typeof data.reportedCount === 'number' ? data.reportedCount : undefined,
            reporter_trust_score: typeof data.reporterTrustScore === 'number' ? data.reporterTrustScore : 3.0,
            report_weight: typeof data.reportWeight === 'number' ? data.reportWeight : 1.0,
            is_anomaly: Boolean(data.isAnomaly),
            anomaly_reason: data.anomalyReason ? String(data.anomalyReason) : undefined,
            flagged_inaccurate: Boolean(data.flaggedInaccurate),
            flagged_count: typeof data.flaggedCount === 'number' ? data.flaggedCount : 0,
            points_awarded: typeof data.pointsAwarded === 'number' ? data.pointsAwarded : 0,
            is_valid: Boolean(data.isValid),
            timestamp: timestampToIso(data.createdAt),
          };
        });
        docs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setFirestoreReports(docs);
      },
      (error) => {
        const code = (error as { code?: string })?.code || '';
        if (code === 'permission-denied') {
          handleFirestoreError(error, OperationType.LIST, reportsPath);
        }
      }
    );
    return () => unsub();
  }, [authReady, selectedTerminalId]);

  // Real-time Firestore listener for Terminal Queues (Guest-readable, bounded)
  useEffect(() => {
    if (!authReady) return;
    const queuesPath = 'terminal_queues';
    const q = query(
      collection(db, queuesPath),
      where('terminalId', '==', selectedTerminalId),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const map: Record<string, Partial<Queue_Entry>> = {};
        snapshot.docs.forEach((d) => {
          const data = d.data();
          const qId = String(data.queueId || d.id);
          map[qId] = {
            dispatch_status: data.dispatchStatus as Queue_Entry['dispatch_status'],
            current_occupancy_status: data.currentOccupancyStatus as OccupancyStatus,
            current_passenger_count:
              typeof data.currentPassengerCount === 'number' ? data.currentPassengerCount : undefined,
            estimated_dispatch_time: data.estimatedDispatchTime
              ? String(data.estimatedDispatchTime)
              : undefined,
            bay_number: typeof data.bayNumber === 'number' ? data.bayNumber : undefined,
            position_in_queue:
              typeof data.positionInQueue === 'number' ? data.positionInQueue : undefined,
          };
        });
        setFirestoreQueues(map);
      },
      (error) => {
        const code = (error as { code?: string })?.code || '';
        if (code === 'permission-denied') {
          handleFirestoreError(error, OperationType.LIST, queuesPath);
        }
      }
    );
    return () => unsub();
  }, [authReady, selectedTerminalId]);

  // Admin listener for pending portal access requests
  useEffect(() => {
    const isRealAdmin =
      authReady &&
      firebaseUser &&
      ((firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && firebaseUser.emailVerified) ||
        (authSession?.approvedRole === 'System_Admin' && authSession.approvalStatus === 'approved'));

    if (!isRealAdmin) {
      setPendingPortalRequests([]);
      return;
    }

    const reqPath = 'portal_access_requests';
    const q = query(
      collection(db, reqPath),
      where('status', 'in', ['pending', 'approved', 'rejected']),
      limit(40)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: PortalAccessRequest[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            applicantName: String(data.applicantName || 'Staff Applicant'),
            requestedRole: data.requestedRole as Exclude<UserRole, 'Commuter'>,
            assignedTerminalId: String(data.assignedTerminalId || 'term-bauan-pob'),
            organization: String(data.organization || ''),
            notes: data.notes ? String(data.notes) : undefined,
            status: (data.status as ApprovalStatus) || 'pending',
            reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });
        list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        setPendingPortalRequests(list);
      },
      (error) => {
        const code = (error as { code?: string })?.code || '';
        if (code === 'permission-denied') {
          handleFirestoreError(error, OperationType.LIST, reqPath);
        }
      }
    );
    return () => unsub();
  }, [authReady, firebaseUser, authSession?.approvedRole, authSession?.approvalStatus]);

  // Merge local + Firestore reports & queues cleanly
  const reports = useMemo(() => {
    const byId = new Map<string, Occupancy_Report>();
    for (const r of firestoreReports) byId.set(r.report_id, r);
    for (const r of localReports) {
      if (!byId.has(r.report_id)) byId.set(r.report_id, r);
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [firestoreReports, localReports]);

  const queues = useMemo(() => {
    return localQueues.map((q) => {
      const override = firestoreQueues[q.queue_id];
      return override ? { ...q, ...override } : q;
    });
  }, [localQueues, firestoreQueues]);

  const currentUser = useMemo(() => {
    const matched = users.find((u) => u.role === currentUserRole) || users[0];
    if (authSession) {
      if (pitchModeEnabled && authSession.isDemoMode) {
        return {
          ...matched,
          user_id: authSession.userId,
          full_name: authSession.fullName,
          email: authSession.email,
          role: currentUserRole,
        };
      }
      if (!authSession.isDemoMode) {
        const realUser = users.find((u) => u.user_id === authSession.uid);
        return {
          ...(realUser || matched),
          user_id: authSession.uid,
          full_name: authSession.fullName,
          email: authSession.email,
          phone_number: authSession.phoneNumber || matched.phone_number,
          role: currentUserRole,
          approval_status: authSession.approvalStatus,
        };
      }
    }
    return {
      ...matched,
      role: currentUserRole,
    };
  }, [users, currentUserRole, authSession, pitchModeEnabled]);

  const activeTerminal = useMemo(() => {
    return terminals.find((t) => t.terminal_id === selectedTerminalId) || terminals[0];
  }, [terminals, selectedTerminalId]);

  useEffect(() => {
    if (locationSource !== 'simulated') return;
    if (isSimulatedInTerminal) {
      setUserLatLong({
        lat: activeTerminal.geo_latitude,
        lng: activeTerminal.geo_longitude,
      });
      setLocationLabel(activeTerminal.name);
    } else {
      setUserLatLong({
        lat: activeTerminal.geo_latitude + 0.0012,
        lng: activeTerminal.geo_longitude + 0.004,
      });
      setLocationLabel(`~450m from ${activeTerminal.name.split(' ')[0]}`);
    }
  }, [activeTerminal, isSimulatedInTerminal, locationSource]);

  useEffect(() => {
    persistOfflineCorridorStops();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTimeMs(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (locationSource !== 'gps' || typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserLatLong({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocationLabel(
          `Live GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        );
        setGpsError(null);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [locationSource]);

  const setIsSimulatedInTerminal = useCallback((val: boolean) => {
    setLocationSource('simulated');
    setGpsError(null);
    setIsSimulatedInTerminalState(val);
  }, []);

  const setPresetLocation = useCallback(
    (lat: number, lng: number, label: string) => {
      setLocationSource('preset');
      setGpsError(null);
      setUserLatLong({ lat, lng });
      setLocationLabel(label);
      const dist = calculateHaversineDistanceMeters(
        lat,
        lng,
        activeTerminal.geo_latitude,
        activeTerminal.geo_longitude
      );
      setIsSimulatedInTerminalState(dist <= 200);
    },
    [activeTerminal]
  );

  const requestLiveGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setIsLocatingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLocationSource('gps');
        setUserLatLong({ lat, lng });
        setLocationLabel(`Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        const dist = calculateHaversineDistanceMeters(
          lat,
          lng,
          activeTerminal.geo_latitude,
          activeTerminal.geo_longitude
        );
        setIsSimulatedInTerminalState(dist <= 200);
        setIsLocatingGps(false);
        pushToast('Live GPS location locked onto Batangas corridor.', 'success');
      },
      (err) => {
        setIsLocatingGps(false);
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'GPS permission denied. Using corridor stop selector instead.'
            : 'Unable to fetch GPS signal. Using corridor stop selector.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
    );
  }, [activeTerminal, pushToast]);

  const distanceToTerminalMeters = useMemo(() => {
    if (locationSource === 'simulated' && isSimulatedInTerminal) return 45;
    return calculateHaversineDistanceMeters(
      userLatLong.lat,
      userLatLong.lng,
      activeTerminal.geo_latitude,
      activeTerminal.geo_longitude
    );
  }, [locationSource, isSimulatedInTerminal, userLatLong, activeTerminal]);

  const isInsideTerminalGeofence = distanceToTerminalMeters <= 200;

  // Pitch / Demo Mode setter
  const setPitchModeEnabled = useCallback(
    (enabled: boolean) => {
      setPitchModeEnabledState(enabled);
      try {
        localStorage.setItem(PITCH_MODE_STORAGE_KEY, String(enabled));
      } catch {
        // ignore
      }
      if (!enabled) {
        try {
          localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
        } catch {
          // ignore
        }
        setAuthSession((prev) => (prev?.isDemoMode ? null : prev));
        setCurrentUserRole(authSession && !authSession.isDemoMode && authSession.approvalStatus === 'approved' ? authSession.approvedRole : 'Commuter');
        pushToast('Demo / Pitch Mode turned off. Real Firebase RBAC active.', 'info');
      } else {
        pushToast('Demo / Pitch Mode enabled — role switcher unlocked for walkthroughs.', 'info');
      }
      playChime('click');
    },
    [authSession, playChime, pushToast]
  );

  const isAuthenticatedForRole = useCallback(
    (role: UserRole) => {
      if (role === 'Commuter') return true;
      if (pitchModeEnabled) return true;
      if (authSession?.isDemoMode && authSession.approvedRole === role) return true;
      if (!authSession || authSession.isDemoMode) return false;
      if (
        role === 'System_Admin' &&
        authSession.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
        authSession.emailVerified
      ) {
        return true;
      }
      return authSession.approvedRole === role && authSession.approvalStatus === 'approved';
    },
    [pitchModeEnabled, authSession]
  );

  const openLoginModal = useCallback(
    (preferredRole?: UserRole) => {
      if (preferredRole && preferredRole !== 'Commuter' && !pitchModeEnabled) {
        navigateTo('/portal/login', preferredRole);
        return;
      }
      setLoginModalRole(preferredRole || 'Commuter');
      setIsLoginModalOpen(true);
      playChime('click');
    },
    [pitchModeEnabled, navigateTo, playChime]
  );

  const closeLoginModal = useCallback(() => {
    setIsLoginModalOpen(false);
  }, []);

  const openSettingsModal = useCallback(() => {
    setIsSettingsModalOpen(true);
    playChime('click');
  }, [playChime]);

  const closeSettingsModal = useCallback(() => {
    setIsSettingsModalOpen(false);
  }, []);

  const switchRole = useCallback(
    (role: UserRole) => {
      setCurrentUserRole(role);
      if (role === 'Commuter') {
        setCurrentPath('/');
        try {
          const root = getAppRootPathname();
          if (window.location.pathname !== root) window.history.pushState({}, '', root);
        } catch {
          // ignore
        }
      }
      playChime('click');
    },
    [playChime]
  );

  const requestRoleSwitch = useCallback(
    (role: UserRole) => {
      if (role === 'Commuter') {
        switchRole('Commuter');
        return;
      }
      if (pitchModeEnabled || isAuthenticatedForRole(role)) {
        setCurrentUserRole(role);
        setCurrentPath('/');
        try {
          const root = getAppRootPathname();
          if (window.location.pathname !== root) window.history.pushState({}, '', root);
        } catch {
          // ignore
        }
        playChime('click');
        return;
      }
      navigateTo('/portal/login', role);
    },
    [pitchModeEnabled, isAuthenticatedForRole, switchRole, navigateTo, playChime]
  );

  // Real Firebase Auth Methods
  const signInWithGoogle = useCallback(
    async (requestedStaffRole?: Exclude<UserRole, 'Commuter'>) => {
      try {
        const fbUser = await signInWithGooglePopup();
        await hydrateFirebaseUser(fbUser);
        setIsLoginModalOpen(false);
        playChime('report');
        triggerHaptic(15);

        if (requestedStaffRole) {
          const isAdminOwner =
            fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && fbUser.emailVerified;
          if (isAdminOwner && requestedStaffRole === 'System_Admin') {
            setCurrentUserRole('System_Admin');
            navigateTo('/');
            pushToast('Signed in as verified System Admin.', 'success');
            return { success: true, message: 'Signed in as System Admin.' };
          }
          const snap = await getDoc(doc(db, 'users', fbUser.uid));
          const roleInDb = snap.data()?.role as UserRole | undefined;
          const statusInDb = snap.data()?.approvalStatus as ApprovalStatus | undefined;
          if (roleInDb === requestedStaffRole && statusInDb === 'approved') {
            setCurrentUserRole(requestedStaffRole);
            navigateTo('/');
            pushToast(`Welcome back! Signed in to ${ROLE_ACCOUNTS_META[requestedStaffRole].portalName}.`, 'success');
            return { success: true, message: 'Portal access verified.' };
          }
          pushToast('Signed in. Submit an operator access request below for admin approval.', 'info');
          return {
            success: true,
            pendingApproval: true,
            message: 'Account authenticated. Staff portal approval is required.',
          };
        }

        pushToast(`Signed in as ${fbUser.displayName || fbUser.email || 'Commuter'}`, 'success');
        return { success: true, message: 'Signed in with Google.' };
      } catch (err) {
        return {
          success: false,
          message: mapFirebaseAuthError(err),
          errorCode: extractFirebaseAuthCode(err),
        };
      }
    },
    [hydrateFirebaseUser, playChime, triggerHaptic, navigateTo, pushToast]
  );

  const signInWithEmailPassword = useCallback(
    async (email: string, password: string) => {
      try {
        const fbUser = await signInWithEmail(email, password);
        await hydrateFirebaseUser(fbUser);
        setIsLoginModalOpen(false);
        playChime('report');
        triggerHaptic(15);
        pushToast(`Signed in as ${fbUser.displayName || fbUser.email}`, 'success');
        return { success: true, message: 'Signed in successfully.' };
      } catch (err) {
        return {
          success: false,
          message: mapFirebaseAuthError(err),
          errorCode: extractFirebaseAuthCode(err),
        };
      }
    },
    [hydrateFirebaseUser, playChime, triggerHaptic, pushToast]
  );

  const registerWithEmailPassword = useCallback(
    async (params: { email: string; password: string; fullName: string }) => {
      try {
        const fbUser = await signUpWithEmail(params.email, params.password, params.fullName);
        await hydrateFirebaseUser(fbUser);
        setIsLoginModalOpen(false);
        playChime('report');
        pushToast(
          'Account created! Check your inbox to verify your email for full reporting privileges.',
          'info'
        );
        return {
          success: true,
          message: 'Account created. Verification email sent!',
        };
      } catch (err) {
        return {
          success: false,
          message: mapFirebaseAuthError(err),
          errorCode: extractFirebaseAuthCode(err),
        };
      }
    },
    [hydrateFirebaseUser, playChime, pushToast]
  );

  const sendVerificationEmailAction = useCallback(async () => {
    try {
      await resendVerificationEmail();
      pushToast('Verification email resent. Please check your inbox.', 'info');
      return { success: true, message: 'Verification email sent.' };
    } catch (err) {
      return {
        success: false,
        message: mapFirebaseAuthError(err),
        errorCode: extractFirebaseAuthCode(err),
      };
    }
  }, [pushToast]);

  const sendPasswordResetAction = useCallback(
    async (email: string) => {
      if (!email.trim()) {
        return { success: false, message: 'Enter your email address first.' };
      }
      try {
        await requestPasswordReset(email);
        pushToast('Password reset link sent to your email.', 'info');
        return { success: true, message: 'Password reset link sent.' };
      } catch (err) {
        return {
          success: false,
          message: mapFirebaseAuthError(err),
          errorCode: extractFirebaseAuthCode(err),
        };
      }
    },
    [pushToast]
  );

  const sendDispatcherOtp = useCallback(
    async (phoneNumber: string, recaptchaContainerId: string) => {
      const normalized = normalizePhPhoneNumber(phoneNumber);
      if (!/^\+\d{10,15}$/.test(normalized)) {
        return {
          success: false,
          message: 'Enter a valid PH mobile number (e.g. 09171234567 or +639171234567).',
        };
      }
      try {
        const confirmation = await startPhoneOtpSignIn(normalized, recaptchaContainerId);
        pushToast(`6-digit OTP sent via SMS to ${normalized}`, 'info');
        return { success: true, confirmation, message: `OTP sent to ${normalized}.` };
      } catch (err) {
        return {
          success: false,
          message: mapFirebaseAuthError(err),
          errorCode: extractFirebaseAuthCode(err),
        };
      }
    },
    [pushToast]
  );

  const verifyDispatcherOtp = useCallback(
    async (params: {
      confirmation: ConfirmationResult;
      code: string;
      fullName?: string;
      assignedTerminalId?: string;
    }) => {
      try {
        const cred = await params.confirmation.confirm(params.code.trim());
        if (params.fullName?.trim()) {
          await updateFirebaseDisplayName(params.fullName.trim());
        }
        await hydrateFirebaseUser(cred.user);
        playChime('report');
        triggerHaptic(15);
        pushToast('Phone number verified via SMS OTP.', 'success');
        return { success: true, message: 'Phone OTP verified.' };
      } catch (err) {
        return {
          success: false,
          message: mapFirebaseAuthError(err),
          errorCode: extractFirebaseAuthCode(err),
        };
      }
    },
    [hydrateFirebaseUser, playChime, triggerHaptic, pushToast]
  );

  const submitPortalAccessRequest = useCallback(
    async (params: {
      requestedRole: Exclude<UserRole, 'Commuter'>;
      organization: string;
      assignedTerminalId: string;
      notes?: string;
      applicantName?: string;
    }) => {
      if (!firebaseUser) {
        return { success: false, message: 'Sign in first before requesting staff portal access.' };
      }
      const isVerified =
        Boolean(firebaseUser.email && firebaseUser.emailVerified) ||
        Boolean(firebaseUser.phoneNumber);
      if (!isVerified) {
        return {
          success: false,
          message: 'Please verify your email address (or use Google / Phone OTP) before submitting a portal request.',
        };
      }

      const applicantName = (
        params.applicantName ||
        authSession?.fullName ||
        firebaseUser.displayName ||
        'Batangas Staff Applicant'
      ).slice(0, 100);
      const reqPath = `portal_access_requests/${firebaseUser.uid}`;
      const docRef = doc(db, 'portal_access_requests', firebaseUser.uid);

      try {
        const existingSnap = await getDoc(docRef);
        const payload = {
          uid: firebaseUser.uid,
          applicantName,
          requestedRole: params.requestedRole,
          assignedTerminalId: params.assignedTerminalId.slice(0, 64),
          organization: params.organization.trim().slice(0, 120) || 'Bauan – Batangas Corridor Ops',
          notes: (params.notes || '').trim().slice(0, 300),
          status: 'pending' as const,
          createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(docRef, payload);
        const nowIso = new Date().toISOString();
        setPortalAccessRequest({
          uid: firebaseUser.uid,
          applicantName,
          requestedRole: params.requestedRole,
          assignedTerminalId: payload.assignedTerminalId,
          organization: payload.organization,
          notes: payload.notes,
          status: 'pending',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        playChime('bell');
        pushToast('Access request submitted. Status: Pending Admin Approval.', 'info');
        return {
          success: true,
          message: 'Access request submitted for administrator review.',
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('permission-denied')) {
          handleFirestoreError(err, OperationType.WRITE, reqPath);
        }
        return { success: false, message: msg };
      }
    },
    [firebaseUser, authSession?.fullName, playChime, pushToast]
  );

  const reviewPortalAccessRequest = useCallback(
    async (uid: string, decision: 'approved' | 'rejected', assignedTerminalId?: string) => {
      if (!firebaseUser) {
        return { success: false, message: 'Admin authentication required.' };
      }
      const reqItem = pendingPortalRequests.find((r) => r.uid === uid);
      if (!reqItem) {
        return { success: false, message: 'Portal request not found.' };
      }

      const batch = writeBatch(db);
      const reqRef = doc(db, 'portal_access_requests', uid);
      const userRef = doc(db, 'users', uid);

      batch.update(reqRef, {
        status: decision,
        reviewedBy: firebaseUser.uid,
        assignedTerminalId: assignedTerminalId || reqItem.assignedTerminalId,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved') {
        batch.update(userRef, {
          role: reqItem.requestedRole,
          approvalStatus: 'approved',
          assignedTerminalId: assignedTerminalId || reqItem.assignedTerminalId,
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        playChime('report');
        pushToast(
          `${reqItem.applicantName} ${decision === 'approved' ? 'approved' : 'declined'} for ${ROLE_ACCOUNTS_META[reqItem.requestedRole].shortLabel}.`,
          decision === 'approved' ? 'success' : 'warning'
        );
        return { success: true, message: `Request ${decision}.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `portal_access_requests/${uid}`);
      }
    },
    [firebaseUser, pendingPortalRequests, playChime, pushToast]
  );

  const updateProfileDisplayName = useCallback(
    async (displayName: string) => {
      const clean = displayName.trim().slice(0, 100);
      if (!clean) {
        return { success: false, message: 'Name cannot be empty.' };
      }
      if (!firebaseUser) {
        return { success: false, message: 'Sign in first to update your profile.' };
      }
      try {
        await updateFirebaseDisplayName(clean);
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          displayName: clean,
          updatedAt: serverTimestamp(),
        });
        setAuthSession((prev) => (prev ? { ...prev, fullName: clean } : prev));
        pushToast('Profile name updated.', 'success');
        return { success: true, message: 'Profile updated.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [firebaseUser, pushToast]
  );

  // Local Demo Role Sign-In (Works seamlessly without Firebase auth or domain setup)
  const quickDemoSignIn = useCallback(
    (role: UserRole) => {
      const meta = ROLE_ACCOUNTS_META[role];
      const matchedUser = users.find((u) => u.role === role);
      const session: AuthSession = {
        userId: matchedUser?.user_id || meta.sampleUserId,
        uid: matchedUser?.user_id || meta.sampleUserId,
        role,
        approvedRole: role,
        approvalStatus: 'approved',
        fullName: matchedUser?.full_name || meta.sampleFullName,
        email: matchedUser?.email || meta.sampleEmail,
        emailVerified: true,
        provider: 'demo',
        staffCode: meta.sampleStaffCode,
        isDemoMode: true,
        isPitchMode: true,
        signedInAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(DEMO_SESSION_STORAGE_KEY, JSON.stringify(session));
        localStorage.setItem(PITCH_MODE_STORAGE_KEY, 'true');
      } catch {
        // ignore storage errors
      }
      setPitchModeEnabledState(true);
      setAuthSession(session);
      setCurrentUserRole(role);
      setIsLoginModalOpen(false);
      navigateTo('/');
      playChime('report');
      pushToast(`Signed in locally in Demo Mode as ${meta.shortLabel}.`, 'success');
    },
    [users, navigateTo, playChime, pushToast]
  );

  const signInWithCredentials = useCallback(
    (role: UserRole, identifier: string, secret: string) => {
      const cleanId = identifier.trim();
      const cleanSecret = secret.trim();
      const meta = ROLE_ACCOUNTS_META[role];
      if (!cleanId || !cleanSecret) {
        return { success: false, message: 'Enter credentials or enable Pitch Mode in Settings.' };
      }
      const matchesPin = DEMO_VALID_PINS.includes(cleanSecret.toLowerCase());
      if (!pitchModeEnabled || !matchesPin) {
        return {
          success: false,
          message: 'Use real Email/Password, Google Sign-In, or Phone OTP — or toggle Demo/Pitch Mode in Settings.',
        };
      }
      quickDemoSignIn(role);
      return { success: true, message: `Pitch Mode signed in as ${meta.shortLabel}` };
    },
    [pitchModeEnabled, quickDemoSignIn]
  );

  const signOut = useCallback(async () => {
    try {
      await signOutFirebase();
    } catch {
      // ignore if already signed out
    }
    setAuthSession(null);
    setPortalAccessRequest(null);
    setPitchModeEnabledState(false);
    try {
      localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
      localStorage.setItem(PITCH_MODE_STORAGE_KEY, 'false');
    } catch {
      // ignore
    }
    setCurrentUserRole('Commuter');
    setCurrentPath('/');
    try {
      const root = getAppRootPathname();
      if (window.location.pathname !== root) window.history.pushState({}, '', root);
    } catch {
      // ignore
    }
    playChime('click');
    pushToast('Signed out cleanly. Viewing as Guest Commuter.', 'info');
  }, [playChime, pushToast]);

  const toggleFavoriteRoute = useCallback(
    (routeId: string) => {
      if (!firebaseUser && !pitchModeEnabled) {
        setLoginModalRole('Commuter');
        setIsLoginModalOpen(true);
        pushToast('Sign in to save your favorite jeepney routes.', 'info');
        playChime('click');
        return;
      }
      setFavoriteRouteIds((prev) => {
        const next = prev.includes(routeId)
          ? prev.filter((id) => id !== routeId)
          : [...prev, routeId].slice(0, 25);
        try {
          localStorage.setItem(FAV_ROUTES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        if (firebaseUser) {
          void updateDoc(doc(db, 'users', firebaseUser.uid), {
            favoriteRouteIds: next,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        pushToast(
          prev.includes(routeId) ? 'Removed route from favorites.' : 'Saved route to your favorites!',
          'success'
        );
        return next;
      });
      triggerHaptic(12);
      playChime('click');
    },
    [firebaseUser, pitchModeEnabled, playChime, pushToast, triggerHaptic]
  );

  const toggleFavoriteStop = useCallback(
    (stopId: string) => {
      if (!firebaseUser && !pitchModeEnabled) {
        setLoginModalRole('Commuter');
        setIsLoginModalOpen(true);
        pushToast('Sign in to save favorite corridor stops.', 'info');
        playChime('click');
        return;
      }
      setFavoriteStopIds((prev) => {
        const next = prev.includes(stopId)
          ? prev.filter((id) => id !== stopId)
          : [...prev, stopId].slice(0, 40);
        try {
          localStorage.setItem(FAV_STOPS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        if (firebaseUser) {
          void updateDoc(doc(db, 'users', firebaseUser.uid), {
            favoriteStopIds: next,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        pushToast(
          prev.includes(stopId) ? 'Removed stop from favorites.' : 'Saved stop to your favorites!',
          'success'
        );
        return next;
      });
      triggerHaptic(12);
      playChime('click');
    },
    [firebaseUser, pitchModeEnabled, playChime, pushToast, triggerHaptic]
  );

  // Sync terminal queue document to Firestore when dispatcher/admin mutates it
  const syncQueueToFirestore = useCallback(
    (q: Queue_Entry) => {
      if (!firebaseUser) return;
      const canWrite = isAuthenticatedForRole('Dispatcher') || isAuthenticatedForRole('System_Admin');
      if (!canWrite) return;
      const docRef = doc(db, 'terminal_queues', q.queue_id);
      void setDoc(docRef, {
        queueId: q.queue_id,
        terminalId: q.terminal_id,
        routeId: q.route_id,
        vehicleId: q.vehicle_id,
        bayNumber: q.bay_number,
        positionInQueue: q.position_in_queue,
        dispatchStatus: q.dispatch_status,
        currentOccupancyStatus: q.current_occupancy_status,
        currentPassengerCount: q.current_passenger_count,
        estimatedDispatchTime: q.estimated_dispatch_time,
        lastReporterId: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    },
    [firebaseUser, isAuthenticatedForRole]
  );

  const adjustPassengerCount = useCallback(
    (queueId: string, delta: number) => {
      setLocalQueues((prev) =>
        prev.map((q) => {
          if (q.queue_id !== queueId) return q;
          const vehicle = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
          const max = vehicle ? vehicle.max_passenger_capacity : 20;
          const nextCount = Math.max(0, Math.min(max, q.current_passenger_count + delta));

          let nextStatus: OccupancyStatus = 'Maluwag';
          const ratio = nextCount / max;
          if (ratio > 0.8) nextStatus = 'Puno';
          else if (ratio > 0.4) nextStatus = 'Kalahati';

          const updated = {
            ...q,
            current_passenger_count: nextCount,
            current_occupancy_status: nextStatus,
          };
          syncQueueToFirestore(updated);
          return updated;
        })
      );
      triggerHaptic(10);
      playChime('click');
    },
    [vehicles, syncQueueToFirestore, triggerHaptic, playChime]
  );

  const setBayOccupancy = useCallback(
    (queueId: string, status: OccupancyStatus) => {
      let updatedTarget: Queue_Entry | undefined;
      setLocalQueues((prev) =>
        prev.map((q) => {
          if (q.queue_id !== queueId) return q;
          const vehicle = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
          const max = vehicle ? vehicle.max_passenger_capacity : 20;

          let approxCount = q.current_passenger_count;
          if (status === 'Puno') approxCount = max;
          else if (status === 'Kalahati') approxCount = Math.round(max * 0.65);
          else if (status === 'Maluwag') approxCount = Math.round(max * 0.25);

          updatedTarget = {
            ...q,
            current_occupancy_status: status,
            current_passenger_count: approxCount,
          };
          syncQueueToFirestore(updatedTarget);
          return updatedTarget;
        })
      );

      const targetQ = queues.find((q) => q.queue_id === queueId);
      if (targetQ) {
        const nowMs = Date.now();
        const reportId = `rep-disp-${nowMs}`;
        const newReport: Occupancy_Report = {
          report_id: reportId,
          queue_id: queueId,
          vehicle_id: targetQ.vehicle_id,
          reporter_id: currentUser.user_id,
          reporter_name: `${currentUser.full_name} (Dispatcher)`,
          reporter_type: 'Dispatcher_Verified',
          reported_occupancy: status,
          is_valid: true,
          timestamp: new Date(nowMs).toISOString(),
        };
        setLocalReports((prev) => [newReport, ...prev]);

        if (firebaseUser && (isAuthenticatedForRole('Dispatcher') || isAuthenticatedForRole('System_Admin'))) {
          void setDoc(doc(db, 'occupancy_reports', reportId), {
            reportId,
            queueId,
            routeId: targetQ.route_id,
            vehicleId: targetQ.vehicle_id,
            terminalId: targetQ.terminal_id,
            reporterId: firebaseUser.uid,
            reporterName: `${currentUser.full_name} (Dispatcher)`.slice(0, 100),
            reporterType: 'Dispatcher_Verified',
            reportedOccupancy: status,
            isValid: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
      triggerHaptic(15);
      playChime('bell');
      pushToast(`Bay occupancy set to ${status}.`, 'success');
    },
    [queues, vehicles, currentUser, firebaseUser, isAuthenticatedForRole, syncQueueToFirestore, triggerHaptic, playChime, pushToast]
  );

  const callVehicleToBay = useCallback(
    (queueId: string) => {
      setLocalQueues((prev) => {
        const target = prev.find((q) => q.queue_id === queueId);
        if (!target) return prev;
        return prev.map((q) => {
          if (q.queue_id === queueId) {
            const up = { ...q, dispatch_status: 'Active_Boarding' as const, position_in_queue: 1 };
            syncQueueToFirestore(up);
            return up;
          }
          if (
            q.terminal_id === target.terminal_id &&
            q.bay_number === target.bay_number &&
            q.dispatch_status === 'Active_Boarding'
          ) {
            const up = { ...q, dispatch_status: 'Next_In_Line' as const, position_in_queue: 2 };
            syncQueueToFirestore(up);
            return up;
          }
          return q;
        });
      });
      playChime('bell');
    },
    [syncQueueToFirestore, playChime]
  );

  const dispatchVehicle = useCallback(
    (queueId: string) => {
      const now = new Date();
      let departedRouteId = '';
      let departedBayNumber = 1;

      setLocalQueues((prev) => {
        const target = prev.find((q) => q.queue_id === queueId);
        if (!target) return prev;
        departedRouteId = target.route_id;
        departedBayNumber = target.bay_number;

        const updated = prev.map((q) => {
          if (q.queue_id === queueId) {
            const up = { ...q, dispatch_status: 'Departed' as const, departed_at: now.toISOString() };
            syncQueueToFirestore(up);
            return up;
          }
          return q;
        });

        const nextInLine = updated.find(
          (q) =>
            q.route_id === departedRouteId &&
            q.bay_number === departedBayNumber &&
            q.dispatch_status === 'Next_In_Line'
        );
        const firstHolding = updated.find(
          (q) =>
            q.route_id === departedRouteId &&
            q.bay_number === departedBayNumber &&
            q.dispatch_status === 'Waiting_In_Holding'
        );

        return updated.map((q) => {
          if (nextInLine && q.queue_id === nextInLine.queue_id) {
            const up = {
              ...q,
              dispatch_status: 'Active_Boarding' as const,
              position_in_queue: 1,
              estimated_dispatch_time: new Date(now.getTime() + 1000 * 60 * 8).toISOString(),
            };
            syncQueueToFirestore(up);
            return up;
          }
          if (firstHolding && q.queue_id === firstHolding.queue_id) {
            const up = {
              ...q,
              dispatch_status: 'Next_In_Line' as const,
              position_in_queue: 2,
              estimated_dispatch_time: new Date(now.getTime() + 1000 * 60 * 16).toISOString(),
            };
            syncQueueToFirestore(up);
            return up;
          }
          return q;
        });
      });

      triggerHaptic(20);
      playChime('dispatch');
      pushToast('Vehicle dispatched! Next-in-line moved to active loading bay.', 'success');
    },
    [syncQueueToFirestore, triggerHaptic, playChime, pushToast]
  );

  const addNewVehicleToQueue = useCallback(
    (routeId: string, vehicleId: string, bayNumber: number) => {
      const newEntry: Queue_Entry = {
        queue_id: `q-${Date.now()}`,
        terminal_id: selectedTerminalId,
        route_id: routeId,
        vehicle_id: vehicleId,
        bay_number: bayNumber,
        position_in_queue: 3,
        dispatch_status: 'Waiting_In_Holding',
        current_occupancy_status: 'Maluwag',
        current_passenger_count: 0,
        estimated_dispatch_time: new Date(Date.now() + 1000 * 60 * 20).toISOString(),
        joined_queue_at: new Date().toISOString(),
      };
      setLocalQueues((prev) => [...prev, newEntry]);
      syncQueueToFirestore(newEntry);
      playChime('click');
    },
    [selectedTerminalId, syncQueueToFirestore, playChime]
  );

  const persistActiveRide = useCallback((session: ActiveRideSession | null) => {
    setActiveRide(session);
    try {
      if (session) {
        localStorage.setItem(ACTIVE_RIDE_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(ACTIVE_RIDE_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const dismissRideReleaseNotice = useCallback(() => {
    setRideReleaseNotice(null);
  }, []);

  const endRide = useCallback(
    (reason: 'manual' | 'left_route' | 'vehicle_completed' | 'expired' = 'manual') => {
      const current = activeRide;
      persistActiveRide(null);
      setRideObservedActiveOrDeparted(false);

      if (reason === 'left_route') {
        setRideReleaseNotice(
          current
            ? `Auto-released ride on ${current.plate_number}: your location moved off the ${current.route_code} corridor.`
            : 'Auto-released ride: your location moved off the active route.'
        );
        playChime('bell');
      } else if (reason === 'vehicle_completed') {
        setRideReleaseNotice(
          current
            ? `Auto-released ride: ${current.plate_number} (${current.route_code}) completed its trip.`
            : 'Auto-released ride: trip completed.'
        );
        playChime('bell');
      } else if (reason === 'expired') {
        setRideReleaseNotice(
          current
            ? `Auto-released ride on ${current.plate_number} after maximum trip duration.`
            : 'Auto-released ride after maximum trip duration.'
        );
        playChime('bell');
      } else {
        setRideReleaseNotice(null);
        playChime('click');
      }
    },
    [activeRide, persistActiveRide, playChime]
  );

  // Commuter Crowdsourcing Report Workflow with Real Auth gate, 3-minute cooldown & Firestore persistence
  const submitVehicleOccupancyReport = useCallback(
    (params: {
      queueId: string;
      occupancy: OccupancyStatus;
      passengerCount?: number;
      fromActiveRide?: boolean;
    }) => {
      const { queueId, occupancy, passengerCount, fromActiveRide = false } = params;

      // Require real verified sign-in unless Pitch Mode is explicitly enabled
      if (!firebaseUser && !pitchModeEnabled) {
        setLoginModalRole('Commuter');
        setIsLoginModalOpen(true);
        pushToast('Sign in to submit verified seat reports and earn Trust Points.', 'info');
        playChime('click');
        return {
          success: false,
          requiresAuth: true,
          message: 'Sign in required to submit verified occupancy reports.',
        };
      }

      if (
        firebaseUser &&
        !firebaseUser.emailVerified &&
        !firebaseUser.phoneNumber &&
        !pitchModeEnabled
      ) {
        pushToast('Verify your email address (or sign in with Google) to submit reports.', 'warning');
        return {
          success: false,
          requiresAuth: true,
          message: 'Please verify your email address first before submitting verified reports.',
        };
      }

      const targetQ = queues.find((q) => q.queue_id === queueId);
      if (!targetQ) {
        return {
          success: false,
          message: 'Target vehicle is no longer active in this route queue.',
        };
      }

      const routeMeta = routes.find((r) => r.route_id === targetQ.route_id);
      const terminalMeta = terminals.find((t) => t.terminal_id === targetQ.terminal_id);
      const nowMs = Date.now();

      if (currentUser.trust_score < 1.0) {
        return {
          success: false,
          message: 'Reporting privilege suspended due to low Trust Score (< 1.0).',
        };
      }

      if (fromActiveRide) {
        if (!activeRide || activeRide.queue_id !== queueId) {
          return { success: false, message: 'You are not currently riding this vehicle.' };
        }
        const proximity = evaluateCorridorProximity({
          userLatLong,
          route: routeMeta,
          terminal: terminalMeta,
          locationSource,
          isSimulatedInTerminal,
          selectedTerminalId,
        });
        if (proximity.isFarOffRoute) {
          endRide('left_route');
          return {
            success: false,
            message: `Auto-released ride: you are ${proximity.distanceMeters}m away from the ${routeMeta?.route_code || 'route'} corridor.`,
          };
        }
        const movement = checkMovementConsistency({
          prevLatLong: activeRide.last_update_latlong,
          prevTimestampIso: activeRide.last_reported_at || activeRide.boarded_at,
          currentLatLong: userLatLong,
          nowMs,
          locationSource,
          corridorProximity: proximity,
        });
        if (!movement.isConsistent) {
          return {
            success: false,
            message: movement.reason || 'Movement consistency check failed for this ride update.',
          };
        }
      } else if (!isInsideTerminalGeofence) {
        const proximity = evaluateCorridorProximity({
          userLatLong,
          route: routeMeta,
          terminal: terminalMeta,
          locationSource,
          isSimulatedInTerminal,
          selectedTerminalId,
        });
        if (proximity.isFarOffRoute) {
          return {
            success: false,
            message: `Location check: You are ${distanceToTerminalMeters}m from the terminal and off the ${routeMeta?.route_code || 'BW'} corridor. Select your stop or board the jeepney first.`,
          };
        }
      }

      // 3-minute per-vehicle/bay cooldown (or 90s while actively riding)
      if (fromActiveRide) {
        const rideCooldownKey = `ride:${targetQ.queue_id}`;
        const lastRideUpdate = rateLimitMap[rideCooldownKey] || 0;
        const rideElapsed = nowMs - lastRideUpdate;
        if (rideElapsed < RIDE_UPDATE_COOLDOWN_MS) {
          const remainingSec = Math.ceil((RIDE_UPDATE_COOLDOWN_MS - rideElapsed) / 1000);
          return {
            success: false,
            message: `Please wait ${Math.floor(remainingSec / 60)}m ${remainingSec % 60}s before sending another seat update on this ride.`,
          };
        }
      } else {
        const routeCooldownTime = rateLimitMap[targetQ.route_id] || 0;
        const vehicleCooldownTime = rateLimitMap[targetQ.vehicle_id] || 0;
        const lastReportTime = Math.max(routeCooldownTime, vehicleCooldownTime);
        const elapsed = nowMs - lastReportTime;
        if (elapsed < REPORT_COOLDOWN_MS) {
          const remainingSec = Math.ceil((REPORT_COOLDOWN_MS - elapsed) / 1000);
          return {
            success: false,
            message: `3-minute cooldown active: wait ${Math.floor(remainingSec / 60)}m ${remainingSec % 60}s before updating this route again.`,
          };
        }
      }

      const anomaly = detectReportAnomaly({
        incomingStatus: occupancy,
        incomingTrust: currentUser.trust_score,
        queueId: targetQ.queue_id,
        vehicleId: targetQ.vehicle_id,
        existingReports: reports,
        users,
        nowMs,
      });

      const reportWeight = computeReportWeight(
        'Passenger_Crowdsourced',
        currentUser.trust_score,
        0,
        anomaly.isAnomaly,
        false
      );

      const canEarnPoints = !anomaly.isAnomaly && dailyPointsEarned < DAILY_POINTS_CAP;
      const pointsAwarded = canEarnPoints ? POINTS_PER_VALID_REPORT : 0;

      const nowIso = new Date(nowMs).toISOString();
      const reportId = `rep-user-${nowMs}`;
      const reporterName = fromActiveRide
        ? `${currentUser.full_name} (On Board)`
        : currentUser.full_name;

      const newReport: Occupancy_Report = {
        report_id: reportId,
        queue_id: targetQ.queue_id,
        vehicle_id: targetQ.vehicle_id,
        reporter_id: currentUser.user_id,
        reporter_name: reporterName,
        reporter_type: 'Passenger_Crowdsourced',
        reported_occupancy: occupancy,
        reported_count: passengerCount,
        reporter_latlong: `${userLatLong.lat.toFixed(5)},${userLatLong.lng.toFixed(5)}`,
        reporter_trust_score: currentUser.trust_score,
        report_weight: reportWeight,
        is_anomaly: anomaly.isAnomaly,
        anomaly_reason: anomaly.reason,
        flagged_inaccurate: false,
        flagged_count: 0,
        points_awarded: pointsAwarded,
        is_valid: !anomaly.isAnomaly,
        timestamp: nowIso,
      };

      const nextReports = [newReport, ...reports];
      setLocalReports((prev) => [newReport, ...prev]);

      // Write verified report to Firestore
      if (firebaseUser) {
        const fsPayload: Record<string, unknown> = {
          reportId,
          queueId: targetQ.queue_id,
          routeId: targetQ.route_id,
          vehicleId: targetQ.vehicle_id,
          terminalId: targetQ.terminal_id,
          reporterId: firebaseUser.uid,
          reporterName: reporterName.slice(0, 100),
          reporterType: 'Passenger_Crowdsourced',
          reportedOccupancy: occupancy,
          reporterTrustScore: Math.max(0.5, Math.min(5.0, currentUser.trust_score)),
          reportWeight: Math.max(0, Math.min(10, reportWeight)),
          isAnomaly: Boolean(anomaly.isAnomaly),
          flaggedInaccurate: false,
          flaggedCount: 0,
          pointsAwarded,
          isValid: !anomaly.isAnomaly,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (typeof passengerCount === 'number') {
          fsPayload.reportedCount = Math.max(0, Math.min(80, Math.round(passengerCount)));
        }
        if (anomaly.reason) {
          fsPayload.anomalyReason = anomaly.reason.slice(0, 240);
        }
        void setDoc(doc(db, 'occupancy_reports', reportId), fsPayload).catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('permission-denied')) {
            handleFirestoreError(err, OperationType.CREATE, `occupancy_reports/${reportId}`);
          }
        });
      }

      const consensus = computeQueueConsensus({
        queueId: targetQ.queue_id,
        fallbackStatus: targetQ.current_occupancy_status,
        reports: nextReports,
        users,
        nowMs,
      });

      const activeVeh = vehicles.find((v) => v.vehicle_id === targetQ.vehicle_id);
      const maxCap = activeVeh ? activeVeh.max_passenger_capacity : 18;
      const targetStatus = consensus.consensusStatus;
      const resolvedCount =
        !anomaly.isAnomaly &&
        targetStatus === occupancy &&
        typeof passengerCount === 'number'
          ? Math.max(0, Math.min(maxCap, passengerCount))
          : targetStatus === targetQ.current_occupancy_status
          ? targetQ.current_passenger_count
          : targetStatus === 'Puno'
          ? maxCap
          : targetStatus === 'Kalahati'
          ? Math.round(maxCap * 0.65)
          : Math.round(maxCap * 0.25);

      setLocalQueues((prev) =>
        prev.map((q) =>
          q.queue_id === targetQ.queue_id
            ? {
                ...q,
                current_occupancy_status: targetStatus,
                current_passenger_count: resolvedCount,
              }
            : q
        )
      );

      // Update terminal_queues doc in Firestore if it already exists
      if (firebaseUser && firestoreQueues[targetQ.queue_id]) {
        void updateDoc(doc(db, 'terminal_queues', targetQ.queue_id), {
          currentOccupancyStatus: targetStatus,
          currentPassengerCount: resolvedCount,
          lastReporterId: firebaseUser.uid,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      setRateLimitMap((prev) => ({
        ...prev,
        ...(fromActiveRide
          ? { [`ride:${targetQ.queue_id}`]: nowMs }
          : { [targetQ.route_id]: nowMs, [targetQ.vehicle_id]: nowMs }),
      }));

      if (fromActiveRide && activeRide && activeRide.queue_id === targetQ.queue_id) {
        persistActiveRide({
          ...activeRide,
          last_confirmed_at: nowIso,
          last_reported_at: nowIso,
          last_update_latlong: { ...userLatLong },
          updates_submitted: activeRide.updates_submitted + 1,
          consistency_status:
            locationSource === 'gps'
              ? 'gps_corridor_checked'
              : locationSource === 'preset'
              ? 'verified_on_route'
              : 'demo_location_anchored',
        });
      }

      if (canEarnPoints) {
        const nextDailyPts = Math.min(DAILY_POINTS_CAP, dailyPointsEarned + POINTS_PER_VALID_REPORT);
        const nextTrust = Math.min(5.0, Number((currentUser.trust_score + 0.1).toFixed(1)));
        setDailyPointsEarned(nextDailyPts);
        setUsers((prev) =>
          prev.map((u) =>
            u.user_id === currentUser.user_id ? { ...u, trust_score: nextTrust } : u
          )
        );
        if (firebaseUser) {
          void updateDoc(doc(db, 'users', firebaseUser.uid), {
            dailyPointsEarned: nextDailyPts,
            dailyPointsDate: todayDateKey(),
            trustScore: nextTrust,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }

      if (!anomaly.isAnomaly) {
        try {
          confetti({
            particleCount: 45,
            spread: 55,
            origin: { y: 0.8 },
            colors: ['#0A5A70', '#19D3A2', '#1597B3'],
          });
        } catch {
          // ignore
        }
        triggerHaptic(15);
        playChime('report');
        pushToast(`Thanks! Reported ${occupancy} on ${routeMeta?.route_code || 'Bauan – Batangas'}`, 'success');
      } else {
        playChime('bell');
        pushToast('Outlier report marked unverified to protect consensus.', 'warning');
      }

      if (anomaly.isAnomaly) {
        return {
          success: true,
          isAnomaly: true,
          pointsAwarded: 0,
          message: `${anomaly.reason}. Marked unverified (0 pts); verified consensus kept at ${targetStatus}.`,
        };
      }

      if (dailyPointsEarned >= DAILY_POINTS_CAP) {
        return {
          success: true,
          isAnomaly: false,
          pointsAwarded: 0,
          message: `Report submitted! Daily cap (${DAILY_POINTS_CAP}/${DAILY_POINTS_CAP} pts) reached.`,
        };
      }

      return {
        success: true,
        isAnomaly: false,
        pointsAwarded,
        message: `Report submitted! +${pointsAwarded} pts & +0.1 Trust Score.`,
      };
    },
    [
      firebaseUser,
      pitchModeEnabled,
      queues,
      routes,
      terminals,
      currentUser,
      activeRide,
      userLatLong,
      locationSource,
      isSimulatedInTerminal,
      selectedTerminalId,
      isInsideTerminalGeofence,
      distanceToTerminalMeters,
      rateLimitMap,
      reports,
      users,
      dailyPointsEarned,
      vehicles,
      firestoreQueues,
      endRide,
      persistActiveRide,
      triggerHaptic,
      playChime,
      pushToast,
    ]
  );

  const submitOccupancyReport = useCallback(
    (routeId: string, occupancy: OccupancyStatus, passengerCount?: number) => {
      const activeQ = queues.find(
        (q) => q.route_id === routeId && q.dispatch_status === 'Active_Boarding'
      );
      if (!activeQ) {
        return {
          success: false,
          message: 'No active vehicle currently boarding for this route right now.',
        };
      }
      return submitVehicleOccupancyReport({
        queueId: activeQ.queue_id,
        occupancy,
        passengerCount,
        fromActiveRide: false,
      });
    },
    [queues, submitVehicleOccupancyReport]
  );

  const boardVehicle = useCallback(
    (queueId: string) => {
      if (currentUser.trust_score < 1.0) {
        return {
          success: false,
          message: 'Boarding check-in unavailable while Trust Score is suspended (< 1.0).',
        };
      }

      const targetQ = queues.find(
        (q) =>
          q.queue_id === queueId &&
          q.dispatch_status !== 'Departed' &&
          q.dispatch_status !== 'Cancelled'
      );
      if (!targetQ) {
        return { success: false, message: 'This vehicle is no longer active for boarding.' };
      }

      const routeMeta = routes.find((r) => r.route_id === targetQ.route_id);
      const terminalMeta = terminals.find((t) => t.terminal_id === targetQ.terminal_id);
      const vehicleMeta = vehicles.find((v) => v.vehicle_id === targetQ.vehicle_id);

      const proximity = evaluateCorridorProximity({
        userLatLong,
        route: routeMeta,
        terminal: terminalMeta,
        locationSource,
        isSimulatedInTerminal,
        selectedTerminalId,
      });

      if (proximity.isFarOffRoute) {
        return {
          success: false,
          message: `Off-route check: You are ${proximity.distanceMeters}m away from the ${routeMeta?.route_code || 'selected'} corridor. Select your corridor stop or enable GPS near the route to board.`,
        };
      }

      const nowIso = new Date().toISOString();
      const nextRide: ActiveRideSession = {
        ride_id: `ride-${Date.now()}`,
        queue_id: targetQ.queue_id,
        vehicle_id: targetQ.vehicle_id,
        route_id: targetQ.route_id,
        terminal_id: targetQ.terminal_id,
        bay_number: targetQ.bay_number,
        plate_number: vehicleMeta?.plate_number || 'DXA-0000',
        body_number: vehicleMeta?.body_number?.split('(')[0]?.trim() || routeMeta?.route_code || 'Bauan – Batangas',
        route_code: routeMeta?.route_code || 'Bauan – Batangas',
        route_name: routeMeta?.route_name || 'Bauan – Batangas Corridor',
        max_capacity: vehicleMeta?.max_passenger_capacity || 18,
        boarded_at: nowIso,
        last_confirmed_at: nowIso,
        last_update_latlong: { ...userLatLong },
        updates_submitted: 0,
        consistency_status:
          locationSource === 'gps'
            ? 'gps_corridor_checked'
            : locationSource === 'preset'
            ? 'verified_on_route'
            : 'demo_location_anchored',
      };

      setRideReleaseNotice(null);
      setRideObservedActiveOrDeparted(targetQ.dispatch_status === 'Active_Boarding');
      persistActiveRide(nextRide);

      if (targetQ.terminal_id !== selectedTerminalId) {
        setSelectedTerminalIdState(targetQ.terminal_id);
      }

      triggerHaptic(15);
      playChime('report');
      pushToast(`Boarded ${nextRide.plate_number} (${nextRide.route_code}). Tap seats anytime along your trip.`, 'success');
      return {
        success: true,
        message: `Boarded ${nextRide.plate_number} (${nextRide.body_number}) on ${nextRide.route_code}.`,
      };
    },
    [
      currentUser.trust_score,
      queues,
      routes,
      terminals,
      vehicles,
      userLatLong,
      locationSource,
      isSimulatedInTerminal,
      selectedTerminalId,
      persistActiveRide,
      triggerHaptic,
      playChime,
      pushToast,
    ]
  );

  const submitActiveRideOccupancy = useCallback(
    (occupancy: OccupancyStatus, passengerCount?: number) => {
      if (!activeRide) {
        return {
          success: false,
          message: 'No active ride selected. Tap "Track this jeepney" first.',
        };
      }
      return submitVehicleOccupancyReport({
        queueId: activeRide.queue_id,
        occupancy,
        passengerCount,
        fromActiveRide: true,
      });
    },
    [activeRide, submitVehicleOccupancyReport]
  );

  useEffect(() => {
    if (!activeRide) return;

    const rideQueue = queues.find((q) => q.queue_id === activeRide.queue_id);
    if (!rideQueue || rideQueue.dispatch_status === 'Cancelled') {
      endRide('vehicle_completed');
      return;
    }

    if (rideQueue.dispatch_status === 'Active_Boarding' || rideQueue.dispatch_status === 'Departed') {
      if (!rideObservedActiveOrDeparted) {
        setRideObservedActiveOrDeparted(true);
      }
    }

    if (
      rideObservedActiveOrDeparted &&
      rideQueue.dispatch_status === 'Waiting_In_Holding' &&
      rideQueue.current_passenger_count === 0
    ) {
      endRide('vehicle_completed');
      return;
    }

    const rideRoute = routes.find((r) => r.route_id === activeRide.route_id);
    const rideTerminal = terminals.find((t) => t.terminal_id === activeRide.terminal_id);

    if (rideQueue.dispatch_status === 'Departed' && rideQueue.departed_at) {
      const departedAtMs = new Date(rideQueue.departed_at).getTime();
      const transitWindowMs = ((rideRoute?.estimated_transit_minutes || 25) + 10) * 60000;
      if (currentTimeMs - departedAtMs > transitWindowMs) {
        endRide('vehicle_completed');
        return;
      }
    }

    const lastConfirmedMs = new Date(activeRide.last_confirmed_at || activeRide.boarded_at).getTime();
    if (currentTimeMs - lastConfirmedMs > MAX_RIDE_DURATION_MS) {
      endRide('expired');
      return;
    }

    const proximity = evaluateCorridorProximity({
      userLatLong,
      route: rideRoute,
      terminal: rideTerminal,
      locationSource,
      isSimulatedInTerminal,
      selectedTerminalId,
    });
    if (proximity.isFarOffRoute) {
      endRide('left_route');
    }
  }, [
    activeRide,
    queues,
    routes,
    terminals,
    currentTimeMs,
    userLatLong,
    locationSource,
    isSimulatedInTerminal,
    selectedTerminalId,
    rideObservedActiveOrDeparted,
    endRide,
  ]);

  const setSimulatedTrustScore = useCallback(
    (score: number) => {
      const clamped = Math.max(0.5, Math.min(5.0, Number(score.toFixed(1))));
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === currentUser.user_id ? { ...u, trust_score: clamped } : u
        )
      );
      playChime('click');
    },
    [currentUser.user_id, playChime]
  );

  const simulateTripperReport = useCallback(
    (routeId?: string) => {
      const targetRouteId =
        routeId ||
        routes.find((r) => r.terminal_id === selectedTerminalId)?.route_id ||
        routes[0]?.route_id;
      const activeQ = queues.find(
        (q) => q.route_id === targetRouteId && q.dispatch_status === 'Active_Boarding'
      );
      if (!activeQ) {
        return { success: false, message: 'No active boarding vehicle found to test.' };
      }

      const oppositeStatus: OccupancyStatus =
        activeQ.current_occupancy_status === 'Puno' ? 'Maluwag' : 'Puno';
      const nowMs = Date.now();
      const tripperTrust = 1.2;

      const anomaly = detectReportAnomaly({
        incomingStatus: oppositeStatus,
        incomingTrust: tripperTrust,
        queueId: activeQ.queue_id,
        vehicleId: activeQ.vehicle_id,
        existingReports: reports,
        users,
        nowMs,
      });

      const isBlockedAsAnomaly = anomaly.isAnomaly || true;
      const tripperReport: Occupancy_Report = {
        report_id: `rep-tripper-${nowMs}`,
        queue_id: activeQ.queue_id,
        vehicle_id: activeQ.vehicle_id,
        reporter_id: 'usr-tripper-demo',
        reporter_name: 'New Account (Tripper Test)',
        reporter_type: 'Passenger_Crowdsourced',
        reported_occupancy: oppositeStatus,
        reporter_trust_score: tripperTrust,
        report_weight: computeReportWeight('Passenger_Crowdsourced', tripperTrust, 0, isBlockedAsAnomaly, false),
        is_anomaly: isBlockedAsAnomaly,
        anomaly_reason:
          anomaly.reason ||
          `Low-trust (1.2) outlier "${oppositeStatus}" conflicts with current consensus`,
        flagged_inaccurate: false,
        flagged_count: 0,
        points_awarded: 0,
        is_valid: false,
        timestamp: new Date(nowMs).toISOString(),
      };

      const nextReports = [tripperReport, ...reports];
      setLocalReports((prev) => [tripperReport, ...prev]);

      const consensus = computeQueueConsensus({
        queueId: activeQ.queue_id,
        fallbackStatus: activeQ.current_occupancy_status,
        reports: nextReports,
        users,
        nowMs,
      });

      const activeVeh = vehicles.find((v) => v.vehicle_id === activeQ.vehicle_id);
      const maxCap = activeVeh ? activeVeh.max_passenger_capacity : 18;
      setLocalQueues((prev) =>
        prev.map((q) =>
          q.queue_id === activeQ.queue_id && q.current_occupancy_status !== consensus.consensusStatus
            ? {
                ...q,
                current_occupancy_status: consensus.consensusStatus,
                current_passenger_count:
                  consensus.consensusStatus === 'Puno'
                    ? maxCap
                    : consensus.consensusStatus === 'Kalahati'
                    ? Math.round(maxCap * 0.65)
                    : Math.round(maxCap * 0.25),
              }
            : q
        )
      );

      playChime('bell');
      return {
        success: true,
        message: `Tripper report ("${oppositeStatus}", Trust 1.2) caught & marked unverified — consensus stayed ${consensus.consensusStatus}.`,
      };
    },
    [routes, selectedTerminalId, queues, reports, users, vehicles, playChime]
  );

  const flagInaccurateReport = useCallback(
    (reportId?: string) => {
      const targetReport = reportId
        ? reports.find((r) => r.report_id === reportId)
        : reports.find(
            (r) =>
              !r.flagged_inaccurate &&
              r.reporter_type === 'Passenger_Crowdsourced' &&
              queues.some(
                (q) =>
                  q.queue_id === r.queue_id &&
                  q.terminal_id === selectedTerminalId &&
                  q.dispatch_status === 'Active_Boarding'
              )
          ) || reports.find((r) => !r.flagged_inaccurate && r.reporter_type === 'Passenger_Crowdsourced');

      if (!targetReport) {
        return { success: false, message: 'No active crowdsourced report to flag right now.' };
      }

      const nextReports = reports.map((r) =>
        r.report_id === targetReport.report_id
          ? {
              ...r,
              flagged_inaccurate: true,
              flagged_count: (r.flagged_count || 0) + 1,
              is_valid: false,
              is_anomaly: true,
              anomaly_reason: 'Flagged as inaccurate by commuter/moderator',
              report_weight: 0,
            }
          : r
      );

      setLocalReports((prev) =>
        prev.map((r) =>
          r.report_id === targetReport.report_id
            ? {
                ...r,
                flagged_inaccurate: true,
                flagged_count: (r.flagged_count || 0) + 1,
                is_valid: false,
                is_anomaly: true,
                anomaly_reason: 'Flagged as inaccurate by commuter/moderator',
                report_weight: 0,
              }
            : r
        )
      );

      if (firebaseUser && firestoreReports.some((r) => r.report_id === targetReport.report_id)) {
        void updateDoc(doc(db, 'occupancy_reports', targetReport.report_id), {
          flaggedInaccurate: true,
          flaggedCount: (targetReport.flagged_count || 0) + 1,
          isValid: false,
          isAnomaly: true,
          anomalyReason: 'Flagged as inaccurate by commuter/moderator',
          reportWeight: 0,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === targetReport.reporter_id
            ? { ...u, trust_score: Math.max(0.5, Number((u.trust_score - 0.4).toFixed(1))) }
            : u
        )
      );

      if (targetReport.reporter_id === currentUser.user_id && (targetReport.points_awarded || 0) > 0) {
        setDailyPointsEarned((prev) => Math.max(0, prev - (targetReport.points_awarded || 0)));
      }

      const affectedQ = queues.find((q) => q.queue_id === targetReport.queue_id);
      if (affectedQ) {
        const consensus = computeQueueConsensus({
          queueId: affectedQ.queue_id,
          fallbackStatus: affectedQ.current_occupancy_status,
          reports: nextReports,
          users,
          nowMs: Date.now(),
        });
        const veh = vehicles.find((v) => v.vehicle_id === affectedQ.vehicle_id);
        const maxCap = veh ? veh.max_passenger_capacity : 18;
        setLocalQueues((prev) =>
          prev.map((q) =>
            q.queue_id === affectedQ.queue_id
              ? {
                  ...q,
                  current_occupancy_status: consensus.consensusStatus,
                  current_passenger_count:
                    consensus.consensusStatus === q.current_occupancy_status
                      ? q.current_passenger_count
                      : consensus.consensusStatus === 'Puno'
                      ? maxCap
                      : consensus.consensusStatus === 'Kalahati'
                      ? Math.round(maxCap * 0.65)
                      : Math.round(maxCap * 0.25),
                }
              : q
          )
        );
      }

      playChime('bell');
      pushToast('Report flagged as inaccurate. Consensus recalculated.', 'warning');
      return {
        success: true,
        message: `Flagged ${targetReport.reporter_name || 'report'} as inaccurate (-0.4 Trust). Consensus recalculated.`,
      };
    },
    [reports, firestoreReports, queues, selectedTerminalId, currentUser.user_id, firebaseUser, users, vehicles, playChime, pushToast]
  );

  const sendSmsCommand = useCallback(
    (rawText: string, senderPhone = '+639178889900') => {
      const clean = rawText.trim().toUpperCase();
      let parsedStatus: OccupancyStatus | undefined;
      let parsedIdentifier: string | undefined;
      let isSuccess = false;
      let errorReason: string | undefined;

      if (clean.includes('PUNO') || clean.includes('FULL')) parsedStatus = 'Puno';
      else if (clean.includes('KALAHATI') || clean.includes('HALF')) parsedStatus = 'Kalahati';
      else if (clean.includes('MALUWAG') || clean.includes('EMPTY')) parsedStatus = 'Maluwag';

      let targetQueue: Queue_Entry | undefined;

      for (const v of vehicles) {
        const shortBody = v.body_number.split('(')[0].trim().toUpperCase();
        if (
          clean.includes(v.body_number.toUpperCase()) ||
          clean.includes(shortBody) ||
          clean.includes(v.plate_number.replace('-', '').toUpperCase()) ||
          clean.includes(v.plate_number.toUpperCase())
        ) {
          parsedIdentifier = shortBody;
          targetQueue = queues.find(
            (q) => q.vehicle_id === v.vehicle_id && q.dispatch_status === 'Active_Boarding'
          );
          break;
        }
      }

      if (!targetQueue) {
        const routeMatch = clean.match(/ROUTE\s*(\d+)/i) || clean.match(/BAY\s*(\d+)/i);
        if (routeMatch) {
          const slotNum = parseInt(routeMatch[1], 10);
          const matchedRoute = routes.find(
            (r) =>
              r.terminal_id === selectedTerminalId &&
              queues.some((q) => q.route_id === r.route_id && q.bay_number === slotNum)
          );
          parsedIdentifier = matchedRoute?.route_code || `Route ${slotNum}`;
          targetQueue = queues.find(
            (q) =>
              q.terminal_id === selectedTerminalId &&
              q.bay_number === slotNum &&
              q.dispatch_status === 'Active_Boarding'
          );
        } else {
          const signboardKeywords: Array<{ kw: string; slot: number; label: string }> = [
            { kw: 'LEMERY', slot: 2, label: 'Lemery – Batangas' },
            { kw: 'MABINI', slot: 3, label: 'Mabini – Batangas' },
            { kw: 'BAUAN', slot: 1, label: 'Bauan – Batangas' },
          ];
          const foundKeyword = signboardKeywords.find((k) => clean.includes(k.kw));
          if (foundKeyword) {
            parsedIdentifier = foundKeyword.label;
            targetQueue = queues.find(
              (q) =>
                q.terminal_id === selectedTerminalId &&
                q.bay_number === foundKeyword.slot &&
                q.dispatch_status === 'Active_Boarding'
            );
          }
        }
      }

      if (parsedStatus && targetQueue) {
        isSuccess = true;
        setLocalQueues((prev) =>
          prev.map((q) => {
            if (q.queue_id === targetQueue!.queue_id) {
              const veh = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
              const cap = veh ? veh.max_passenger_capacity : 18;
              let count = q.current_passenger_count;
              if (parsedStatus === 'Puno') count = cap;
              if (parsedStatus === 'Kalahati') count = Math.round(cap * 0.6);
              if (parsedStatus === 'Maluwag') count = Math.round(cap * 0.25);
              return { ...q, current_occupancy_status: parsedStatus!, current_passenger_count: count };
            }
            return q;
          })
        );

        const smsReport: Occupancy_Report = {
          report_id: `rep-sms-${Date.now()}`,
          queue_id: targetQueue.queue_id,
          vehicle_id: targetQueue.vehicle_id,
          reporter_id: 'sms-gateway-22565',
          reporter_name: `SMS Driver (${senderPhone})`,
          reporter_type: 'SMS_Shortcode',
          reported_occupancy: parsedStatus,
          is_valid: true,
          timestamp: new Date().toISOString(),
        };
        setLocalReports((prev) => [smsReport, ...prev]);
        playChime('bell');
      } else {
        errorReason = !parsedStatus
          ? 'Missing keyword (Use: PUNO, KALAHATI, or MALUWAG)'
          : 'Could not match vehicle body/plate number or active signboard route';
      }

      const newSms: SmsMessage = {
        id: `sms-${Date.now()}`,
        phone: senderPhone,
        raw_text: rawText,
        parsed_status: parsedStatus,
        parsed_identifier: parsedIdentifier,
        is_success: isSuccess,
        error_reason: errorReason,
        timestamp: new Date().toISOString(),
      };
      setSmsMessages((prev) => [newSms, ...prev]);

      return {
        success: isSuccess,
        message: isSuccess
          ? `SMS 22565 parsed successfully: Set ${parsedIdentifier} to ${parsedStatus}`
          : `SMS Error: ${errorReason}`,
      };
    },
    [vehicles, queues, routes, selectedTerminalId, playChime]
  );

  const [claimedVouchers, setClaimedVouchers] = useState<string[]>([]);

  const recordAdClick = useCallback((campaignId: string) => {
    setAds((prev) =>
      prev.map((a) => (a.campaign_id === campaignId ? { ...a, click_count: a.click_count + 1 } : a))
    );
  }, []);

  const claimVoucher = useCallback(
    (campaignId: string) => {
      setClaimedVouchers((prev) => (prev.includes(campaignId) ? prev : [...prev, campaignId]));
      setAds((prev) =>
        prev.map((a) =>
          a.campaign_id === campaignId
            ? {
                ...a,
                click_count: a.click_count + 1,
                redemption_count: (a.redemption_count || 0) + 1,
              }
            : a
        )
      );

      try {
        confetti({
          particleCount: 40,
          spread: 50,
          origin: { y: 0.7 },
          colors: ['#0A5A70', '#19D3A2', '#F59E0B'],
        });
      } catch {
        // ignore
      }

      triggerHaptic(15);
      playChime('report');
      pushToast('Perk voucher saved to your wallet!', 'success');
    },
    [triggerHaptic, playChime, pushToast]
  );

  const addMerchantVoucher = useCallback(
    (
      newVoucher: Omit<
        Ad_Campaign,
        'campaign_id' | 'click_count' | 'impression_count' | 'is_active' | 'redemption_count'
      >
    ) => {
      const createdAd: Ad_Campaign = {
        ...newVoucher,
        campaign_id: `ad-${Date.now()}`,
        is_active: true,
        click_count: 0,
        impression_count: 0,
        redemption_count: 0,
      };
      setAds((prev) => [createdAd, ...prev]);
      playChime('bell');
      return createdAd;
    },
    [playChime]
  );

  const toggleEmergencyPause = useCallback(() => {
    setIsEmergencyPaused((p) => !p);
    playChime('bell');
  }, [playChime]);

  const toggleAutoSimulation = useCallback(() => {
    setIsAutoSimulationActive((p) => !p);
    playChime('click');
  }, [playChime]);

  const applySimulationPreset = useCallback(
    (preset: SimulationPreset) => {
      setSimulationPreset(preset);
      const now = Date.now();
      const presetTargets: Record<SimulationPreset, Record<string, { pax: number; etaMins: number }>> = {
        steady: {
          'q-bau-01': { pax: 10, etaMins: 6 },
          'q-bau-03': { pax: 8, etaMins: 7 },
          'q-bau-05': { pax: 5, etaMins: 8 },
          'q-bat-01': { pax: 9, etaMins: 6 },
          'q-bat-02': { pax: 6, etaMins: 8 },
          'q-bat-03': { pax: 8, etaMins: 7 },
        },
        rush_hour: {
          'q-bau-01': { pax: 19, etaMins: 2 },
          'q-bau-03': { pax: 17, etaMins: 1 },
          'q-bau-05': { pax: 14, etaMins: 2 },
          'q-bat-01': { pax: 18, etaMins: 2 },
          'q-bat-02': { pax: 15, etaMins: 3 },
          'q-bat-03': { pax: 14, etaMins: 2 },
        },
        transfer_peak: {
          'q-bau-01': { pax: 20, etaMins: 2 },
          'q-bau-03': { pax: 12, etaMins: 4 },
          'q-bau-05': { pax: 13, etaMins: 3 },
          'q-bat-01': { pax: 20, etaMins: 2 },
          'q-bat-02': { pax: 10, etaMins: 5 },
          'q-bat-03': { pax: 12, etaMins: 3 },
        },
      };
      const targets = presetTargets[preset];

      setLocalQueues((prev) =>
        prev.map((q) => {
          const veh = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
          const max = veh ? veh.max_passenger_capacity : 18;
          const target = targets[q.queue_id];

          if (target) {
            const clamped = Math.min(max, Math.max(0, target.pax));
            const ratio = clamped / max;
            const status: OccupancyStatus = ratio > 0.8 ? 'Puno' : ratio > 0.4 ? 'Kalahati' : 'Maluwag';
            return {
              ...q,
              dispatch_status: 'Active_Boarding',
              position_in_queue: 1,
              current_passenger_count: clamped,
              current_occupancy_status: status,
              estimated_dispatch_time: new Date(now + Math.round(target.etaMins * 60000)).toISOString(),
            };
          }
          if (q.dispatch_status === 'Next_In_Line') {
            return {
              ...q,
              current_passenger_count: 0,
              current_occupancy_status: 'Maluwag',
              estimated_dispatch_time: new Date(now + 1000 * 60 * 11).toISOString(),
            };
          }
          if (q.dispatch_status === 'Waiting_In_Holding' || q.dispatch_status === 'Departed') {
            return {
              ...q,
              dispatch_status: 'Waiting_In_Holding',
              position_in_queue: 3,
              current_passenger_count: 0,
              current_occupancy_status: 'Maluwag',
              estimated_dispatch_time: new Date(now + 1000 * 60 * 18).toISOString(),
            };
          }
          return q;
        })
      );

      if (preset !== 'steady') setIsAutoSimulationActive(true);
      playChime('bell');
    },
    [vehicles, playChime]
  );

  const resetDemoData = useCallback(() => {
    const now = Date.now();
    const etaOffsetsMins: Record<string, number> = {
      'q-bau-01': 5,
      'q-bau-02': 11,
      'q-bau-02b': 18,
      'q-bau-03': 2,
      'q-bau-04': 9,
      'q-bau-04b': 16,
      'q-bau-05': 6,
      'q-bau-06': 13,
      'q-bau-06b': 20,
      'q-bat-01': 5,
      'q-bat-01b': 11,
      'q-bat-02': 7,
      'q-bat-02b': 14,
      'q-bat-03': 8,
      'q-bat-03b': 16,
    };

    setLocalQueues(
      INITIAL_QUEUES.map((q) => ({
        ...q,
        estimated_dispatch_time: new Date(now + (etaOffsetsMins[q.queue_id] ?? 8) * 60000).toISOString(),
        joined_queue_at: new Date(now - 5 * 60000).toISOString(),
      }))
    );

    setLocalReports(
      INITIAL_REPORTS.map((r, i) => ({
        ...r,
        timestamp: new Date(now - (i === 6 ? 26 * 60000 : (i + 1) * 90000)).toISOString(),
      }))
    );

    setAds(INITIAL_ADS);
    setUsers(INITIAL_USERS);
    setClaimedVouchers([]);
    setRateLimitMap({});
    setDailyPointsEarned(0);
    setIsEmergencyPaused(false);
    setIsAutoSimulationActive(false);
    setSimulationPreset('steady');
    setSelectedTerminalIdState('term-bauan-pob');
    setActiveBayNumber(1);
    setSelectedMapBay(1);
    setLocationSource('simulated');
    setGpsError(null);
    setIsSimulatedInTerminalState(true);
    setCurrentTimeMs(now);
    setTrafficSimModeState('auto');
    setTrafficUpdatedAtMs(now);
    setHeldBayNumbers([]);
    setFocusedHotspotId(null);
    setTrafficError(null);
    persistActiveRide(null);
    setRideReleaseNotice(null);
    setRideObservedActiveOrDeparted(false);
    persistOfflineCorridorStops();
    playChime('bell');
    pushToast('Demo queues, cooldowns & reports restored.', 'info');
  }, [persistActiveRide, playChime, pushToast]);

  const setShowTrafficLayer = useCallback((show: boolean) => {
    setShowTrafficLayerState(show);
    setTrafficUpdatedAtMs(Date.now());
  }, []);

  const setTrafficSimMode = useCallback(
    (mode: TrafficSimulationMode) => {
      setTrafficSimModeState(mode);
      setTrafficUpdatedAtMs(Date.now());
      setTrafficApiStatus(
        mode === 'auto' ? (Object.keys(liveRoutesTraffic).length > 0 ? 'live' : 'simulated') : 'simulated'
      );
      playChime('click');
    },
    [liveRoutesTraffic, playChime]
  );

  const updateLiveRoutesTraffic = useCallback((summary: RouteLiveTrafficSummary) => {
    setLiveRoutesTraffic((prev) => ({ ...prev, [summary.corridorLeg]: summary }));
    setTrafficUpdatedAtMs(summary.fetchedAtMs || Date.now());
  }, []);

  const forceRefreshTraffic = useCallback(() => {
    const now = Date.now();
    setTrafficUpdatedAtMs(now);
    setCurrentTimeMs(now);
    setTrafficRefreshNonce((n) => n + 1);
    playChime('click');
  }, [playChime]);

  const hotspotsLive = useMemo(
    () =>
      computeHotspotsLive({
        queues,
        reports,
        liveRoutesTraffic,
        trafficSimMode,
        snapshots: trafficSnapshots,
        updatedAtMs: trafficUpdatedAtMs,
        nowMs: currentTimeMs,
      }),
    [queues, reports, liveRoutesTraffic, trafficSimMode, trafficSnapshots, trafficUpdatedAtMs, currentTimeMs]
  );

  const trafficSegments = useMemo(
    () => computeTrafficSegments(hotspotsLive, trafficSimMode),
    [hotspotsLive, trafficSimMode]
  );

  const trafficEtaMultiplier = useMemo(() => {
    const avgScore =
      hotspotsLive.length > 0
        ? Math.round(hotspotsLive.reduce((s, h) => s + h.congestionScore, 0) / hotspotsLive.length)
        : 35;
    const activeLegKey = selectedTerminalId === 'term-bauan-pob' ? 'outbound' : 'return';
    const liveSummary = liveRoutesTraffic[activeLegKey] || Object.values(liveRoutesTraffic)[0];
    return getTrafficMultiplierForModeAndScore(trafficSimMode, avgScore, liveSummary);
  }, [hotspotsLive, trafficSimMode, liveRoutesTraffic, selectedTerminalId]);

  const focusHotspotOnMap = useCallback(
    (hotspotId: string) => {
      setSelectedHotspotId(hotspotId);
      setFocusedHotspotId(hotspotId);
      setShowTrafficLayerState(true);
      setCommuterViewMode('map');
      playChime('click');
    },
    [playChime, setCommuterViewMode]
  );

  const toggleHoldBay = useCallback(
    (bayNumber: number) => {
      setHeldBayNumbers((prev) =>
        prev.includes(bayNumber) ? prev.filter((b) => b !== bayNumber) : [...prev, bayNumber]
      );
      playChime('bell');
    },
    [playChime]
  );

  const releaseHeldBay = useCallback(
    (bayNumber: number) => {
      setHeldBayNumbers((prev) => prev.filter((b) => b !== bayNumber));
      playChime('dispatch');
    },
    [playChime]
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setTrafficUpdatedAtMs(now);
      setCurrentTimeMs(now);
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const hr = now.getHours();
      const dow = now.getDay();
      const iso = now.toISOString();
      const batch: TrafficSnapshot[] = hotspotsLive.map((h) => ({
        id: `snap-${h.id}-${now.getTime()}`,
        hotspotId: h.id,
        timestampIso: iso,
        hourOfDay: hr,
        dayOfWeek: dow,
        speedKph: h.currentSpeedKph,
        congestionScore: h.congestionScore,
        level: h.level,
        delayMinsPerKm: h.delayMinsPerKm,
        punoReportsCount: h.nearbyPunoCount,
      }));
      setTrafficSnapshots((prev) => {
        const next = [...prev, ...batch];
        saveTrafficSnapshots(next);
        return next;
      });
    }, TRAFFIC_SNAPSHOT_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [hotspotsLive]);

  useEffect(() => {
    if (!isAutoSimulationActive || isEmergencyPaused) return;
    const tickMs =
      simulationPreset === 'rush_hour' ? 1800 : simulationPreset === 'transfer_peak' ? 2300 : 3000;

    const interval = setInterval(() => {
      const now = Date.now();
      setLocalQueues((prev) => {
        const activeList = prev.filter((q) => q.dispatch_status === 'Active_Boarding');
        if (activeList.length === 0) return prev;

        let pool = activeList;
        if (simulationPreset === 'transfer_peak') {
          const transferFocused = activeList.filter(
            (q) => q.bay_number === 1 || q.bay_number === 3 || q.terminal_id === 'term-batangas-grand'
          );
          if (transferFocused.length > 0 && Math.random() < 0.72) pool = transferFocused;
        }

        const target = pool[Math.floor(Math.random() * pool.length)];
        const veh = vehicles.find((v) => v.vehicle_id === target.vehicle_id);
        const routeMeta = routes.find((r) => r.route_id === target.route_id);
        const isPassingRoute = Boolean(routeMeta?.is_passing_corridor);
        const max = veh ? veh.max_passenger_capacity : 18;
        const currentEtaMs = new Date(target.estimated_dispatch_time).getTime();
        const isReadyToDepart = target.current_passenger_count >= max || currentEtaMs - now <= 15000;

        const baseHoldMs =
          simulationPreset === 'rush_hour'
            ? 5 * 60000
            : simulationPreset === 'transfer_peak'
            ? 6 * 60000
            : 8 * 60000;

        if (isReadyToDepart) {
          const nextInLine = prev.find(
            (q) =>
              q.route_id === target.route_id &&
              q.bay_number === target.bay_number &&
              q.dispatch_status === 'Next_In_Line'
          );
          const firstHolding = prev.find(
            (q) =>
              q.route_id === target.route_id &&
              q.bay_number === target.bay_number &&
              q.dispatch_status === 'Waiting_In_Holding'
          );
          const passingPreloadCount = Math.min(
            max - 2,
            Math.max(4, Math.round(max * (simulationPreset === 'rush_hour' ? 0.55 : 0.38)))
          );

          if (nextInLine) {
            const promotedPax = isPassingRoute
              ? passingPreloadCount
              : Math.min(max, simulationPreset === 'rush_hour' ? 3 : 1);
            const promotedStatus: OccupancyStatus =
              promotedPax / max > 0.8 ? 'Puno' : promotedPax / max > 0.4 ? 'Kalahati' : 'Maluwag';

            return prev.map((q) => {
              if (q.queue_id === target.queue_id) {
                return {
                  ...q,
                  dispatch_status: 'Waiting_In_Holding',
                  position_in_queue: firstHolding ? 3 : 2,
                  current_passenger_count: 0,
                  current_occupancy_status: 'Maluwag',
                  estimated_dispatch_time: new Date(now + baseHoldMs * 2.4).toISOString(),
                };
              }
              if (q.queue_id === nextInLine.queue_id) {
                return {
                  ...q,
                  dispatch_status: 'Active_Boarding',
                  position_in_queue: 1,
                  current_passenger_count: promotedPax,
                  current_occupancy_status: promotedStatus,
                  estimated_dispatch_time: new Date(now + baseHoldMs).toISOString(),
                };
              }
              if (firstHolding && q.queue_id === firstHolding.queue_id) {
                return {
                  ...q,
                  dispatch_status: 'Next_In_Line',
                  position_in_queue: 2,
                  estimated_dispatch_time: new Date(now + baseHoldMs * 1.75).toISOString(),
                };
              }
              return q;
            });
          }

          const initialArrivalPax = isPassingRoute ? passingPreloadCount : Math.max(1, Math.round(max * 0.12));
          const initialStatus: OccupancyStatus =
            initialArrivalPax / max > 0.8 ? 'Puno' : initialArrivalPax / max > 0.4 ? 'Kalahati' : 'Maluwag';
          return prev.map((q) =>
            q.queue_id === target.queue_id
              ? {
                  ...q,
                  current_passenger_count: initialArrivalPax,
                  current_occupancy_status: initialStatus,
                  estimated_dispatch_time: new Date(now + baseHoldMs).toISOString(),
                }
              : q
          );
        }

        const stepSize =
          simulationPreset === 'rush_hour'
            ? 2
            : simulationPreset === 'transfer_peak'
            ? target.bay_number === 1
              ? 2
              : 1
            : 1;

        const nextCount = Math.min(max, target.current_passenger_count + stepSize);
        const ratio = nextCount / max;
        const nextStatus: OccupancyStatus = ratio > 0.8 ? 'Puno' : ratio > 0.4 ? 'Kalahati' : 'Maluwag';
        const remainingRatio = Math.max(0, (max - nextCount) / max);
        const targetEtaOffsetMs = nextCount >= max ? 14000 : Math.max(30000, Math.round(remainingRatio * baseHoldMs));
        const currentRemainingMs = Math.max(0, currentEtaMs - now);
        const smoothedOffsetMs =
          nextCount >= max
            ? 14000
            : currentRemainingMs > 0
            ? Math.min(currentRemainingMs, targetEtaOffsetMs + 10000)
            : targetEtaOffsetMs;

        return prev.map((q) =>
          q.queue_id === target.queue_id
            ? {
                ...q,
                current_passenger_count: nextCount,
                current_occupancy_status: nextStatus,
                estimated_dispatch_time: new Date(now + smoothedOffsetMs).toISOString(),
              }
            : q
        );
      });
    }, tickMs);

    return () => clearInterval(interval);
  }, [isAutoSimulationActive, isEmergencyPaused, simulationPreset, vehicles, routes]);

  const routeComposites: RouteQueueComposite[] = useMemo(() => {
    const terminalRoutes = routes.filter((r) => r.terminal_id === selectedTerminalId);

    return terminalRoutes.map((route) => {
      const activeQueue = queues.find(
        (q) => q.route_id === route.route_id && q.dispatch_status === 'Active_Boarding'
      );
      const activeVehicle = activeQueue
        ? vehicles.find((v) => v.vehicle_id === activeQueue.vehicle_id)
        : undefined;

      const nextInLine = queues.find(
        (q) => q.route_id === route.route_id && q.dispatch_status === 'Next_In_Line'
      );
      const nextVehicle = nextInLine
        ? vehicles.find((v) => v.vehicle_id === nextInLine.vehicle_id)
        : undefined;

      const holdingCount = queues.filter(
        (q) => q.route_id === route.route_id && q.dispatch_status === 'Waiting_In_Holding'
      ).length;

      const consensus = activeQueue
        ? computeQueueConsensus({
            queueId: activeQueue.queue_id,
            fallbackStatus: activeQueue.current_occupancy_status,
            reports,
            users,
            nowMs: currentTimeMs,
          })
        : {
            consensusStatus: 'Maluwag' as OccupancyStatus,
            confidenceLevel: 'low' as const,
            confidenceScore: 0.55,
            source: 'estimated' as const,
            reportCount: 0,
            validReportCount: 0,
            updatedAgoText: 'No reports yet',
            isStale: false,
            lastReportAgeMinutes: null,
            text: 'No active reports yet · Be the first to report',
            hasUnverifiedAnomaly: false,
            anomalyNote: undefined,
          };

      const matchingAd = ads.find((a) => a.terminal_id === selectedTerminalId && a.is_active);
      const routeVouchers = ads.filter((a) => a.route_id === route.route_id && a.is_active);

      return {
        route,
        activeQueue,
        activeVehicle,
        nextInLine,
        nextVehicle,
        holdingCount,
        confidenceScore: {
          text: consensus.text,
          score: consensus.confidenceScore,
          source: consensus.source,
          updatedAgoText: consensus.updatedAgoText,
          reportCount: consensus.reportCount,
          confidenceLevel: consensus.confidenceLevel,
          isStale: consensus.isStale,
          lastReportAgeMinutes: consensus.lastReportAgeMinutes,
          hasUnverifiedAnomaly: consensus.hasUnverifiedAnomaly,
          anomalyNote: consensus.anomalyNote,
        },
        geofencedAd: matchingAd || routeVouchers[0],
        routeVouchers,
      };
    });
  }, [routes, selectedTerminalId, queues, vehicles, reports, users, ads, currentTimeMs]);

  return (
    <AppContext.Provider
      value={{
        authReady,
        firebaseUser,
        currentUser,
        authSession,
        portalAccessRequest,
        pendingPortalRequests,
        pitchModeEnabled,
        setPitchModeEnabled,
        devBypassEnabled: pitchModeEnabled,
        setDevBypassEnabled: setPitchModeEnabled,
        isLoginModalOpen,
        loginModalRole,
        openLoginModal,
        closeLoginModal,
        isSettingsModalOpen,
        openSettingsModal,
        closeSettingsModal,
        isAuthenticatedForRole,
        requestRoleSwitch,
        signInWithGoogle,
        signInWithEmailPassword,
        registerWithEmailPassword,
        sendVerificationEmailAction,
        sendPasswordResetAction,
        sendDispatcherOtp,
        verifyDispatcherOtp,
        submitPortalAccessRequest,
        reviewPortalAccessRequest,
        updateProfileDisplayName,
        signInWithCredentials,
        quickDemoSignIn,
        signOut,
        switchRole,
        currentPath,
        portalPreferredRole,
        navigateTo,
        toasts,
        pushToast,
        dismissToast,
        triggerHaptic,
        isHydratingRoutes,
        searchQuery,
        setSearchQuery,
        isSearchSheetOpen,
        setIsSearchSheetOpen,
        isQuickReportSheetOpen,
        setIsQuickReportSheetOpen,
        selectedTerminalId,
        setSelectedTerminalId,
        activeTerminal,
        favoriteRouteIds,
        toggleFavoriteRoute,
        favoriteStopIds,
        toggleFavoriteStop,
        terminals,
        coops,
        routes,
        vehicles,
        queues,
        reports,
        ads,
        smsMessages,
        userLatLong,
        setUserLatLong,
        locationSource,
        locationLabel,
        isLocatingGps,
        gpsError,
        currentTimeMs,
        requestLiveGps,
        setPresetLocation,
        isSimulatedInTerminal,
        setIsSimulatedInTerminal,
        distanceToTerminalMeters,
        isInsideTerminalGeofence,
        rateLimitMap,
        dailyPointsEarned,
        dailyPointsCap: DAILY_POINTS_CAP,
        submitOccupancyReport,
        submitVehicleOccupancyReport,
        activeRide,
        rideReleaseNotice,
        dismissRideReleaseNotice,
        boardVehicle,
        endRide,
        submitActiveRideOccupancy,
        setSimulatedTrustScore,
        flagInaccurateReport,
        simulateTripperReport,
        activeBayNumber,
        setActiveBayNumber,
        isEmergencyPaused,
        toggleEmergencyPause,
        setBayOccupancy,
        adjustPassengerCount,
        callVehicleToBay,
        dispatchVehicle,
        addNewVehicleToQueue,
        sendSmsCommand,
        routeComposites,
        theme,
        setTheme,
        toggleTheme,
        language,
        setLanguage,
        commuterTab,
        setCommuterTab,
        commuterViewMode,
        setCommuterViewMode,
        selectedMapBay,
        setSelectedMapBay,
        isAutoSimulationActive,
        toggleAutoSimulation,
        simulationPreset,
        applySimulationPreset,
        resetDemoData,
        showTrafficLayer,
        setShowTrafficLayer,
        trafficSimMode,
        setTrafficSimMode,
        trafficApiStatus,
        setTrafficApiStatus,
        trafficError,
        setTrafficError,
        trafficUpdatedAtMs,
        trafficRefreshNonce,
        forceRefreshTraffic,
        liveRoutesTraffic,
        updateLiveRoutesTraffic,
        hotspotsLive,
        trafficSegments,
        trafficSnapshots,
        trafficEtaMultiplier,
        selectedHotspotId,
        setSelectedHotspotId,
        focusedHotspotId,
        setFocusedHotspotId,
        focusHotspotOnMap,
        heldBayNumbers,
        toggleHoldBay,
        releaseHeldBay,
        recordAdClick,
        claimedVouchers,
        claimVoucher,
        addMerchantVoucher,
        playChime,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
