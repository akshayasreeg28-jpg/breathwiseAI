import { classifyAqi } from '../src/lib/aqi';
import type {
  AqiStandard,
  DailyPattern,
  EnvironmentData,
  HourlyReading,
  SmartAlert,
  TimeOfDayStat,
} from '../src/types';

export interface GeocodeResult {
  displayName: string;
  city: string;
  area: string;
  pinCode: string;
  countryCode: string;
  lat: number;
  lon: number;
}

const NOMINATIM_HEADERS = {
  'User-Agent': 'BreatheWiseAI/1.0 (environmental-wellness-app)',
  Accept: 'application/json',
};

export async function searchLocations(query: string): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > 120) return [];

  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(trimmed)}`;
  const res = await fetch(url, { headers: NOMINATIM_HEADERS, signal: AbortSignal.timeout(6000) });
  if (!res.ok) {
    throw new Error(`Geocoding service returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
    address?: Record<string, string>;
  }>;

  return data.map((item) => {
    const addr = item.address || {};
    const city =
      addr.city || addr.town || addr.village || addr.state_district || addr.county || addr.state || trimmed;
    const area = addr.suburb || addr.neighbourhood || addr.quarter || addr.road || addr.city_district || '';
    const pinCode = addr.postcode || '';
    const countryCode = (addr.country_code || 'in').toUpperCase();
    return {
      displayName: item.display_name,
      city,
      area,
      pinCode,
      countryCode,
      lat: Number(item.lat),
      lon: Number(item.lon),
    };
  });
}

export async function reverseGeocode(lat: number, lon: number): Promise<GeocodeResult> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lon}`;
  const res = await fetch(url, { headers: NOMINATIM_HEADERS, signal: AbortSignal.timeout(6000) });
  if (!res.ok) {
    throw new Error(`Reverse geocoding returned HTTP ${res.status}`);
  }
  const item = (await res.json()) as {
    display_name?: string;
    address?: Record<string, string>;
  };
  const addr = item.address || {};
  const city = addr.city || addr.town || addr.village || addr.state_district || addr.state || 'Selected Location';
  const area = addr.suburb || addr.neighbourhood || addr.quarter || addr.road || '';
  const pinCode = addr.postcode || '';
  const countryCode = (addr.country_code || 'IN').toUpperCase();

  return {
    displayName: item.display_name || `${city} (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
    city,
    area,
    pinCode,
    countryCode,
    lat,
    lon,
  };
}

interface OpenAqStation {
  name: string;
  pm25?: number | null;
  pm10?: number | null;
  lastUpdated?: string;
}

async function fetchNearestOpenAqStation(lat: number, lon: number): Promise<OpenAqStation | null> {
  try {
    const url = `https://api.openaq.org/v3/locations?coordinates=${lat.toFixed(4)},${lon.toFixed(4)}&radius=25000&limit=3`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'BreatheWiseAI/1.0' },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: Array<{
        name?: string;
        locality?: string;
        datetimeLast?: { utc?: string };
      }>;
    };
    const first = json.results?.[0];
    if (!first?.name) return null;
    return {
      name: first.locality ? `${first.name} (${first.locality})` : first.name,
      lastUpdated: first.datetimeLast?.utc,
    };
  } catch {
    return null;
  }
}

