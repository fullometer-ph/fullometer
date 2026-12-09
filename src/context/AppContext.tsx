import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  User,
  UserRole,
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

const AUTH_SESSION_STORAGE_KEY = 'fullometer_auth_session_v1';
const DEV_BYPASS_STORAGE_KEY = 'fullometer_dev_bypass_v1';
const FAV_ROUTES_STORAGE_KEY = 'fullometer_fav_routes_v1';
const FAV_STOPS_STORAGE_KEY = 'fullometer_fav_stops_v1';
const ACTIVE_RIDE_STORAGE_KEY = 'fullometer_active_ride_v1';

interface AppContextType {
  // Current session & role
  currentUser: User;
  authSession: AuthSession | null;
  devBypassEnabled: boolean;
  setDevBypassEnabled: (enabled: boolean) => void;
  isLoginModalOpen: boolean;
  loginModalRole: UserRole;
  openLoginModal: (preferredRole?: UserRole) => void;
  closeLoginModal: () => void;
  isAuthenticatedForRole: (role: UserRole) => boolean;
  requestRoleSwitch: (role: UserRole) => void;
  signInWithCredentials: (
    role: UserRole,
    identifier: string,
    secret: string
  ) => { success: boolean; message: string };
  quickDemoSignIn: (role: UserRole) => void;
  signOut: () => void;
  switchRole: (role: UserRole) => void;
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
  rateLimitMap: Record<string, number>; // routeId or vehicleId -> timestamp of last report
  dailyPointsEarned: number;
  dailyPointsCap: number;
  submitOccupancyReport: (
    routeId: string,
    occupancy: OccupancyStatus,
    passengerCount?: number
  ) => { success: boolean; message: string; isAnomaly?: boolean; pointsAwarded?: number };
  submitVehicleOccupancyReport: (params: {
    queueId: string;
    occupancy: OccupancyStatus;
    passengerCount?: number;
    fromActiveRide?: boolean;
  }) => { success: boolean; message: string; isAnomaly?: boolean; pointsAwarded?: number };
  activeRide: ActiveRideSession | null;
  rideReleaseNotice: string | null;
  dismissRideReleaseNotice: () => void;
  boardVehicle: (queueId: string) => { success: boolean; message: string };
  endRide: (reason?: 'manual' | 'left_route' | 'vehicle_completed' | 'expired') => void;
  submitActiveRideOccupancy: (
    occupancy: OccupancyStatus,
    passengerCount?: number
  ) => { success: boolean; message: string; isAnomaly?: boolean; pointsAwarded?: number };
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

  // Persistent UI Navigation State (preserved across role & view switches)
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
  addMerchantVoucher: (newVoucher: Omit<Ad_Campaign, 'campaign_id' | 'click_count' | 'impression_count' | 'is_active' | 'redemption_count'>) => Ad_Campaign;

  // Sound feedback helper
  playChime: (type?: 'dispatch' | 'report' | 'bell' | 'click') => void;
}

const AppContext = createContext<AppContextType | null>(null);

