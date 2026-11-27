export type NavPage =
  | 'welcome'
  | 'command'
  | 'breathebot'
  | 'routine'
  | 'indoor'
  | 'mobility'
  | 'impact'
  | 'community'
  | 'education';

export type AqiStandard = 'CPCB' | 'US_EPA';

export type AqiCategoryName =
  | 'Good'
  | 'Satisfactory'
  | 'Moderate'
  | 'Poor'
  | 'Very Poor'
  | 'Severe'
  | 'Unhealthy for Sensitive Groups'
  | 'Unhealthy'
  | 'Very Unhealthy'
  | 'Hazardous';

export interface UserProfile {
  userId: string;
  displayName?: string;
  email?: string;
  city: string;
  area: string;
  pinCode: string;
  countryCode: string;
  lat: number;
  lon: number;
  familyCount: number;
  hasChildren: boolean;
  hasElderly: boolean;
  hasOutdoorWorkers: boolean;
  hasPets: boolean;
  lifestyle: 'Student' | 'Working professional' | 'Homemaker' | 'Outdoor worker' | 'Senior citizen' | 'Other';
  primaryTransport: 'Two-wheeler' | 'Car' | 'Public transport' | 'Walking' | 'Cycling' | 'Electric vehicle';
  homeType: 'Apartment' | 'Independent house' | 'Shared accommodation';
  hasVentilation: boolean;
  hasAirPurifier: boolean;
  hasIndoorPlants: boolean;
  preferences: string[];
  alertThreshold: number;
  onboardingCompleted: boolean;
}

export interface HourlyReading {
  time: string;
  label: string;
  pm25: number | null;
  pm10: number | null;
  aqi: number | null;
  dataType: 'historical' | 'live' | 'forecast';
}

export interface DailyPattern {
  day: string;
  date: string;
  avgAqi: number | null;
  avgPm25: number | null;
  avgPm10: number | null;
  dataType: 'historical';
}

export interface TimeOfDayStat {
  period: 'Morning' | 'Afternoon' | 'Evening';
  avgAqi: number | null;
  avgPm25: number | null;
}

export interface SmartAlert {
  id: string;
  severity: 'info' | 'warning' | 'danger';
  severityLabel: string;
  title: string;
  message: string;
  basis: string;
}

export interface EnvironmentData {
  unavailable: boolean;
  unavailableMessage?: string;
  locationLabel: string;
  countryCode: string;
  lat: number;
  lon: number;
  standard: AqiStandard;
  aqi: number | null;
  category: string;
  colorHex: string;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  ozone: number | null;
  temperature: number | null;
  humidity: number | null;
  windSpeed: number | null;
  precipitation: number | null;
  updatedAt: string;
  source: string;
  stationName: string;
  dataType: 'live' | 'modelled' | 'unavailable';
  hourly24h: HourlyReading[];
  weeklyPattern: DailyPattern[];
  timeOfDayComparison: TimeOfDayStat[];
  smartAlerts: SmartAlert[];
}

export interface CommandInsightResponse {
  air_quality_summary: string;
  aqi_category: string;
  pollution_explanation: string;
  family_recommendations: Array<{
    action: string;
    reason: string;
    priority: 'High' | 'Medium' | 'Low';
    cost: 'Free' | 'Low-cost' | 'Investment-based';
    targetGroup?: 'All' | 'Children' | 'Elderly' | 'Adults';
  }>;
  indoor_actions: string[];
  sustainable_actions: string[];
  environmental_impact: {
    co2_avoided_kg: number | null;
    calculation_status: string;
  };
  data_confidence: string;
  vulnerable_member_notes?: {
    children: string;
    elderly: string;
    adults: string;
  };
}

export interface BreatheBotStructuredReply {
  conversationalReply: string;
  agentsConsulted: string[];
  structuredRecommendation: {
    situation: string;
    explanation: string;
    recommendedAction: string;
    expectedBenefit: string;
    environmentalImpact: string;
    cost: 'Free' | 'Low-cost' | 'Investment-based';
    confidence: 'Based on actual data' | 'General guidance' | 'Estimate';
  };
  safetyNotice?: string;
}

export interface BreatheBotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  language?: 'en' | 'hi' | 'ta';
  structured?: BreatheBotStructuredReply;
}

export interface RoutineItem {
  id: string;
  time: string;
  title: string;
  category: 'Morning' | 'Commute' | 'Indoor' | 'Evening' | 'Sustainable' | 'Personal';
  actions: string[];
  aiReason: string;
  exposureRisk: 'Low' | 'Moderate' | 'High';
  ecoBenefit: string;
  completed: boolean;
}

export interface DailyRoutine {
  id?: string;
  dateKey: string;
  city: string;
  aqiAtGeneration: number;
  items: RoutineItem[];
}

export interface ImpactLog {
  id: string;
  actionType: string;
  category: 'mobility' | 'energy' | 'waste' | 'indoor' | 'purchasing';
  title: string;
  distanceKm?: number;
  baselineMode?: string;
  chosenMode?: string;
  emissionFactorUsed: string;
  co2AvoidedKg: number;
  pollutantsAvoidedG: number;
  calculationMethod: string;
  isEstimated: boolean;
  createdAtIso: string;
}

export interface CommunityReport {
  id: string;
  userId: string;
  authorName: string;
  category:
    | 'garbage_burning'
    | 'vehicle_idling'
    | 'visible_smoke'
    | 'construction_dust'
    | 'industrial_smoke'
    | 'road_dust';
  description: string;
  city: string;
  area?: string;
  latitude?: number;
  longitude?: number;
  photoDataUrl?: string;
  reportedAt: string;
  isDemo?: boolean;
}

export interface CommunityChallenge {
  id: string;
  title: string;
  durationLabel: string;
  description: string;
  targetActions: number;
  participantsDemo: number;
  estimatedCo2PerActionKg: number;
}

export interface CommunityProfile {
  userId: string;
  displayName: string;
  city: string;
  badge: string;
  sustainableActions: number;
  lowEmissionJourneys: number;
  co2AvoidedKg: number;
  joinedChallenges: string[];
  isDemo?: boolean;
}
