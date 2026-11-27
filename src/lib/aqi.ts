import type { AqiStandard } from '../types';

export interface AqiClassification {
  aqi: number;
  category: string;
  colorHex: string;
  textHex: string;
  bgTint: string;
  standard: AqiStandard;
  guidance: string;
}

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

// Official India CPCB National AQI Breakpoints
const CPCB_PM25: Breakpoint[] = [
  { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
  { cLow: 31, cHigh: 60, iLow: 51, iHigh: 100 },
  { cLow: 61, cHigh: 90, iLow: 101, iHigh: 200 },
  { cLow: 91, cHigh: 120, iLow: 201, iHigh: 300 },
  { cLow: 121, cHigh: 250, iLow: 301, iHigh: 400 },
  { cLow: 251, cHigh: 500, iLow: 401, iHigh: 500 },
];

const CPCB_PM10: Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 101, cHigh: 250, iLow: 101, iHigh: 200 },
  { cLow: 251, cHigh: 350, iLow: 201, iHigh: 300 },
  { cLow: 351, cHigh: 430, iLow: 301, iHigh: 400 },
  { cLow: 431, cHigh: 600, iLow: 401, iHigh: 500 },
];

// US EPA 2024 AQI Breakpoints for PM2.5 and PM10
const EPA_PM25: Breakpoint[] = [
  { cLow: 0, cHigh: 9.0, iLow: 0, iHigh: 50 },
  { cLow: 9.1, cHigh: 35.4, iLow: 51, iHigh: 100 },
  { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150 },
  { cLow: 55.5, cHigh: 125.4, iLow: 151, iHigh: 200 },
  { cLow: 125.5, cHigh: 225.4, iLow: 201, iHigh: 300 },
  { cLow: 225.5, cHigh: 500.4, iLow: 301, iHigh: 500 },
];

const EPA_PM10: Breakpoint[] = [
  { cLow: 0, cHigh: 54, iLow: 0, iHigh: 50 },
  { cLow: 55, cHigh: 154, iLow: 51, iHigh: 100 },
  { cLow: 155, cHigh: 254, iLow: 101, iHigh: 150 },
  { cLow: 255, cHigh: 354, iLow: 151, iHigh: 200 },
  { cLow: 355, cHigh: 424, iLow: 201, iHigh: 300 },
  { cLow: 425, cHigh: 604, iLow: 301, iHigh: 500 },
];

function computeSubIndex(conc: number, bps: Breakpoint[]): number {
  const c = Math.max(0, conc);
  for (const bp of bps) {
    if (c <= bp.cHigh) {
      return Math.round(((bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow)) * (c - bp.cLow) + bp.iLow);
    }
  }
  return 500;
}