export async function fetchEnvironmentData(params: {
  lat: number;
  lon: number;
  locationLabel: string;
  countryCode: string;
  preferredStandard?: AqiStandard;
  alertThreshold?: number;
}): Promise<EnvironmentData> {
  const { lat, lon, locationLabel, countryCode, preferredStandard, alertThreshold = 150 } = params;
  const standard: AqiStandard = preferredStandard || (countryCode.toUpperCase() === 'IN' ? 'CPCB' : 'US_EPA');

  try {
    const aqUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
      `&current=pm10,pm2_5,nitrogen_dioxide,ozone` +
      `&hourly=pm10,pm2_5` +
      `&past_days=7&forecast_days=2&timezone=auto`;

    const wxUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation&timezone=auto`;

    const [aqRes, wxRes, openAqStation] = await Promise.all([
      fetch(aqUrl, { signal: AbortSignal.timeout(7000) }),
      fetch(wxUrl, { signal: AbortSignal.timeout(7000) }),
      fetchNearestOpenAqStation(lat, lon),
    ]);

    if (!aqRes.ok || !wxRes.ok) {
      throw new Error('Upstream environmental API returned non-OK status');
    }

    const aqJson = (await aqRes.json()) as {
      current?: {
        time?: string;
        pm10?: number | null;
        pm2_5?: number | null;
        nitrogen_dioxide?: number | null;
        ozone?: number | null;
      };
      hourly?: {
        time: string[];
        pm10: Array<number | null>;
        pm2_5: Array<number | null>;
      };
    };

    const wxJson = (await wxRes.json()) as {
      current?: {
        time?: string;
        temperature_2m?: number | null;
        relative_humidity_2m?: number | null;
        wind_speed_10m?: number | null;
        precipitation?: number | null;
      };
    };

    const pm25 = aqJson.current?.pm2_5 ?? null;
    const pm10 = aqJson.current?.pm10 ?? null;
    const no2 = aqJson.current?.nitrogen_dioxide ?? null;
    const ozone = aqJson.current?.ozone ?? null;

    const temperature = wxJson.current?.temperature_2m ?? null;
    const humidity = wxJson.current?.relative_humidity_2m ?? null;
    const windSpeed = wxJson.current?.wind_speed_10m ?? null;
    const precipitation = wxJson.current?.precipitation ?? null;

    if (pm25 == null && pm10 == null) {
      throw new Error('No particulate readings available for coordinates');
    }

    const classified = classifyAqi(pm25, pm10, standard);

    // Build actual last-24h hourly series from returned Open-Meteo timestamps
    const times = aqJson.hourly?.time ?? [];
    const pm25Arr = aqJson.hourly?.pm2_5 ?? [];
    const pm10Arr = aqJson.hourly?.pm10 ?? [];

    const currentIsoPrefix = (aqJson.current?.time || new Date().toISOString()).slice(0, 13);
    let currentIdx = times.findIndex((t) => t.startsWith(currentIsoPrefix));
    if (currentIdx === -1) {
      // fallback to last index with non-null pm25 before future forecast
      currentIdx = Math.max(0, times.length - 48);
    }

    const start24 = Math.max(0, currentIdx - 23);
    const hourly24h: HourlyReading[] = [];
    for (let i = start24; i <= currentIdx && i < times.length; i++) {
      const p25 = pm25Arr[i] ?? null;
      const p10 = pm10Arr[i] ?? null;
      const c = p25 != null || p10 != null ? classifyAqi(p25, p10, standard) : null;
      hourly24h.push({
        time: times[i],
        label: times[i].slice(11, 16),
        pm25: p25 != null ? Number(p25.toFixed(1)) : null,
        pm10: p10 != null ? Number(p10.toFixed(1)) : null,
        aqi: c ? c.aqi : null,
        dataType: i === currentIdx ? 'live' : 'historical',
      });
    }

    // Build 7-day weekly pattern from actual past days in the returned hourly series
    const dayBuckets = new Map<string, { pm25: number[]; pm10: number[]; aqi: number[] }>();
    for (let i = 0; i <= currentIdx && i < times.length; i++) {
      const dateStr = times[i].slice(0, 10);
      const p25 = pm25Arr[i];
      const p10 = pm10Arr[i];
      if (p25 == null && p10 == null) continue;
      if (!dayBuckets.has(dateStr)) {
        dayBuckets.set(dateStr, { pm25: [], pm10: [], aqi: [] });
      }
      const b = dayBuckets.get(dateStr)!;
      if (p25 != null) b.pm25.push(p25);
      if (p10 != null) b.pm10.push(p10);
      b.aqi.push(classifyAqi(p25 ?? null, p10 ?? null, standard).aqi);
    }

    const weeklyPattern: DailyPattern[] = Array.from(dayBuckets.entries())
      .slice(-7)
      .map(([dateStr, vals]) => {
        const avg = (arr: number[]) =>
          arr.length ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10 : null;
        const d = new Date(`${dateStr}T12:00:00Z`);
        const day = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
        const avgAqiVal = avg(vals.aqi);
        return {
          day,
          date: dateStr,
          avgAqi: avgAqiVal != null ? Math.round(avgAqiVal) : null,
          avgPm25: avg(vals.pm25),
          avgPm10: avg(vals.pm10),
          dataType: 'historical',
        };
      });

    // Morning (06-11), Afternoon (12-17), Evening (18-23) comparison from actual readings
    const periods: Record<'Morning' | 'Afternoon' | 'Evening', { aqi: number[]; pm25: number[] }> = {
      Morning: { aqi: [], pm25: [] },
      Afternoon: { aqi: [], pm25: [] },
      Evening: { aqi: [], pm25: [] },
    };

    for (let i = 0; i <= currentIdx && i < times.length; i++) {
      const hour = Number(times[i].slice(11, 13));
      const p25 = pm25Arr[i];
      const p10 = pm10Arr[i];
      if (p25 == null && p10 == null) continue;
      const aqiVal = classifyAqi(p25 ?? null, p10 ?? null, standard).aqi;
      if (hour >= 6 && hour <= 11) {
        periods.Morning.aqi.push(aqiVal);
        if (p25 != null) periods.Morning.pm25.push(p25);
      } else if (hour >= 12 && hour <= 17) {
        periods.Afternoon.aqi.push(aqiVal);
        if (p25 != null) periods.Afternoon.pm25.push(p25);
      } else if (hour >= 18 && hour <= 23) {
        periods.Evening.aqi.push(aqiVal);
        if (p25 != null) periods.Evening.pm25.push(p25);
      }
    }

    const avgOrNull = (arr: number[], decimals = 0) => {
      if (!arr.length) return null;
      const raw = arr.reduce((s, v) => s + v, 0) / arr.length;
      return decimals === 0 ? Math.round(raw) : Number(raw.toFixed(decimals));
    };

    const timeOfDayComparison: TimeOfDayStat[] = (['Morning', 'Afternoon', 'Evening'] as const).map((period) => ({
      period,
      avgAqi: avgOrNull(periods[period].aqi, 0),
      avgPm25: avgOrNull(periods[period].pm25, 1),
    }));

    // Smart Alerts grounded in real numbers
    const smartAlerts: SmartAlert[] = [];
    if (classified.aqi >= alertThreshold || classified.aqi > 200) {
      smartAlerts.push({
        id: 'alert-aqi-threshold',
        severity: classified.aqi > 300 ? 'danger' : 'warning',
        severityLabel: classified.aqi > 300 ? 'High Alert' : 'Advisory',
        title: `AQI at ${classified.aqi} (${classified.category})`,
        message: `Current ${standard === 'CPCB' ? 'CPCB' : 'US EPA'} AQI exceeds your alert threshold (${alertThreshold}). Keep outdoor exertion brief and protect children and elderly family members.`,
        basis: `Current ${standard} reading`,
      });
    }

    if (hourly24h.length >= 4) {
      const recent = hourly24h[hourly24h.length - 1]?.pm25;
      const prev = hourly24h[hourly24h.length - 4]?.pm25;
      if (recent != null && prev != null && recent - prev >= 12) {
        smartAlerts.push({
          id: 'alert-pm25-rise',
          severity: 'warning',
          severityLabel: 'Rising Trend',
          title: `PM2.5 rose by ${(recent - prev).toFixed(1)} µg/m³ over 3 hours`,
          message: 'Fine particulate concentration is trending upward. Close street-facing windows and postpone outdoor play or running.',
          basis: 'Last 3 hours observed trend',
        });
      }
    }

    if (windSpeed != null && windSpeed < 6 && classified.aqi > 120) {
      smartAlerts.push({
        id: 'alert-low-dispersion',
        severity: 'warning',
        severityLabel: 'Dispersion Watch',
        title: `Low wind speed (${windSpeed.toFixed(1)} km/h) may trap pollutants`,
        message: 'Calm winds slow vertical and horizontal pollutant dispersion, which can allow local emissions to accumulate near ground level.',
        basis: 'Open-Meteo surface wind forecast',
      });
    }

    // Check forecast window for a ventilation window
    const futureVentilationHours: string[] = [];
    for (let i = currentIdx + 1; i < Math.min(times.length, currentIdx + 24); i++) {
      const p25 = pm25Arr[i];
      const p10 = pm10Arr[i];
      if (p25 == null && p10 == null) continue;
      const c = classifyAqi(p25 ?? null, p10 ?? null, standard);
      if (c.aqi <= 100) {
        futureVentilationHours.push(times[i].slice(11, 16));
      }
    }

    if (classified.aqi <= 100) {
      smartAlerts.push({
        id: 'alert-ventilation-open',
        severity: 'info',
        severityLabel: 'Favourable Window',
        title: 'Suitable window for natural cross-ventilation',
        message: `Outdoor AQI is currently ${classified.aqi} (${classified.category}). Opening opposite windows for 15–20 minutes can refresh indoor air.`,
        basis: 'Current outdoor air reading',
      });
    } else if (futureVentilationHours.length > 0) {
      smartAlerts.push({
        id: 'alert-ventilation-forecast',
        severity: 'info',
        severityLabel: 'Forecast Window',
        title: `Better ventilation window forecast around ${futureVentilationHours[0]}`,
        message: 'Forecast particulate levels dip into Satisfactory/Good range later. Consider brief cross-ventilation then rather than now.',
        basis: 'Open-Meteo air quality forecast',
      });
    }

    return {
      unavailable: false,
      locationLabel,
      countryCode: countryCode.toUpperCase(),
      lat,
      lon,
      standard,
      aqi: classified.aqi,
      category: classified.category,
      colorHex: classified.colorHex,
      pm25: pm25 != null ? Number(pm25.toFixed(1)) : null,
      pm10: pm10 != null ? Number(pm10.toFixed(1)) : null,
      no2: no2 != null ? Number(no2.toFixed(1)) : null,
      ozone: ozone != null ? Number(ozone.toFixed(1)) : null,
      temperature: temperature != null ? Number(temperature.toFixed(1)) : null,
      humidity: humidity != null ? Math.round(humidity) : null,
      windSpeed: windSpeed != null ? Number(windSpeed.toFixed(1)) : null,
      precipitation: precipitation != null ? Number(precipitation.toFixed(1)) : null,
      updatedAt: aqJson.current?.time || new Date().toISOString(),
      source: openAqStation
        ? `Open-Meteo CAMS Atmospheric Model · Nearest OpenAQ Station: ${openAqStation.name}`
        : 'Open-Meteo Air Quality (Copernicus CAMS) & Weather API',
      stationName: openAqStation ? openAqStation.name : `${locationLabel} Regional Grid`,
      dataType: 'modelled',
      hourly24h,
      weeklyPattern,
      timeOfDayComparison,
      smartAlerts,
    };
  } catch (err) {
    console.error('Environment fetch failed:', err);
    return {
      unavailable: true,
      unavailableMessage:
        'Live air-quality information is temporarily unavailable. General protective recommendations are displayed instead.',
      locationLabel,
      countryCode: countryCode.toUpperCase(),
      lat,
      lon,
      standard,
      aqi: null,
      category: 'Unavailable',
      colorHex: '#5A6B64',
      pm25: null,
      pm10: null,
      no2: null,
      ozone: null,
      temperature: null,
      humidity: null,
      windSpeed: null,
      precipitation: null,
      updatedAt: new Date().toISOString(),
      source: 'Live feed temporarily unavailable',
      stationName: locationLabel,
      dataType: 'unavailable',
      hourly24h: [],
      weeklyPattern: [],
      timeOfDayComparison: [],
      smartAlerts: [
        {
          id: 'alert-unavailable',
          severity: 'info',
          severityLabel: 'Offline Fallback',
          title: 'Live sensor stream unavailable',
          message:
            'Live air-quality information is temporarily unavailable. General protective recommendations are displayed instead.',
          basis: 'System fallback notice',
        },
      ],
    };
  }
}
