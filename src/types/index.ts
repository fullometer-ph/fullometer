// FullOMeter (PunoMeter) Type Definitions & Data Models

export type UserRole = 'Commuter' | 'Dispatcher' | 'Coop_Admin' | 'LGU_Analyst' | 'System_Admin';

export type VehicleType = 'Traditional_Jeepney' | 'Modern_Jeepney';

export type DispatchStatus = 'Waiting_In_Holding' | 'Active_Boarding' | 'Next_In_Line' | 'Departed' | 'Cancelled';

export type OccupancyStatus = 'Maluwag' | 'Kalahati' | 'Puno';

export type ReporterType = 'Dispatcher_Verified' | 'Passenger_Crowdsourced' | 'SMS_Shortcode';

export type SubscriptionStatus = 'Trial' | 'Active' | 'Past_Due' | 'Cancelled';

export type SubscriptionTier = 'Basic_Route' | 'Pro_Fleet' | 'Enterprise_Terminal';

export type PropertyOwnerType = 'Mall_Operator' | 'Municipal_LGU' | 'Private_Coop';

export type ApprovalStatus = 'approved' | 'pending' | 'rejected';

export type AuthProviderType = 'google' | 'password' | 'phone' | 'demo';

export type ToastVariant = 'success' | 'info' | 'warning' | 'error';

export interface ToastNotification {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
  createdAtMs: number;
}

export interface PortalAccessRequest {
  uid: string;
  applicantName: string;
  requestedRole: Exclude<UserRole, 'Commuter'>;
  assignedTerminalId: string;
  organization: string;
  notes?: string;
  status: ApprovalStatus;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  user_id: string;
  email?: string;
  phone_number: string;
  full_name: string;
  role: UserRole;
  approval_status?: ApprovalStatus;
  coop_id?: string;
  assigned_terminal_id?: string;
  trust_score: number; // 0.0 to 5.0
  created_at: string;
  updated_at: string;
}

export interface AuthSession {
  userId: string;
  uid: string;
  role: UserRole;
  approvedRole: UserRole;
  approvalStatus: ApprovalStatus;
  fullName: string;
  email: string;
  phoneNumber?: string;
  emailVerified: boolean;
  provider: AuthProviderType;
  staffCode: string;
  assignedTerminalId?: string;
  isDemoMode: boolean;
  isPitchMode?: boolean;
  signedInAt: string;
}

export interface RoleAccountMeta {
  role: UserRole;
  shortLabel: string;
  portalName: string;
  roleBadge: string;
  description: string;
  corridorScope: string;
  sampleUserId: string;
  sampleFullName: string;
  sampleShortName: string;
  sampleEmail: string;
  sampleStaffCode: string;
  samplePin: string;
}

export interface Transport_Coop {
  coop_id: string;
  name: string;
  registration_number: string;
  contact_person: string;
  billing_email: string;
  subscription_status: SubscriptionStatus;
  subscription_tier: SubscriptionTier;
  created_at: string;
}

export interface Terminal {
  terminal_id: string;
  name: string;
  city: string;
  geo_latitude: number;
  geo_longitude: number;
  property_owner_type: PropertyOwnerType;
  total_loading_bays: number;
  created_at: string;
}

export interface RouteStop {
  order: number;
  name: string;
  subtitle?: string;
  lat: number;
  lng: number;
  segment_minutes: number;
  cumulative_minutes: number;
  is_transfer_hub?: boolean;
  transfer_note?: string;
  is_origin_terminal?: boolean;
}

export interface Route {
  route_id: string;
  terminal_id: string;
  route_code?: string; // e.g., "Bauan – Batangas", "Lemery – Batangas", "Mabini – Batangas"
  line_name?: string; // e.g., "Bauan – San Pascual – Batangas City Corridor"
  line_color?: string; // e.g., "#0066FF"
  is_passing_corridor?: boolean;
  passing_corridor_note?: string;
  route_name: string;
  origin_name: string;
  destination_name: string;
  vehicle_type: VehicleType;
  bus_company?: string; // optional operator name
  base_fare: number;
  student_discount_fare: number;
  estimated_transit_minutes: number;
  distance_km: number;
  stops?: RouteStop[];
  created_at: string;
}

export interface Vehicle {
  vehicle_id: string;
  plate_number: string;
  body_number: string;
  driver_name: string;
  coop_id: string;
  vehicle_type: VehicleType;
  bus_company?: string; // For provincial buses
  max_passenger_capacity: number;
  created_at: string;
}

export interface Queue_Entry {
  queue_id: string;
  terminal_id: string;
  route_id: string;
  vehicle_id: string;
  bay_number: number;
  position_in_queue: number;
  dispatch_status: DispatchStatus;
  current_occupancy_status: OccupancyStatus;
  current_passenger_count: number;
  estimated_dispatch_time: string; // ISO string
  joined_queue_at: string;
  departed_at?: string;
}

export interface Occupancy_Report {
  report_id: string;
  queue_id: string;
  vehicle_id: string;
  reporter_id: string;
  reporter_name?: string;
  reporter_type: ReporterType;
  reported_occupancy: OccupancyStatus;
  reported_count?: number;
  reporter_latlong?: string;
  reporter_trust_score?: number;
  report_weight?: number;
  is_anomaly?: boolean;
  anomaly_reason?: string;
  flagged_inaccurate?: boolean;
  flagged_count?: number;
  points_awarded?: number;
  is_valid: boolean;
  timestamp: string;
}