export function classifyAqi(
  pm25: number | null,
  pm10: number | null,
  standard: AqiStandard = 'CPCB',
  directAqi?: number | null
): AqiClassification {
  let aqi = directAqi ?? 0;
  if (directAqi == null) {
    const idx25 = pm25 != null ? computeSubIndex(pm25, standard === 'CPCB' ? CPCB_PM25 : EPA_PM25) : 0;
    const idx10 = pm10 != null ? computeSubIndex(pm10, standard === 'CPCB' ? CPCB_PM10 : EPA_PM10) : 0;
    aqi = Math.max(idx25, idx10);
  }

  if (standard === 'CPCB') {
    if (aqi <= 50) {
      return {
        aqi,
        category: 'Good',
        colorHex: '#164E3B',
        textHex: '#164E3B',
        bgTint: 'rgba(185, 228, 205, 0.35)',
        standard,
        guidance: 'Minimal impact. Ideal conditions for outdoor activities and natural cross-ventilation.',
      };
    }
    if (aqi <= 100) {
      return {
        aqi,
        category: 'Satisfactory',
        colorHex: '#2E7D5B',
        textHex: '#164E3B',
        bgTint: 'rgba(185, 228, 205, 0.25)',
        standard,
        guidance: 'Minor breathing discomfort possible for unusually sensitive people. Safe for general outdoor routines.',
      };
    }
    if (aqi <= 200) {
      return {
        aqi,
        category: 'Moderate',
        colorHex: '#D99B26',
        textHex: '#8C5B00',
        bgTint: 'rgba(244, 185, 66, 0.22)',
        standard,
        guidance: 'Children, elderly members, and people with respiratory sensitivities should pace prolonged outdoor exertion.',
      };
    }
    if (aqi <= 300) {
      return {
        aqi,
        category: 'Poor',
        colorHex: '#D97724',
        textHex: '#8C3E00',
        bgTint: 'rgba(244, 185, 66, 0.28)',
        standard,
        guidance: 'Fine particulate matter may affect sensitive individuals. Reduce prolonged outdoor exertion and keep windows closed during peak traffic.',
      };
    }
    if (aqi <= 400) {
      return {
        aqi,
        category: 'Very Poor',
        colorHex: '#E76F51',
        textHex: '#9C3219',
        bgTint: 'rgba(231, 111, 81, 0.18)',
        standard,
        guidance: 'Avoid strenuous outdoor exercise. Use a properly fitted N95 or equivalent particulate respirator outdoors and run HEPA filtration indoors if available.',
      };
    }
    return {
      aqi,
      category: 'Severe',
      colorHex: '#B83B24',
      textHex: '#7D1E0D',
      bgTint: 'rgba(231, 111, 81, 0.25)',
      standard,
      guidance: 'Serious exposure risk. Stay indoors, avoid outdoor exercise, seal gaps where feasible, and wear a well-fitted N95 respirator if stepping outside is unavoidable.',
    };
  }

  // US EPA standard
  if (aqi <= 50) {
    return {
      aqi,
      category: 'Good',
      colorHex: '#164E3B',
      textHex: '#164E3B',
      bgTint: 'rgba(185, 228, 205, 0.35)',
      standard,
      guidance: 'Clean air quality with little or no risk from particulate pollution.',
    };
  }
  if (aqi <= 100) {
    return {
      aqi,
      category: 'Moderate',
      colorHex: '#D99B26',
      textHex: '#8C5B00',
      bgTint: 'rgba(244, 185, 66, 0.22)',
      standard,
      guidance: 'Acceptable air quality; unusually sensitive individuals should monitor symptoms during prolonged exertion.',
    };
  }
  if (aqi <= 150) {
    return {
      aqi,
      category: 'Unhealthy for Sensitive Groups',
      colorHex: '#D97724',
      textHex: '#8C3E00',
      bgTint: 'rgba(244, 185, 66, 0.28)',
      standard,
      guidance: 'Children, older adults, and sensitive groups should shorten prolonged outdoor activities.',
    };
  }
  if (aqi <= 200) {
    return {
      aqi,
      category: 'Unhealthy',
      colorHex: '#E76F51',
      textHex: '#9C3219',
      bgTint: 'rgba(231, 111, 81, 0.18)',
      standard,
      guidance: 'Everyone should limit prolonged outdoor exertion; move exercise indoors.',
    };
  }
  if (aqi <= 300) {
    return {
      aqi,
      category: 'Very Unhealthy',
      colorHex: '#B83B24',
      textHex: '#7D1E0D',
      bgTint: 'rgba(231, 111, 81, 0.25)',
      standard,
      guidance: 'Avoid outdoor physical exertion. Use fitted N95 respirators if outdoor travel is necessary.',
    };
  }
  return {
    aqi,
    category: 'Hazardous',
    colorHex: '#8F2414',
    textHex: '#591208',
    bgTint: 'rgba(231, 111, 81, 0.3)',
    standard,
    guidance: 'Emergency-level conditions. Remain indoors with clean filtered air and avoid outdoor exertion.',
  };
}

export interface TransportModeSpec {
  id: string;
  label: string;
  co2GramsPerKm: number; // per vehicle or per passenger-km
  perPassengerDivisible: boolean;
  localPollutantsGramsPerKm: number; // estimated PM2.5 + NOx tailpipe proxy
  avgSpeedKmh: number;
  costPerKmInr: number;
  costLabel: string;
  exposureRiskNote: string;
}