// Cooldown & consensus rules imported from ../utils/trustConsensus

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [terminals] = useState<Terminal[]>(INITIAL_TERMINALS);
  const [coops] = useState<Transport_Coop[]>(INITIAL_COOPS);
  const [routes] = useState<Route[]>(INITIAL_ROUTES);
  const [vehicles] = useState<Vehicle[]>(INITIAL_VEHICLES);
  const [queues, setQueues] = useState<Queue_Entry[]>(INITIAL_QUEUES);
  const [reports, setReports] = useState<Occupancy_Report[]>(INITIAL_REPORTS);
  const [ads, setAds] = useState<Ad_Campaign[]>(INITIAL_ADS);

  // Users, Session & Active Role
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => {
    try {
      const saved = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as AuthSession;
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [devBypassEnabled, setDevBypassEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DEV_BYPASS_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [currentUserRole, setCurrentUserRole] = useState<UserRole>(() => {
    try {
      const saved = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AuthSession;
        return parsed.role || 'Commuter';
      }
    } catch {
      // ignore
    }
    return 'Commuter';
  });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [loginModalRole, setLoginModalRole] = useState<UserRole>('Commuter');
  const [favoriteRouteIds, setFavoriteRouteIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_ROUTES_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // ignore
    }
    return ['route-bauan-grand-modern'];
  });
  const [favoriteStopIds, setFavoriteStopIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_STOPS_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // ignore
    }
    return ['bauan-plaza', 'bolbok'];
  });
  const [selectedTerminalId, setSelectedTerminalId] = useState<string>('term-bauan-pob');

  // Dispatcher Console State (Defaults to Bay 1: Bauan to Batangas City Grand Terminal)
  const [activeBayNumber, setActiveBayNumber] = useState<number>(1);
  const [isEmergencyPaused, setIsEmergencyPaused] = useState<boolean>(false);

  // Commuter Location State (Defaults to Bauan Municipal PUV Terminal, Bauan, Batangas)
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

  // Rate Limiting (5 mins per route/bay & per vehicle) + Daily Point Cap
  const [rateLimitMap, setRateLimitMap] = useState<Record<string, number>>({});
  const [dailyPointsEarned, setDailyPointsEarned] = useState<number>(0);

  // Active Boarding & Live Ride Session State
  const [activeRide, setActiveRide] = useState<ActiveRideSession | null>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_RIDE_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as ActiveRideSession;
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [rideReleaseNotice, setRideReleaseNotice] = useState<string | null>(null);
  const [rideObservedActiveOrDeparted, setRideObservedActiveOrDeparted] = useState<boolean>(false);

  // SMS Shortcode Telemetry log
  const [smsMessages, setSmsMessages] = useState<SmsMessage[]>([
    {
      id: 'sms-1',
      phone: '+639189876543',
      raw_text: 'PUNO BW02-107',
      parsed_status: 'Puno',
      parsed_identifier: 'BW02-107',
      is_success: true,
      timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    },
    {
      id: 'sms-2',
      phone: '+639192223344',
      raw_text: 'KALAHATI BW02-042 BAY 1',
      parsed_status: 'Kalahati',
      parsed_identifier: 'BW02-042',
      is_success: true,
      timestamp: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    },
  ]);

  // Persistent Commuter View Mode & Map Bay Selection
  const [commuterViewMode, setCommuterViewMode] = useState<'list' | 'map'>('list');
  const [selectedMapBay, setSelectedMapBay] = useState<number | null>(1);

  // Live Auto Simulation ticker & Corridor Presets
  const [isAutoSimulationActive, setIsAutoSimulationActive] = useState<boolean>(false);
  const [simulationPreset, setSimulationPreset] = useState<SimulationPreset>('steady');

  // Traffic & Congestion Hotspots State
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

  // Current active user object based on active role & session
  const currentUser = useMemo(() => {
    const matched = users.find((u) => u.role === currentUserRole) || users[0];
    if (authSession && authSession.role === currentUserRole) {
      return {
        ...matched,
        user_id: authSession.userId,
        full_name: authSession.fullName,
        email: authSession.email,
      };
    }
    return matched;
  }, [users, currentUserRole, authSession]);

  const activeTerminal = useMemo(() => {
    return terminals.find((t) => t.terminal_id === selectedTerminalId) || terminals[0];
  }, [terminals, selectedTerminalId]);

  // Keep simulated location anchored when terminal or simulated toggle changes
  useEffect(() => {
    if (locationSource !== 'simulated') return;
    if (isSimulatedInTerminal) {
      setUserLatLong({
        lat: activeTerminal.geo_latitude,
        lng: activeTerminal.geo_longitude,
      });
      setLocationLabel(activeTerminal.name);
    } else {
      // Shift ~450m east along the corridor from active terminal
      setUserLatLong({
        lat: activeTerminal.geo_latitude + 0.0012,
        lng: activeTerminal.geo_longitude + 0.004,
      });
      setLocationLabel(`~450m from ${activeTerminal.name.split(' ')[0]}`);
    }
  }, [activeTerminal, isSimulatedInTerminal, locationSource]);

  // Persist ordered corridor stops & Bolbok transfer guidance for offline/weak connections
  useEffect(() => {
    persistOfflineCorridorStops();
  }, []);

  // Periodic clock tick so Expected Arrival & report recency ("just now", "2m ago") stay accurate
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTimeMs(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // Watch live GPS position when user selects Live GPS mode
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
      () => {
        // Keep last known position; explicit error handled in requestLiveGps
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [locationSource]);

  const setIsSimulatedInTerminal = useCallback((val: boolean) => {
    setLocationSource('simulated');
    setGpsError(null);
    setIsSimulatedInTerminalState(val);
  }, []);

  const setPresetLocation = useCallback((lat: number, lng: number, label: string) => {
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
  }, [activeTerminal]);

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
      },
      (err) => {
        setIsLocatingGps(false);
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'GPS permission denied. Using corridor selector instead.'
            : 'Unable to fetch GPS signal. Using corridor selector.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
    );
  }, [activeTerminal]);

  // Distance computation
  const distanceToTerminalMeters = useMemo(() => {
    if (locationSource === 'simulated' && isSimulatedInTerminal) return 45; // simulated inside
    return calculateHaversineDistanceMeters(
      userLatLong.lat,
      userLatLong.lng,
      activeTerminal.geo_latitude,
      activeTerminal.geo_longitude
    );
  }, [locationSource, isSimulatedInTerminal, userLatLong, activeTerminal]);

  const isInsideTerminalGeofence = distanceToTerminalMeters <= 200;

  // Sound Synthesizer via Web Audio API (Zero external audio file dependencies)
  const playChime = useCallback((type: 'dispatch' | 'report' | 'bell' | 'click' = 'click') => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.1); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.2); // G5
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.start(now);
        osc.stop(now + 0.4);
      } else if (type === 'bell') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(987.77, now); // B5
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.42);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
      }
    } catch {
      // Audio not supported or blocked
    }
  }, []);

  const persistSession = useCallback((session: AuthSession | null) => {
    setAuthSession(session);
    try {
      if (session) {
        localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setDevBypassEnabled = useCallback((enabled: boolean) => {
    setDevBypassEnabledState(enabled);
    try {
      localStorage.setItem(DEV_BYPASS_STORAGE_KEY, String(enabled));
    } catch {
      // ignore
    }
    playChime('click');
  }, [playChime]);

  const isAuthenticatedForRole = useCallback(
    (role: UserRole) => {
      if (role === 'Commuter') return true;
      if (devBypassEnabled) return true;
      return authSession?.role === role;
    },
    [devBypassEnabled, authSession]
  );

  const openLoginModal = useCallback(
    (preferredRole?: UserRole) => {
      setLoginModalRole(preferredRole || currentUserRole || 'Commuter');
      setIsLoginModalOpen(true);
      playChime('click');
    },
    [currentUserRole, playChime]
  );

  const closeLoginModal = useCallback(() => {
    setIsLoginModalOpen(false);
  }, []);

  const switchRole = useCallback((role: UserRole) => {
    setCurrentUserRole(role);
    playChime('click');
  }, [playChime]);

  const requestRoleSwitch = useCallback(
    (role: UserRole) => {
      setCurrentUserRole(role);
      if (role !== 'Commuter' && !devBypassEnabled && authSession?.role !== role) {
        setLoginModalRole(role);
        setIsLoginModalOpen(true);
      }
      playChime('click');
    },
    [devBypassEnabled, authSession, playChime]
  );

  const quickDemoSignIn = useCallback(
    (role: UserRole) => {
      const meta = ROLE_ACCOUNTS_META[role];
      const matchedUser = users.find((u) => u.role === role);
      const session: AuthSession = {
        userId: matchedUser?.user_id || meta.sampleUserId,
        role,
        fullName: matchedUser?.full_name || meta.sampleFullName,
        email: matchedUser?.email || meta.sampleEmail,
        staffCode: meta.sampleStaffCode,
        isDemoMode: true,
        signedInAt: new Date().toISOString(),
      };
      persistSession(session);
      setCurrentUserRole(role);
      setIsLoginModalOpen(false);
      playChime('report');
    },
    [users, persistSession, playChime]
  );

  const signInWithCredentials = useCallback(
    (role: UserRole, identifier: string, secret: string) => {
      const cleanId = identifier.trim();
      const cleanSecret = secret.trim();
      const meta = ROLE_ACCOUNTS_META[role];

      if (!cleanId) {
        return {
          success: false,
          message: `Please enter an email or ID (e.g. ${meta.sampleEmail}).`,
        };
      }
      if (!cleanSecret) {
        return {
          success: false,
          message: `Please enter your PIN or password (Demo PIN: ${meta.samplePin}).`,
        };
      }

      const matchedUser = users.find((u) => u.role === role);
      const lowerId = cleanId.toLowerCase();
      const matchesKnownIdentifier =
        lowerId === meta.sampleEmail.toLowerCase() ||
        lowerId === meta.sampleStaffCode.toLowerCase() ||
        (matchedUser?.phone_number && lowerId === matchedUser.phone_number.toLowerCase()) ||
        (cleanId.includes('@') && cleanSecret.length >= 4);

      const matchesPin = DEMO_VALID_PINS.includes(cleanSecret.toLowerCase());

      if (!matchesKnownIdentifier || !matchesPin) {
        return {
          success: false,
          message: `Invalid demo credentials for ${meta.portalName}. Use ${meta.sampleEmail} (or ${meta.sampleStaffCode}) with PIN ${meta.samplePin}, or use Quick Demo Sign-In.`,
        };
      }

      const isCustomEmail =
        lowerId !== meta.sampleEmail.toLowerCase() &&
        lowerId !== meta.sampleStaffCode.toLowerCase() &&
        cleanId.includes('@');

      const displayName = isCustomEmail
        ? cleanId.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        : matchedUser?.full_name || meta.sampleFullName;

      const session: AuthSession = {
        userId: matchedUser?.user_id || meta.sampleUserId,
        role,
        fullName: displayName,
        email: cleanId.includes('@') ? cleanId : meta.sampleEmail,
        staffCode: meta.sampleStaffCode,
        isDemoMode: true,
        signedInAt: new Date().toISOString(),
      };

      persistSession(session);
      setCurrentUserRole(role);
      setIsLoginModalOpen(false);
      playChime('report');

      return {
        success: true,
        message: `Signed in as ${displayName} (${meta.shortLabel})`,
      };
    },
    [users, persistSession, playChime]
  );

  const signOut = useCallback(() => {
    persistSession(null);
    setDevBypassEnabledState(false);
    try {
      localStorage.setItem(DEV_BYPASS_STORAGE_KEY, 'false');
    } catch {
      // ignore
    }
    setCurrentUserRole('Commuter');
    playChime('click');
  }, [persistSession, playChime]);

  const toggleFavoriteRoute = useCallback(
    (routeId: string) => {
      if (!authSession || authSession.role !== 'Commuter') {
        setLoginModalRole('Commuter');
        setIsLoginModalOpen(true);
        playChime('click');
        return;
      }
      setFavoriteRouteIds((prev) => {
        const next = prev.includes(routeId)
          ? prev.filter((id) => id !== routeId)
          : [...prev, routeId];
        try {
          localStorage.setItem(FAV_ROUTES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      playChime('click');
    },
    [authSession, playChime]
  );

  const toggleFavoriteStop = useCallback(
    (stopId: string) => {
      if (!authSession || authSession.role !== 'Commuter') {
        setLoginModalRole('Commuter');
        setIsLoginModalOpen(true);
        playChime('click');
        return;
      }
      setFavoriteStopIds((prev) => {
        const next = prev.includes(stopId)
          ? prev.filter((id) => id !== stopId)
          : [...prev, stopId];
        try {
          localStorage.setItem(FAV_STOPS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      playChime('click');
    },
    [authSession, playChime]
  );

  // Adjust passenger count on active vehicle
  const adjustPassengerCount = useCallback((queueId: string, delta: number) => {
    setQueues((prev) =>
      prev.map((q) => {
        if (q.queue_id !== queueId) return q;
        const vehicle = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
        const max = vehicle ? vehicle.max_passenger_capacity : 20;
        const nextCount = Math.max(0, Math.min(max, q.current_passenger_count + delta));

        // Derive occupancy status automatically from percentage
        let nextStatus: OccupancyStatus = 'Maluwag';
        const ratio = nextCount / max;
        if (ratio > 0.8) nextStatus = 'Puno';
        else if (ratio > 0.4) nextStatus = 'Kalahati';

        return {
          ...q,
          current_passenger_count: nextCount,
          current_occupancy_status: nextStatus,
        };
      })
    );
    playChime('click');
  }, [vehicles, playChime]);

  // Set occupancy explicitly
  const setBayOccupancy = useCallback((queueId: string, status: OccupancyStatus) => {
    setQueues((prev) =>
      prev.map((q) => {
        if (q.queue_id !== queueId) return q;
        const vehicle = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
        const max = vehicle ? vehicle.max_passenger_capacity : 20;

        let approxCount = q.current_passenger_count;
        if (status === 'Puno') approxCount = max;
        else if (status === 'Kalahati') approxCount = Math.round(max * 0.65);
        else if (status === 'Maluwag') approxCount = Math.round(max * 0.25);

        return {
          ...q,
          current_occupancy_status: status,
          current_passenger_count: approxCount,
        };
      })
    );

    // Record as verified dispatcher report
    const targetQ = queues.find((q) => q.queue_id === queueId);
    if (targetQ) {
      const newReport: Occupancy_Report = {
        report_id: `rep-disp-${Date.now()}`,
        queue_id: queueId,
        vehicle_id: targetQ.vehicle_id,
        reporter_id: currentUser.user_id,
        reporter_name: `${currentUser.full_name} (Dispatcher)`,
        reporter_type: 'Dispatcher_Verified',
        reported_occupancy: status,
        is_valid: true,
        timestamp: new Date().toISOString(),
      };
      setReports((prev) => [newReport, ...prev]);
    }
    playChime('bell');
  }, [queues, currentUser, playChime]);

  // Call vehicle to bay (from Next_In_Line or Waiting_In_Holding)
  const callVehicleToBay = useCallback((queueId: string) => {
    setQueues((prev) => {
      const target = prev.find((q) => q.queue_id === queueId);
      if (!target) return prev;

      // Swap or promote
      return prev.map((q) => {
        if (q.queue_id === queueId) {
          return {
            ...q,
            dispatch_status: 'Active_Boarding',
            position_in_queue: 1,
          };
        }
        // Demote existing active in that bay if any
        if (q.terminal_id === target.terminal_id && q.bay_number === target.bay_number && q.dispatch_status === 'Active_Boarding') {
          return {
            ...q,
            dispatch_status: 'Next_In_Line',
            position_in_queue: 2,
          };
        }
        return q;
      });
    });
    playChime('bell');
  }, [playChime]);

  // Dispatch Vehicle (Departed) Workflow #2
  const dispatchVehicle = useCallback((queueId: string) => {
    const now = new Date();
    let departedRouteId = '';
    let departedBayNumber = 1;

    setQueues((prev) => {
      const target = prev.find((q) => q.queue_id === queueId);
      if (!target) return prev;
      departedRouteId = target.route_id;
      departedBayNumber = target.bay_number;

      // 1. Mark target as Departed
      const updated = prev.map((q) => {
        if (q.queue_id === queueId) {
          return {
            ...q,
            dispatch_status: 'Departed' as const,
            departed_at: now.toISOString(),
          };
        }
        return q;
      });

      // 2. Find Next_In_Line for this route/bay and promote to Active_Boarding
      const nextInLine = updated.find(
        (q) =>
          q.route_id === departedRouteId &&
          q.bay_number === departedBayNumber &&
          q.dispatch_status === 'Next_In_Line'
      );

      // 3. Find first Waiting_In_Holding for this route and promote to Next_In_Line
      const firstHolding = updated.find(
        (q) =>
          q.route_id === departedRouteId &&
          q.bay_number === departedBayNumber &&
          q.dispatch_status === 'Waiting_In_Holding'
      );

      return updated.map((q) => {
        if (nextInLine && q.queue_id === nextInLine.queue_id) {
          return {
            ...q,
            dispatch_status: 'Active_Boarding' as const,
            position_in_queue: 1,
            estimated_dispatch_time: new Date(now.getTime() + 1000 * 60 * 8).toISOString(),
          };
        }
        if (firstHolding && q.queue_id === firstHolding.queue_id) {
          return {
            ...q,
            dispatch_status: 'Next_In_Line' as const,
            position_in_queue: 2,
            estimated_dispatch_time: new Date(now.getTime() + 1000 * 60 * 16).toISOString(),
          };
        }
        return q;
      });
    });

    playChime('dispatch');
  }, [playChime]);

  // Add new vehicle arrival to holding queue
  const addNewVehicleToQueue = useCallback((routeId: string, vehicleId: string, bayNumber: number) => {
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
    setQueues((prev) => [...prev, newEntry]);
    playChime('click');
  }, [selectedTerminalId, playChime]);

  const persistActiveRide = useCallback((session: ActiveRideSession | null) => {
    setActiveRide(session);
    try {
      if (session) {
        localStorage.setItem(ACTIVE_RIDE_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(ACTIVE_RIDE_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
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

  // Commuter Crowdsourcing Report Workflow #1 with Trust Weighting, Cooldown, Daily Cap, Route/Movement Consistency & Anomaly Detection
  const submitVehicleOccupancyReport = useCallback(
    (params: {
      queueId: string;
      occupancy: OccupancyStatus;
      passengerCount?: number;
      fromActiveRide?: boolean;
    }) => {
      const { queueId, occupancy, passengerCount, fromActiveRide = false } = params;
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

      // 1. Check Trust Score Suspension
      if (currentUser.trust_score < 1.0) {
        return {
          success: false,
          message: 'Reporting privilege suspended due to low Trust Score (< 1.0). Contact terminal administration.',
        };
      }

      // 2. Check Geofence or Active Ride Corridor / Movement Consistency
      if (fromActiveRide) {
        if (!activeRide || activeRide.queue_id !== queueId) {
          return {
            success: false,
            message: 'You are not currently riding this vehicle.',
          };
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
        return {
          success: false,
          message: `GPS Geofence Rejected: You are ${distanceToTerminalMeters}m away from the terminal. Crowdsourced reports require being within 200m (or board the jeepney first).`,
        };
      }

      // 3. Cooldown check (90s per boarded vehicle while riding; 5m per bay/vehicle at terminal)
      if (fromActiveRide) {
        const rideCooldownKey = `ride:${targetQ.queue_id}`;
        const lastRideUpdate = rateLimitMap[rideCooldownKey] || 0;
        const rideElapsed = nowMs - lastRideUpdate;
        if (rideElapsed < RIDE_UPDATE_COOLDOWN_MS) {
          const remainingSec = Math.ceil((RIDE_UPDATE_COOLDOWN_MS - rideElapsed) / 1000);
          return {
            success: false,
            message: `Anti-spam cooldown: Wait ${Math.floor(remainingSec / 60)}m ${remainingSec % 60}s before sending another seat update on this ride.`,
          };
        }
        // Prevent redundant identical tap spam within 3 minutes
        if (
          targetQ.current_occupancy_status === occupancy &&
          typeof passengerCount !== 'number' &&
          activeRide?.last_reported_at &&
          nowMs - new Date(activeRide.last_reported_at).getTime() < 3 * 60 * 1000
        ) {
          const label = occupancy === 'Maluwag' ? 'Luwag' : occupancy;
          return {
            success: false,
            message: `Seat status is already ${label}. Tap when occupancy changes along the trip.`,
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
            message: `Cooldown active: Please wait ${Math.floor(remainingSec / 60)}m ${remainingSec % 60}s before updating this vehicle/bay again.`,
          };
        }
      }

      // 4. Run Anomaly & Outlier Guardrail Check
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

      // 5. Points & Trust Score rules (only valid, non-anomaly reports under daily cap earn points)
      const canEarnPoints = !anomaly.isAnomaly && dailyPointsEarned < DAILY_POINTS_CAP;
      const pointsAwarded = canEarnPoints ? POINTS_PER_VALID_REPORT : 0;

      const nowIso = new Date(nowMs).toISOString();
      const newReport: Occupancy_Report = {
        report_id: `rep-user-${nowMs}`,
        queue_id: targetQ.queue_id,
        vehicle_id: targetQ.vehicle_id,
        reporter_id: currentUser.user_id,
        reporter_name: fromActiveRide ? `${currentUser.full_name} (On Board)` : currentUser.full_name,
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
      setReports(nextReports);

      // 6. Recompute trust-weighted consensus status so low-trust/anomalous reports cannot override higher-trust consensus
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

      setQueues((prev) =>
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

      // 7. Enforce cooldown keys
      setRateLimitMap((prev) => ({
        ...prev,
        ...(fromActiveRide
          ? { [`ride:${targetQ.queue_id}`]: nowMs }
          : { [targetQ.route_id]: nowMs, [targetQ.vehicle_id]: nowMs }),
      }));

      // 8. Refresh active ride confirmation timestamp & coordinates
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

      // 9. Update Daily Points & Trust Score only if valid & under daily cap
      if (canEarnPoints) {
        setDailyPointsEarned((prev) => Math.min(DAILY_POINTS_CAP, prev + POINTS_PER_VALID_REPORT));
        setUsers((prev) =>
          prev.map((u) => {
            if (u.user_id === currentUser.user_id) {
              return {
                ...u,
                trust_score: Math.min(5.0, Number((u.trust_score + 0.1).toFixed(1))),
              };
            }
            return u;
          })
        );
      }

      if (!anomaly.isAnomaly) {
        try {
          confetti({
            particleCount: 45,
            spread: 55,
            origin: { y: 0.8 },
            colors: ['#0891B2', '#10B981', '#F59E0B'],
          });
        } catch {
          // Confetti fallback
        }
        playChime('report');
      } else {
        playChime('bell');
      }

      if (anomaly.isAnomaly) {
        return {
          success: true,
          isAnomaly: true,
          pointsAwarded: 0,
          message: `${anomaly.reason}. Marked unverified (0 pts); verified consensus kept at ${
            targetStatus === 'Maluwag' ? 'Luwag' : targetStatus
          }.`,
        };
      }

      if (dailyPointsEarned >= DAILY_POINTS_CAP) {
        return {
          success: true,
          isAnomaly: false,
          pointsAwarded: 0,
          message: `Status updated! Daily point cap (${DAILY_POINTS_CAP}/${DAILY_POINTS_CAP} pts) reached — 0 extra pts awarded.`,
        };
      }

      return {
        success: true,
        isAnomaly: false,
        pointsAwarded,
        message: fromActiveRide
          ? `Live ride status updated (${reportWeight.toFixed(2)}x weight)! +${pointsAwarded} pts & +0.1 Trust.`
          : `Report verified (${reportWeight.toFixed(2)}x weight)! +${pointsAwarded} pts & +0.1 Trust Score.`,
      };
    },
    [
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
      endRide,
      persistActiveRide,
      playChime,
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
        return {
          success: false,
          message: 'This vehicle is no longer active for boarding.',
        };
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
        body_number: vehicleMeta?.body_number?.split('(')[0]?.trim() || routeMeta?.route_code || 'BW-02',
        route_code: routeMeta?.route_code || 'BW-02',
        route_name: routeMeta?.route_name || 'West (BW) Line',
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
      setRideObservedActiveOrDeparted(
        targetQ.dispatch_status === 'Active_Boarding'
      );
      persistActiveRide(nextRide);

      if (targetQ.terminal_id !== selectedTerminalId) {
        setSelectedTerminalId(targetQ.terminal_id);
      }

      playChime('report');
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
      playChime,
    ]
  );

  const submitActiveRideOccupancy = useCallback(
    (occupancy: OccupancyStatus, passengerCount?: number) => {
      if (!activeRide) {
        return {
          success: false,
          message: 'No active ride selected. Tap "Board This Jeepney" first.',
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

  // Track active ride status transitions and run safe auto-release fallback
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

    // If vehicle cycled back to empty holding after being Active_Boarding / Departed, trip finished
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

    // If vehicle was dispatched, auto-release after its expected transit duration + 10m buffer
    if (rideQueue.dispatch_status === 'Departed' && rideQueue.departed_at) {
      const departedAtMs = new Date(rideQueue.departed_at).getTime();
      const transitWindowMs = ((rideRoute?.estimated_transit_minutes || 25) + 10) * 60000;
      if (currentTimeMs - departedAtMs > transitWindowMs) {
        endRide('vehicle_completed');
        return;
      }
    }

    // Safe session TTL auto-release (75 minutes)
    const lastConfirmedMs = new Date(activeRide.last_confirmed_at || activeRide.boarded_at).getTime();
    if (currentTimeMs - lastConfirmedMs > MAX_RIDE_DURATION_MS) {
      endRide('expired');
      return;
    }

    // Corridor leave auto-release (if user moved far off-route > 1.8km)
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

  // Testing helper: Adjust active user trust score to test low-trust vs high-trust weighting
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

  // Testing / Safeguard helper: Simulate a contradictory "Tripper" outlier report from a low-trust account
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

      const isBlockedAsAnomaly = anomaly.isAnomaly || true; // Always mark simulated tripper flip as unverified if conflicting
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
          `Low-trust (1.2) outlier "${oppositeStatus === 'Maluwag' ? 'Luwag' : oppositeStatus}" conflicts with current consensus`,
        flagged_inaccurate: false,
        flagged_count: 0,
        points_awarded: 0,
        is_valid: false,
        timestamp: new Date(nowMs).toISOString(),
      };

      const nextReports = [tripperReport, ...reports];
      setReports(nextReports);

      const consensus = computeQueueConsensus({
        queueId: activeQ.queue_id,
        fallbackStatus: activeQ.current_occupancy_status,
        reports: nextReports,
        users,
        nowMs,
      });

      const activeVeh = vehicles.find((v) => v.vehicle_id === activeQ.vehicle_id);
      const maxCap = activeVeh ? activeVeh.max_passenger_capacity : 18;
      setQueues((prev) =>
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
        message: `Tripper report ("${
          oppositeStatus === 'Maluwag' ? 'Luwag' : oppositeStatus
        }", Trust 1.2) caught & marked unverified — consensus stayed ${
          consensus.consensusStatus === 'Maluwag' ? 'Luwag' : consensus.consensusStatus
        }.`,
      };
    },
    [routes, selectedTerminalId, queues, reports, users, vehicles, playChime]
  );

  // Flag an inaccurate report, penalize reporter trust (-0.4), revoke points if applicable, and recalculate consensus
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
        return {
          success: false,
          message: 'No active crowdsourced report to flag right now.',
        };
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
      setReports(nextReports);

      // Penalize reporter trust score (-0.4, min 0.5)
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === targetReport.reporter_id
            ? {
                ...u,
                trust_score: Math.max(0.5, Number((u.trust_score - 0.4).toFixed(1))),
              }
            : u
        )
      );

      // Revoke points if awarded to active user
      if (
        targetReport.reporter_id === currentUser.user_id &&
        (targetReport.points_awarded || 0) > 0
      ) {
        setDailyPointsEarned((prev) => Math.max(0, prev - (targetReport.points_awarded || 0)));
      }

      // Recalculate consensus for that queue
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
        setQueues((prev) =>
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
      return {
        success: true,
        message: `Flagged ${targetReport.reporter_name || 'report'} as inaccurate (-0.4 Trust). Consensus recalculated.`,
      };
    },
    [reports, queues, selectedTerminalId, currentUser.user_id, users, vehicles, playChime]
  );

  // SMS Gateway Shortcode Telemetry Simulator (Section 6)
  const sendSmsCommand = useCallback(
    (rawText: string, senderPhone = '+639178889900') => {
      const clean = rawText.trim().toUpperCase();
      let parsedStatus: OccupancyStatus | undefined;
      let parsedIdentifier: string | undefined;
      let isSuccess = false;
      let errorReason: string | undefined;

      // Extract status
      if (clean.includes('PUNO') || clean.includes('FULL')) parsedStatus = 'Puno';
      else if (clean.includes('KALAHATI') || clean.includes('HALF')) parsedStatus = 'Kalahati';
      else if (clean.includes('MALUWAG') || clean.includes('EMPTY')) parsedStatus = 'Maluwag';

      // Find vehicle or bay matching
      let targetQueue: Queue_Entry | undefined;

      // Try matching by Plate or Body Number in active vehicles
      for (const v of vehicles) {
        if (clean.includes(v.body_number.toUpperCase()) || clean.includes(v.plate_number.replace('-', '').toUpperCase()) || clean.includes(v.plate_number.toUpperCase())) {
          parsedIdentifier = v.body_number;
          targetQueue = queues.find((q) => q.vehicle_id === v.vehicle_id && q.dispatch_status === 'Active_Boarding');
          break;
        }
      }

      // Try matching by Bay Number (e.g. "BAY 3")
      if (!targetQueue) {
        const bayMatch = clean.match(/BAY\s*(\d+)/i);
        if (bayMatch) {
          const bayNum = parseInt(bayMatch[1], 10);
          parsedIdentifier = `Bay ${bayNum}`;
          targetQueue = queues.find(
            (q) => q.terminal_id === selectedTerminalId && q.bay_number === bayNum && q.dispatch_status === 'Active_Boarding'
          );
        }
      }

      if (parsedStatus && targetQueue) {
        isSuccess = true;
        // Apply status update
        setQueues((prev) =>
          prev.map((q) => {
            if (q.queue_id === targetQueue!.queue_id) {
              const veh = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
              const cap = veh ? veh.max_passenger_capacity : 18;
              let count = q.current_passenger_count;
              if (parsedStatus === 'Puno') count = cap;
              if (parsedStatus === 'Kalahati') count = Math.round(cap * 0.6);
              if (parsedStatus === 'Maluwag') count = Math.round(cap * 0.25);
              return {
                ...q,
                current_occupancy_status: parsedStatus!,
                current_passenger_count: count,
              };
            }
            return q;
          })
        );

        // Record SMS Occupancy Report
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
        setReports((prev) => [smsReport, ...prev]);
        playChime('bell');
      } else {
        errorReason = !parsedStatus
          ? 'Missing keyword (Use: PUNO, KALAHATI, or MALUWAG)'
          : 'Could not match vehicle body/plate number or active bay number';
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
    [vehicles, queues, selectedTerminalId, playChime]
  );

  // Commuter Claimed Vouchers wallet
  const [claimedVouchers, setClaimedVouchers] = useState<string[]>([]);

  // Ad & Voucher clicks
  const recordAdClick = useCallback((campaignId: string) => {
    setAds((prev) =>
      prev.map((a) => (a.campaign_id === campaignId ? { ...a, click_count: a.click_count + 1 } : a))
    );
  }, []);

  // Claim voucher by commuter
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
          colors: ['#0891B2', '#F59E0B', '#10B981'],
        });
      } catch {
        // Fallback
      }

      playChime('report');
    },
    [playChime]
  );

  // Add new merchant & voucher along route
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

  // Emergency Pause
  const toggleEmergencyPause = useCallback(() => {
    setIsEmergencyPaused((p) => !p);
    playChime('bell');
  }, [playChime]);

  // Auto simulation ticker & Realistic Corridor Presets
  const toggleAutoSimulation = useCallback(() => {
    setIsAutoSimulationActive((p) => !p);
    playChime('click');
  }, [playChime]);

  const applySimulationPreset = useCallback(
    (preset: SimulationPreset) => {
      setSimulationPreset(preset);
      const now = Date.now();

      const presetTargets: Record<
        SimulationPreset,
        Record<string, { pax: number; etaMins: number }>
      > = {
        steady: {
          'q-bau-01': { pax: 10, etaMins: 6 },
          'q-bau-03': { pax: 8, etaMins: 7 },
          'q-bau-05': { pax: 5, etaMins: 8 },
          'q-bau-07': { pax: 22, etaMins: 6 },
          'q-bat-01': { pax: 9, etaMins: 6 },
          'q-bat-02': { pax: 6, etaMins: 8 },
          'q-bat-03': { pax: 24, etaMins: 7 },
        },
        rush_hour: {
          'q-bau-01': { pax: 19, etaMins: 2 },
          'q-bau-03': { pax: 17, etaMins: 1 },
          'q-bau-05': { pax: 14, etaMins: 2 },
          'q-bau-07': { pax: 43, etaMins: 2 },
          'q-bat-01': { pax: 18, etaMins: 2 },
          'q-bat-02': { pax: 15, etaMins: 3 },
          'q-bat-03': { pax: 44, etaMins: 2 },
        },
        transfer_peak: {
          'q-bau-01': { pax: 20, etaMins: 2 },
          'q-bau-03': { pax: 11, etaMins: 5 },
          'q-bau-05': { pax: 12, etaMins: 3 },
          'q-bau-07': { pax: 45, etaMins: 2 },
          'q-bat-01': { pax: 20, etaMins: 1.5 },
          'q-bat-02': { pax: 9, etaMins: 5 },
          'q-bat-03': { pax: 46, etaMins: 2 },
        },
      };

      const targets = presetTargets[preset];

      setQueues((prev) =>
        prev.map((q) => {
          const veh = vehicles.find((v) => v.vehicle_id === q.vehicle_id);
          const max = veh ? veh.max_passenger_capacity : 18;
          const target = targets[q.queue_id];

          if (target) {
            const clamped = Math.min(max, Math.max(0, target.pax));
            const ratio = clamped / max;
            const status: OccupancyStatus =
              ratio > 0.8 ? 'Puno' : ratio > 0.4 ? 'Kalahati' : 'Maluwag';

            return {
              ...q,
              dispatch_status: 'Active_Boarding',
              position_in_queue: 1,
              current_passenger_count: clamped,
              current_occupancy_status: status,
              estimated_dispatch_time: new Date(
                now + Math.round(target.etaMins * 60000)
              ).toISOString(),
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

      if (preset !== 'steady') {
        setIsAutoSimulationActive(true);
      }
      playChime('bell');
    },
    [vehicles, playChime]
  );

  // Reset all demo queues, reports, vouchers, cooldowns, and simulation flags cleanly
  const resetDemoData = useCallback(() => {
    const now = Date.now();
    const etaOffsetsMins: Record<string, number> = {
      'q-bau-01': 5,
      'q-bau-02': 12,
      'q-bau-02b': 19,
      'q-bau-03': 2,
      'q-bau-04': 10,
      'q-bau-04b': 17,
      'q-bau-05': 8,
      'q-bau-06': 14,
      'q-bau-06b': 21,
      'q-bau-07': 6,
      'q-bau-08': 15,
      'q-bat-01': 5,
      'q-bat-01b': 11,
      'q-bat-01c': 18,
      'q-bat-02': 7,
      'q-bat-02b': 14,
      'q-bat-03': 9,
      'q-bat-03b': 18,
    };

    setQueues(
      INITIAL_QUEUES.map((q) => ({
        ...q,
        estimated_dispatch_time: new Date(
          now + (etaOffsetsMins[q.queue_id] ?? 8) * 60000
        ).toISOString(),
        joined_queue_at: new Date(now - 5 * 60000).toISOString(),
      }))
    );

    setReports([
      {
        ...INITIAL_REPORTS[0],
        timestamp: new Date(now - 25 * 1000).toISOString(),
      },
      {
        ...INITIAL_REPORTS[1],
        timestamp: new Date(now - 2 * 60000).toISOString(),
      },
      {
        ...INITIAL_REPORTS[2],
        timestamp: new Date(now - 3 * 60000).toISOString(),
      },
    ]);

    setAds(INITIAL_ADS);
    setUsers(INITIAL_USERS);
    setClaimedVouchers([]);
    setRateLimitMap({});
    setDailyPointsEarned(0);
    setIsEmergencyPaused(false);
    setIsAutoSimulationActive(false);
    setSimulationPreset('steady');
    setSelectedTerminalId('term-bauan-pob');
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
  }, [persistActiveRide, playChime]);

  // Traffic & Congestion Hotspots Derived Telemetry & Auto-Refresh (60s <= 2 mins)
  const setShowTrafficLayer = useCallback((show: boolean) => {
    setShowTrafficLayerState(show);
    setTrafficUpdatedAtMs(Date.now());
  }, []);

  const setTrafficSimMode = useCallback(
    (mode: TrafficSimulationMode) => {
      setTrafficSimModeState(mode);
      setTrafficUpdatedAtMs(Date.now());
      setTrafficApiStatus(mode === 'auto' ? (Object.keys(liveRoutesTraffic).length > 0 ? 'live' : 'simulated') : 'simulated');
      playChime('click');
    },
    [liveRoutesTraffic, playChime]
  );

  const updateLiveRoutesTraffic = useCallback((summary: RouteLiveTrafficSummary) => {
    setLiveRoutesTraffic((prev) => ({
      ...prev,
      [summary.corridorLeg]: summary,
    }));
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
    [playChime]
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

  // Auto-refresh hotspot rankings every 60s (meets <= 2m cadence)
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setTrafficUpdatedAtMs(now);
      setCurrentTimeMs(now);
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  // Save TrafficSnapshot every 5 mins for time-of-day pattern charts & LGU export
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
      simulationPreset === 'rush_hour'
        ? 1800
        : simulationPreset === 'transfer_peak'
        ? 2300
        : 3000;

    const interval = setInterval(() => {
      const now = Date.now();

      setQueues((prev) => {
        const activeList = prev.filter((q) => q.dispatch_status === 'Active_Boarding');
        if (activeList.length === 0) return prev;

        // Weighted selection during Transfer Peak favors Bay 1, Bay 4, and Grand Terminal bays
        let pool = activeList;
        if (simulationPreset === 'transfer_peak') {
          const transferFocused = activeList.filter(
            (q) =>
              q.bay_number === 1 ||
              q.bay_number === 4 ||
              q.terminal_id === 'term-batangas-grand'
          );
          if (transferFocused.length > 0 && Math.random() < 0.72) {
            pool = transferFocused;
          }
        }

        const target = pool[Math.floor(Math.random() * pool.length)];
        const veh = vehicles.find((v) => v.vehicle_id === target.vehicle_id);
        const routeMeta = routes.find((r) => r.route_id === target.route_id);
        const isPassingRoute = Boolean(routeMeta?.is_passing_corridor);
        const max = veh ? veh.max_passenger_capacity : 18;
        const currentEtaMs = new Date(target.estimated_dispatch_time).getTime();
        const isReadyToDepart =
          target.current_passenger_count >= max || currentEtaMs - now <= 15000;

        const baseHoldMs =
          simulationPreset === 'rush_hour'
            ? 5 * 60000
            : simulationPreset === 'transfer_peak'
            ? 6 * 60000
            : 8 * 60000;

        // Smooth bay turnover when vehicle reaches full capacity or departure window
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

          // Passing BW-04 (Lemery) / BW-05 (Mabini) units arrive already carrying onboard riders (~35%-50%)
          const passingPreloadCount = Math.min(
            max - 2,
            Math.max(4, Math.round(max * (simulationPreset === 'rush_hour' ? 0.55 : 0.38)))
          );

          if (nextInLine) {
            const promotedPax = isPassingRoute
              ? passingPreloadCount
              : Math.min(max, simulationPreset === 'rush_hour' ? 3 : 1);
            const promotedStatus: OccupancyStatus =
              promotedPax / max > 0.8
                ? 'Puno'
                : promotedPax / max > 0.4
                ? 'Kalahati'
                : 'Maluwag';

            return prev.map((q) => {
              if (q.queue_id === target.queue_id) {
                // Recycle departed unit cleanly to holding bay so simulation loops continuously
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

          // Single-unit bay turnover (e.g., passing corridor buses & return bays)
          const initialArrivalPax = isPassingRoute
            ? passingPreloadCount
            : Math.max(1, Math.round(max * 0.12));
          const initialStatus: OccupancyStatus =
            initialArrivalPax / max > 0.8
              ? 'Puno'
              : initialArrivalPax / max > 0.4
              ? 'Kalahati'
              : 'Maluwag';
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

        // Smooth boarding increment scaled by vehicle size and preset
        const isBus = veh?.vehicle_type === 'Provincial_Bus';
        const stepSize =
          simulationPreset === 'rush_hour'
            ? isBus
              ? 4
              : 2
            : simulationPreset === 'transfer_peak'
            ? isBus
              ? 3
              : target.bay_number === 1
              ? 2
              : 1
            : isBus
            ? 2
            : 1;

        const nextCount = Math.min(max, target.current_passenger_count + stepSize);
        const ratio = nextCount / max;
        const nextStatus: OccupancyStatus =
          ratio > 0.8 ? 'Puno' : ratio > 0.4 ? 'Kalahati' : 'Maluwag';

        const remainingRatio = Math.max(0, (max - nextCount) / max);
        const targetEtaOffsetMs =
          nextCount >= max
            ? 14000
            : Math.max(30000, Math.round(remainingRatio * baseHoldMs));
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

  // Compute Route Composites with Weighted Occupancy & Geofenced Ads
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

      // Compute trust-weighted confidence, report count, recency, and anomaly status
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
            confidenceScore: 0.62,
            source: 'estimated' as const,
            reportCount: 0,
            validReportCount: 0,
            updatedAgoText: '3m ago',
            text: 'Estimated by schedule · 0 reports',
            hasUnverifiedAnomaly: false,
            anomalyNote: undefined,
          };

      // Geofenced Ad trigger (Workflow #3: Commuter within geofence and active ad available)
      const matchingAd = ads.find((a) => a.terminal_id === selectedTerminalId && a.is_active);

      // Route-specific along-the-route merchant vouchers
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
        currentUser,
        authSession,
        devBypassEnabled,
        setDevBypassEnabled,
        isLoginModalOpen,
        loginModalRole,
        openLoginModal,
        closeLoginModal,
        isAuthenticatedForRole,
        requestRoleSwitch,
        signInWithCredentials,
        quickDemoSignIn,
        signOut,
        switchRole,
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