export type MerchantTier = 'Free_Community' | 'Official_Verified';

export interface Ad_Campaign {
  campaign_id: string;
  merchant_name: string;
  merchant_category: string;
  partner_tier?: MerchantTier;
  terminal_id?: string;
  route_id?: string; // specific route the merchant is located along
  stop_landmark?: string; // e.g. "San Pascual Crossing", "BSU Main II Gate 1", "Kumintang Capitolio", "Bagong Bayan"
  headline: string;
  body_text: string;
  call_to_action_url: string;
  banner_image_url?: string;
  badge_text?: string;
  distance_meters: number;
  discount_code?: string;
  discount_value?: string; // e.g. "20% OFF", "₱30 OFF", "FREE DRINK"
  geofence_radius_meters: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
  click_count: number;
  impression_count: number;
  redemption_count?: number;
  cost_per_redemption?: number; // Fee charged per verified cashier claim (e.g. ₱3 - ₱5)
  monthly_sponsorship_fee?: number; // Monthly flat fee for Official Verified (e.g. ₱799)
  commission_rate_percent?: number; // Optional rev share (e.g. 5%)
  estimated_sales_generated?: number; // Total peso sales driven to merchant
}

export interface SmsMessage {
  id: string;
  phone: string;
  raw_text: string;
  parsed_status?: OccupancyStatus;
  parsed_identifier?: string;
  is_success: boolean;
  error_reason?: string;
  timestamp: string;
}

export interface RouteQueueComposite {
  route: Route;
  activeQueue?: Queue_Entry;
  activeVehicle?: Vehicle;
  nextInLine?: Queue_Entry;
  nextVehicle?: Vehicle;
  holdingCount: number;
  confidenceScore: {
    text: string;
    score: number; // 0 to 1
    source: 'dispatcher' | 'crowdsourced' | 'estimated';
    updatedAgoText: string;
    reportCount: number;
    confidenceLevel: 'high' | 'medium' | 'low';
    isStale?: boolean;
    lastReportAgeMinutes?: number | null;
    hasUnverifiedAnomaly?: boolean;
    anomalyNote?: string;
  };
  geofencedAd?: Ad_Campaign;
  routeVouchers?: Ad_Campaign[];
}

export interface ActiveRideSession {
  ride_id: string;
  queue_id: string;
  vehicle_id: string;
  route_id: string;
  terminal_id: string;
  bay_number: number;
  plate_number: string;
  body_number: string;
  route_code: string;
  route_name: string;
  max_capacity: number;
  boarded_at: string;
  last_confirmed_at: string;
  last_update_latlong: { lat: number; lng: number };
  last_reported_at?: string;
  updates_submitted: number;
  consistency_status: 'verified_on_route' | 'gps_corridor_checked' | 'demo_location_anchored';
}

export type SimulationPreset = 'steady' | 'rush_hour' | 'transfer_peak';

export type TrafficCongestionLevel = 'smooth' | 'slow' | 'heavy' | 'standstill';

export type TrafficSimulationMode = 'auto' | 'smooth' | 'slow' | 'heavy' | 'standstill';

export type TrafficApiStatus =
  | 'idle'
  | 'loading'
  | 'live'
  | 'cached'
  | 'simulated'
  | 'error'
  | 'offline';

export interface TrafficSpeedPathSegment {
  path: Array<{ lat: number; lng: number }>;
  speed: 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM';
  level: TrafficCongestionLevel;
}

export interface RouteLiveTrafficSummary {
  corridorLeg: 'outbound' | 'return' | 'full';
  routeId: string;
  distanceMeters: number;
  durationMillis: number;
  staticDurationMillis: number;
  speedPaths: TrafficSpeedPathSegment[];
  fetchedAtMs: number;
  source: 'routes_api' | 'simulated';
  fromCache?: boolean;
  error?: string | null;
}

export interface TrafficHotspot {
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lng: number;
  corridorSegmentId: string;
  routes: string[];
  freeFlowSpeedKph: number;
  recurringPeakHours: number[];
  recurringPeakLabel: string;
  hourlyBaselineScores: Record<number, number>; // hour 0..23 -> 0..100 congestion baseline
  transferTip?: string;
}

export interface TrafficHourlyPoint {
  hour: number;
  label: string;
  score: number;
  level: TrafficCongestionLevel;
  isPeak: boolean;
}

export interface TrafficHotspotLive extends TrafficHotspot {
  congestionScore: number; // 0..100
  level: TrafficCongestionLevel;
  currentSpeedKph: number;
  delayMinsPerKm: number;
  nearbyPunoCount: number;
  nearbyQueueCount: number;
  updatedAtMs: number;
  hourlyProfile: TrafficHourlyPoint[];
  bestTimeToLeave: string;
}

export interface TrafficSegmentTelemetry {
  id: string;
  label: string;
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  path: Array<{ lat: number; lng: number }>;
  congestionScore: number;
  level: TrafficCongestionLevel;
  speedKph: number;
  freeFlowSpeedKph: number;
  delayMinsPerKm: number;
  routes: string[];
}

export interface TrafficSnapshot {
  id: string;
  hotspotId: string;
  timestampIso: string;
  hourOfDay: number;
  dayOfWeek: number; // 0 (Sun) .. 6 (Sat)
  speedKph: number;
  congestionScore: number;
  level: TrafficCongestionLevel;
  delayMinsPerKm: number;
  punoReportsCount: number;
}