export const TRANSPORT_MODES: TransportModeSpec[] = [
  {
    id: 'petrol_car',
    label: 'Private Petrol Car',
    co2GramsPerKm: 171,
    perPassengerDivisible: true,
    localPollutantsGramsPerKm: 0.42,
    avgSpeedKmh: 24,
    costPerKmInr: 9.5,
    costLabel: 'Fuel + parking est.',
    exposureRiskNote: 'Cabin recirculation helps during high smog, though contributes most tailpipe emissions.',
  },
  {
    id: 'diesel_vehicle',
    label: 'Diesel Vehicle',
    co2GramsPerKm: 164,
    perPassengerDivisible: true,
    localPollutantsGramsPerKm: 0.78,
    avgSpeedKmh: 24,
    costPerKmInr: 8.5,
    costLabel: 'Fuel + parking est.',
    exposureRiskNote: 'Higher NOx and particulate tailpipe emissions compared with petrol or electric transit.',
  },
  {
    id: 'two_wheeler',
    label: 'Two-Wheeler',
    co2GramsPerKm: 72,
    perPassengerDivisible: true,
    localPollutantsGramsPerKm: 0.34,
    avgSpeedKmh: 28,
    costPerKmInr: 3.2,
    costLabel: 'Fuel est.',
    exposureRiskNote: 'Direct roadside particulate exposure; use a fitted N95 respirator in Poor+ AQI.',
  },
  {
    id: 'carpool',
    label: 'Carpool (Shared)',
    co2GramsPerKm: 171,
    perPassengerDivisible: true,
    localPollutantsGramsPerKm: 0.42,
    avgSpeedKmh: 23,
    costPerKmInr: 3.5,
    costLabel: 'Shared fuel split',
    exposureRiskNote: 'Cuts per-person emissions significantly when sharing 3+ seats.',
  },
  {
    id: 'public_bus',
    label: 'Public Bus',
    co2GramsPerKm: 68,
    perPassengerDivisible: false,
    localPollutantsGramsPerKm: 0.18,
    avgSpeedKmh: 18,
    costPerKmInr: 1.8,
    costLabel: 'Standard transit fare',
    exposureRiskNote: 'Low per-passenger footprint; electric or CNG fleets lower local particulates further.',
  },
  {
    id: 'metro_train',
    label: 'Metro or Train',
    co2GramsPerKm: 35,
    perPassengerDivisible: false,
    localPollutantsGramsPerKm: 0.03,
    avgSpeedKmh: 36,
    costPerKmInr: 2.2,
    costLabel: 'Metro/rail fare',
    exposureRiskNote: 'Zero direct street-level tailpipe exhaust and predictable off-road travel times.',
  },
  {
    id: 'electric_vehicle',
    label: 'Electric Vehicle',
    co2GramsPerKm: 54,
    perPassengerDivisible: true,
    localPollutantsGramsPerKm: 0.05,
    avgSpeedKmh: 24,
    costPerKmInr: 2.4,
    costLabel: 'Grid charging est.',
    exposureRiskNote: 'Zero tailpipe exhaust (non-exhaust brake/tire dust still applies; grid-mix CO2 factor used).',
  },
  {
    id: 'cycling',
    label: 'Cycling',
    co2GramsPerKm: 0,
    perPassengerDivisible: false,
    localPollutantsGramsPerKm: 0,
    avgSpeedKmh: 14,
    costPerKmInr: 0,
    costLabel: 'Zero fuel cost',
    exposureRiskNote: 'Zero emissions. Recommended when AQI is Good/Satisfactory; avoid heavy exertion when AQI is Poor+.',
  },
  {
    id: 'walking',
    label: 'Walking',
    co2GramsPerKm: 0,
    perPassengerDivisible: false,
    localPollutantsGramsPerKm: 0,
    avgSpeedKmh: 4.8,
    costPerKmInr: 0,
    costLabel: 'Zero cost',
    exposureRiskNote: 'Zero emissions for short distances (< 3 km). Choose tree-lined inner lanes away from arterial traffic.',
  },
];
