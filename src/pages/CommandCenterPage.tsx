import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bot,
  CheckCircle2,
  Droplets,
  FileDown,
  Info,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  Thermometer,
  Users,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LeafletMap } from '../components/LeafletMap';
import { useToast } from '../components/Toast';
import { exportDailyAirQualityPdf } from '../lib/pdfReport';
import type {
  AqiStandard,
  CommandInsightResponse,
  EnvironmentData,
  ImpactLog,
  NavPage,
  UserProfile,
} from '../types';

interface CommandCenterPageProps {
  profile: UserProfile;
  env: EnvironmentData | null;
  loadingEnv: boolean;
  insight: CommandInsightResponse | null;
  loadingInsight: boolean;
  impactLogs: ImpactLog[];
  onRefreshEnv: (standard?: AqiStandard) => Promise<void>;
  onSelectLocation: (loc: {
    city: string;
    area: string;
    pinCode: string;
    countryCode: string;
    lat: number;
    lon: number;
  }) => Promise<void>;
  onUpdateAlertThreshold: (threshold: number) => Promise<void>;
  onRefreshInsight: () => Promise<void>;
  onNavigate: (page: NavPage) => void;
}

export function CommandCenterPage({
  profile,
  env,
  loadingEnv,
  insight,
  loadingInsight,
  impactLogs,
  onRefreshEnv,
  onSelectLocation,
  onUpdateAlertThreshold,
  onRefreshInsight,
  onNavigate,
}: CommandCenterPageProps) {
  const { showToast } = useToast();
  const [cityQuery, setCityQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<
    Array<{ displayName: string; city: string; area: string; pinCode: string; countryCode: string; lat: number; lon: number }>
  >([]);
  const [chartTab, setChartTab] = useState<'24h' | 'weekly' | 'timeofday'>('24h');
  const [metricView, setMetricView] = useState<'aqi' | 'pm25' | 'pm10'>('aqi');
  const [familyTab, setFamilyTab] = useState<'all' | 'children' | 'elderly' | 'adults'>('all');
  const [thresholdInput, setThresholdInput] = useState(profile.alertThreshold || 150);

  const handleSearch = async () => {
    if (!cityQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(cityQuery.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed');
      setSearchResults(data.results || []);
      if (!data.results?.length) {
        showToast('No locations found for that query.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Location search failed', 'error');
    } finally {
      setSearching(false);
    }
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      showToast('Browser geolocation is unavailable.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const res = await fetch(`/api/reverse-geocode?lat=${latitude}&lon=${longitude}`);
          const data = await res.json();
          if (res.ok && data.result) {
            await onSelectLocation({
              city: data.result.city,
              area: data.result.area,
              pinCode: data.result.pinCode,
              countryCode: data.result.countryCode,
              lat: latitude,
              lon: longitude,
            });
            showToast(`Updated location to ${data.result.city}`, 'success');
          }
        } catch {
          showToast('Unable to reverse geocode coordinates.', 'error');
        }
      },
      () => showToast('Location permission declined.', 'info')
    );
  };

  const handleExportPdf = () => {
    if (!env) {
      showToast('Wait for environmental readings to finish loading.', 'info');
      return;
    }
    exportDailyAirQualityPdf({ profile, env, insight, impactLogs });
    showToast('Daily Air Quality Report PDF downloaded.', 'success');
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Top Toolbar: Location Search & Actions */}
      <div className="surface-card rounded-2xl p-4 md:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5A6B64] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder={`Search city or neighbourhood (current: ${profile.city})...`}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#164E3B]/20 bg-[#F5F8F6] text-sm focus:outline-none focus:ring-2 focus:ring-[#164E3B]"
            />
          </div>
          <button
            type="button"
            onClick={handleSearch}
            disabled={searching}
            className="px-4 py-2.5 rounded-xl bg-[#164E3B] text-white text-sm font-medium hover:bg-[#123F30] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {searching ? 'Searching...' : 'Switch Location'}
          </button>
          <button
            type="button"
            onClick={handleGeolocate}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#164E3B]/20 text-sm font-medium text-[#164E3B] hover:bg-[#B9E4CD]/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            Locate Me
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F8F6] border border-[#164E3B]/10">
            {(['CPCB', 'US_EPA'] as const).map((std) => (
              <button
                key={std}
                type="button"
                onClick={() => onRefreshEnv(std)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  env?.standard === std
                    ? 'bg-[#164E3B] text-white'
                    : 'text-[#5A6B64] hover:text-[#202B27]'
                }`}
              >
                {std === 'CPCB' ? 'CPCB (India)' : 'US EPA'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onRefreshEnv()}
            disabled={loadingEnv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#164E3B]/20 text-xs font-semibold text-[#202B27] hover:bg-[#F5F8F6] whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingEnv ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#164E3B]/10 text-[#164E3B] text-xs font-semibold hover:bg-[#164E3B]/20 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Daily PDF
          </button>
        </div>
      </div>

      {searchResults.length > 0 && (
        <div className="surface-card rounded-2xl divide-y divide-[#164E3B]/10 overflow-hidden">
          {searchResults.map((r, i) => (
            <button
              key={i}
              type="button"
              onClick={async () => {
                setSearchResults([]);
                setCityQuery('');
                await onSelectLocation({
                  city: r.city,
                  area: r.area,
                  pinCode: r.pinCode,
                  countryCode: r.countryCode,
                  lat: r.lat,
                  lon: r.lon,
                });
                showToast(`Loaded air quality for ${r.city}`, 'success');
              }}
              className="w-full text-left px-5 py-3 hover:bg-[#B9E4CD]/25 transition-colors flex items-center justify-between gap-4 cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold text-[#202B27]">
                  {r.city}{r.area ? ` · ${r.area}` : ''}
                </div>
                <div className="text-xs text-[#5A6B64]">{r.displayName}</div>
              </div>
              <span className="text-xs font-semibold text-[#164E3B] shrink-0">Select</span>
            </button>
          ))}
        </div>
      )}

      {/* Unavailable Warning */}
      {env?.unavailable && (
        <div className="surface-card rounded-2xl p-5 border-[#F4B942] bg-[#F4B942]/10 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#9C6500] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-[#202B27]">Live Air Quality Notice</h3>
            <p className="text-sm text-[#5A6B64] mt-0.5">{env.unavailableMessage}</p>
          </div>
        </div>
      )}

      {/* Primary KPI Grid + Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* AQI Primary Card */}
        <div className="lg:col-span-7 surface-card rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs text-[#5A6B64]">
                {profile.area ? `${profile.area}, ` : ''}{profile.city} · {env?.standard === 'US_EPA' ? 'US EPA' : 'CPCB India'} Standard
              </div>
              <h2 className="text-xl font-bold text-[#202B27] mt-1">Current Air Quality</h2>
            </div>
            <div className="text-right text-xs text-[#5A6B64]">
              <div>Source: {env?.dataType === 'live' ? 'Live Station' : env?.dataType === 'modelled' ? 'Modelled + Station' : 'Unavailable'}</div>
              <div className="font-mono-data mt-0.5">
                {env?.updatedAt ? new Date(env.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-6 py-2">
            <div className="flex items-baseline gap-4">
              <div
                className="text-6xl font-bold font-mono-data tracking-tight"
                style={{ color: env?.colorHex || '#164E3B' }}
              >
                {loadingEnv ? '—' : env?.aqi ?? 'N/A'}
              </div>
              <div>
                <div className="text-lg font-bold text-[#202B27]">
                  {loadingEnv ? 'Loading...' : env?.category || 'Unavailable'}
                </div>
                <div className="text-xs text-[#5A6B64] mt-0.5">
                  Station: {env?.stationName || profile.city}
                </div>
              </div>
            </div>
          </div>

          {/* 5 Environmental Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-[#164E3B]/10">
            {[
              { label: 'PM2.5', value: env?.pm25 != null ? `${env.pm25}` : 'N/A', unit: 'µg/m³', icon: Wind },
              { label: 'PM10', value: env?.pm10 != null ? `${env.pm10}` : 'N/A', unit: 'µg/m³', icon: Wind },
              { label: 'Temp', value: env?.temperature != null ? `${env.temperature}°C` : 'N/A', unit: 'Surface', icon: Thermometer },
              { label: 'Humidity', value: env?.humidity != null ? `${env.humidity}%` : 'N/A', unit: 'Relative', icon: Droplets },
              { label: 'Wind', value: env?.windSpeed != null ? `${env.windSpeed}` : 'N/A', unit: 'km/h', icon: Wind },
            ].map((m) => (
              <div key={m.label} className="p-3 rounded-xl bg-[#F5F8F6]">
                <div className="text-xs text-[#5A6B64]">{m.label}</div>
                <div className="text-lg font-semibold font-mono-data text-[#202B27] mt-0.5">{m.value}</div>
                <div className="text-[11px] text-[#5A6B64]">{m.unit}</div>
              </div>
            ))}
          </div>

          <div className="text-xs text-[#5A6B64] flex items-center justify-between gap-2 flex-wrap">
            <span>Data Attribution: {env?.source || 'Open-Meteo Air Quality & Weather'}</span>
            <span>Single-station readings do not represent every street microclimate.</span>
          </div>
        </div>

        {/* Leaflet OpenStreetMap */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#202B27]">Neighborhood Map</h3>
              <p className="text-xs text-[#5A6B64]">OpenStreetMap · Click map to inspect nearby coordinates</p>
            </div>
            <span className="text-xs font-mono-data text-[#5A6B64]">
              {profile.lat.toFixed(2)}, {profile.lon.toFixed(2)}
            </span>
          </div>
          <LeafletMap
            centerLat={profile.lat}
            centerLon={profile.lon}
            zoom={11}
            heightClass="h-60 lg:h-full min-h-[220px]"
            onSelectCoords={async (lat, lon) => {
              try {
                const res = await fetch(`/api/reverse-geocode?lat=${lat}&lon=${lon}`);
                const data = await res.json();
                await onSelectLocation({
                  city: data.result?.city || profile.city,
                  area: data.result?.area || '',
                  pinCode: data.result?.pinCode || '',
                  countryCode: data.result?.countryCode || profile.countryCode,
                  lat,
                  lon,
                });
                showToast(`Inspecting ${data.result?.city || 'selected coordinates'}`, 'info');
              } catch {
                showToast('Unable to inspect selected coordinates.', 'error');
              }
            }}
          />
        </div>
      </div>

      {/* B. Pollution Intelligence + Family Mode */}
      <section className="surface-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#164E3B]">
              Air Quality Analyst · Family Wellness Advisor
            </div>
            <h2 className="text-xl font-bold text-[#202B27] mt-0.5">Pollution Intelligence &amp; Family Mode</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F8F6] border border-[#164E3B]/10">
              {[
                { id: 'all' as const, label: 'Household' },
                { id: 'children' as const, label: 'Children' },
                { id: 'elderly' as const, label: 'Elderly' },
                { id: 'adults' as const, label: 'Adults' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFamilyTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    familyTab === tab.id ? 'bg-[#164E3B] text-white' : 'text-[#5A6B64] hover:text-[#202B27]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onRefreshInsight}
              disabled={loadingInsight}
              className="px-3.5 py-2 rounded-xl border border-[#164E3B]/20 text-xs font-semibold text-[#164E3B] hover:bg-[#B9E4CD]/25 whitespace-nowrap cursor-pointer"
            >
              {loadingInsight ? 'Analyzing...' : 'Regenerate AI Insight'}
            </button>
          </div>
        </div>

        {loadingInsight && !insight ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-[#164E3B]/10 rounded w-3/4" />
            <div className="h-4 bg-[#164E3B]/10 rounded w-1/2" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div className="p-4 rounded-xl bg-[#F5F8F6]">
                <div className="text-sm font-semibold text-[#164E3B] mb-1">
                  {insight?.air_quality_summary || `Current conditions in ${profile.city}: ${env?.category || 'Checking'}`}
                </div>
                <p className="text-sm text-[#202B27] leading-relaxed">
                  {insight?.pollution_explanation ||
                    'Fine particulate concentrations vary by traffic, cooking emissions, and surface wind speed. Follow practical exposure precautions below.'}
                </p>
                {familyTab !== 'all' && insight?.vulnerable_member_notes && (
                  <div className="mt-3 pt-3 border-t border-[#164E3B]/10 text-sm text-[#202B27]">
                    <span className="font-semibold text-[#164E3B] capitalize">{familyTab} Focus: </span>
                    {insight.vulnerable_member_notes[familyTab]}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-[#202B27]">Prioritized Family Actions</h3>
                {(insight?.family_recommendations || []).map((rec, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-[#164E3B]/10 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#202B27]">{rec.action}</div>
                      <div className="text-xs text-[#5A6B64] mt-0.5">{rec.reason}</div>
                    </div>
                    <div className="text-xs text-right shrink-0 text-[#5A6B64]">
                      <div className="font-semibold text-[#164E3B]">{rec.priority}</div>
                      <div>{rec.cost}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="p-4 rounded-xl bg-[#F5F8F6] space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#202B27]">
                  <Users className="w-4 h-4 text-[#164E3B]" />
                  Indoor &amp; Sustainable Quick Steps
                </div>
                <ul className="space-y-2 text-sm text-[#202B27]">
                  {(insight?.indoor_actions || []).slice(0, 3).map((act, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#164E3B] shrink-0 mt-0.5" />
                      <span>{act}</span>
                    </li>
                  ))}
                  {(insight?.sustainable_actions || []).slice(0, 2).map((act, i) => (
                    <li key={`s-${i}`} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#72B7D9] shrink-0 mt-0.5" />
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-xl border border-[#164E3B]/15 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#5A6B64]">
                    Confidence: {insight?.data_confidence || 'Based on available environmental readings'}
                  </div>
                  <div className="text-sm font-medium text-[#202B27] mt-1">
                    Need tailored advice for your household?
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('breathebot')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#164E3B] text-white text-xs font-semibold hover:bg-[#123F30] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  Ask BreatheBot
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* C. Pollution Trend Charts & D. Smart Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Charts */}
        <section className="lg:col-span-8 surface-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#202B27]">Observed Pollution Trends</h2>
              <p className="text-xs text-[#5A6B64]">
                Real measurements &amp; assimilated hourly records · No fabricated readings
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F8F6]">
                {[
                  { id: '24h' as const, label: 'Last 24h' },
                  { id: 'weekly' as const, label: '7-Day Pattern' },
                  { id: 'timeofday' as const, label: 'Time of Day' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setChartTab(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                      chartTab === t.id ? 'bg-white text-[#164E3B] shadow-sm font-semibold' : 'text-[#5A6B64]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {chartTab === '24h' && (
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F8F6]">
                  {[
                    { id: 'aqi' as const, label: 'AQI' },
                    { id: 'pm25' as const, label: 'PM2.5' },
                    { id: 'pm10' as const, label: 'PM10' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMetricView(m.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                        metricView === m.id ? 'bg-[#164E3B] text-white' : 'text-[#5A6B64]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="h-72 w-full">
            {!env || env.unavailable || env.hourly24h.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center bg-[#F5F8F6] rounded-xl p-6">
                <Info className="w-6 h-6 text-[#5A6B64] mb-2" />
                <p className="text-sm text-[#5A6B64]">
                  Historical trend charts will populate once live environmental data is available for your location.
                </p>
              </div>
            ) : chartTab === '24h' ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={env.hourly24h}>
                  <defs>
                    <linearGradient id="bwArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#164E3B" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#164E3B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(22,78,59,0.08)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5A6B64' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#5A6B64' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid rgba(22,78,59,0.15)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey={metricView}
                    stroke="#164E3B"
                    strokeWidth={2}
                    fill="url(#bwArea)"
                    name={metricView === 'aqi' ? 'AQI' : metricView === 'pm25' ? 'PM2.5 (µg/m³)' : 'PM10 (µg/m³)'}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : chartTab === 'weekly' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={env.weeklyPattern}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(22,78,59,0.08)" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#5A6B64' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#5A6B64' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid rgba(22,78,59,0.15)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="avgAqi" fill="#164E3B" radius={[6, 6, 0, 0]} name="Daily Avg AQI" />
                  <Bar dataKey="avgPm25" fill="#72B7D9" radius={[6, 6, 0, 0]} name="Daily Avg PM2.5 (µg/m³)" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={env.timeOfDayComparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(22,78,59,0.08)" />
                  <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#202B27' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#5A6B64' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid rgba(22,78,59,0.15)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="avgAqi" fill="#164E3B" radius={[6, 6, 0, 0]} name="Period Avg AQI" />
                  <Bar dataKey="avgPm25" fill="#F4B942" radius={[6, 6, 0, 0]} name="Period Avg PM2.5 (µg/m³)" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Smart Alerts Panel */}
        <section className="lg:col-span-4 surface-card rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#164E3B]" />
                <h2 className="text-lg font-bold text-[#202B27]">Smart Alerts</h2>
              </div>
              <span className="text-xs font-mono-data text-[#5A6B64]">Threshold: {thresholdInput}</span>
            </div>

            <div className="space-y-2.5">
              {(env?.smartAlerts || []).map((al) => (
                <div
                  key={al.id}
                  className={`p-3.5 rounded-xl border ${
                    al.severity === 'danger'
                      ? 'bg-[#E76F51]/10 border-[#E76F51]/30'
                      : al.severity === 'warning'
                      ? 'bg-[#F4B942]/15 border-[#F4B942]/40'
                      : 'bg-[#B9E4CD]/25 border-[#164E3B]/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#202B27]">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {al.severityLabel}
                    </span>
                    <span className="text-[11px] text-[#5A6B64]">{al.basis}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#202B27]">{al.title}</div>
                  <p className="text-xs text-[#5A6B64] mt-1 leading-relaxed">{al.message}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#164E3B]/10 space-y-2">
            <label className="block text-xs font-medium text-[#5A6B64]">
              Configure AQI Alert Threshold (<span className="font-mono-data">{thresholdInput}</span>)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={50}
                max={350}
                step={25}
                value={thresholdInput}
                onChange={(e) => setThresholdInput(Number(e.target.value))}
                className="flex-1 accent-[#164E3B]"
              />
              <button
                type="button"
                onClick={async () => {
                  await onUpdateAlertThreshold(thresholdInput);
                  showToast(`Alert threshold saved at AQI ${thresholdInput}`, 'success');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#164E3B] text-white text-xs font-medium hover:bg-[#123F30] cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
