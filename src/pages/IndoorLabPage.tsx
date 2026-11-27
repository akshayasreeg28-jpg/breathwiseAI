import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Fan,
  Home,
  Info,
  ShieldCheck,
  Sparkles,
  Wind,
} from 'lucide-react';
import { useToast } from '../components/Toast';
import type { EnvironmentData, UserProfile } from '../types';

interface IndoorLabPageProps {
  profile: UserProfile;
  env: EnvironmentData | null;
  completedIds: string[];
  roomSizeSqFt: number;
  filterLastChanged: string;
  onSaveIndoorState: (ids: string[], roomSize: number, filterDate: string) => Promise<void>;
}

const INDOOR_CHECKLIST = [
  {
    id: 'exhaust-cooking',
    category: 'Indoor Pollution Reduction',
    title: 'Run kitchen exhaust fan or chimney while cooking',
    impactPct: 18,
    monthlySavingsInr: 0,
    detail: 'Captures ultrafine cooking aerosols and NO2 directly at the stove.',
  },
  {
    id: 'wet-mop',
    category: 'Indoor Pollution Reduction',
    title: 'Wet-mop floors instead of dry sweeping',
    impactPct: 12,
    monthlySavingsInr: 0,
    detail: 'Prevents settled PM10 and coarse dust from resuspending into breathing height.',
  },
  {
    id: 'no-incense',
    category: 'Indoor Pollution Reduction',
    title: 'Pause indoor incense sticks, candles, and smoke sources',
    impactPct: 15,
    monthlySavingsInr: 250,
    detail: 'Smoldering incense emits concentrated PM2.5 indoors even with windows closed.',
  },
  {
    id: 'no-smoking',
    category: 'Indoor Pollution Reduction',
    title: 'Enforce a strict smoke-free indoor home policy',
    impactPct: 22,
    monthlySavingsInr: 0,
    detail: 'Tobacco smoke lingers on fabrics and elevates indoor PM2.5 dramatically.',
  },
  {
    id: 'ac-filter-clean',
    category: 'Air Purification',
    title: 'Wash AC pre-filters every 2 weeks & inspect HEPA filters',
    impactPct: 10,
    monthlySavingsInr: 350,
    detail: 'Clean filters reduce fan motor strain, lowering electricity bills while sustaining airflow.',
  },
  {
    id: 'smart-ventilation',
    category: 'Ventilation Intelligence',
    title: 'Time cross-ventilation strictly to cleaner outdoor AQI hours',
    impactPct: 14,
    monthlySavingsInr: 150,
    detail: 'Avoids trapping outdoor rush-hour smog inside bedrooms.',
  },
];

const ROOM_GUIDES = [
  {
    room: 'Bedroom',
    guidance:
      'Keep doors/windows sealed during high evening AQI. If using a HEPA purifier, run it on medium/quiet mode 30 minutes before sleep.',
  },
  {
    room: 'Kitchen',
    guidance:
      'Always switch on the exhaust hood before lighting burners and leave it running 10 minutes after cooking finishes. Prefer induction or clean LPG maintenance.',
  },
  {
    room: 'Living Room',
    guidance:
      'Use washable door mats, leave outdoor shoes at the entrance, and vacuum upholstery or wet-wipe surfaces weekly.',
  },
  {
    room: 'Children’s Study Room',
    guidance:
      'Position desks away from dusty street-facing window gaps. Avoid scented aerosols or sprays in study spaces.',
  },
  {
    room: 'Elderly Family Members’ Room',
    guidance:
      'Maintain comfortable humidity (40–60%), avoid cold drafts during winter smog, and keep a clean indoor zone with zero smoke or incense.',
  },
];

export function IndoorLabPage({
  profile,
  env,
  completedIds,
  roomSizeSqFt,
  filterLastChanged,
  onSaveIndoorState,
}: IndoorLabPageProps) {
  const { showToast } = useToast();
  const [imgFailed, setImgFailed] = useState(false);
  const [localRoomSqFt, setLocalRoomSqFt] = useState(roomSizeSqFt || 180);
  const [localFilterDate, setLocalFilterDate] = useState(filterLastChanged || '2026-09-15');
  const [activeRoom, setActiveRoom] = useState(ROOM_GUIDES[0].room);

  const aqi = env?.aqi ?? null;
  const isOutdoorFavourable = aqi != null && aqi <= 100;

  // CADR recommendation calculation (AHAM 2/3 rule: CADR in CFM >= 2/3 * Room Area in sq ft -> m3/h = CFM * 1.699)
  const recommendedCadrCfm = Math.round((localRoomSqFt * 2) / 3);
  const recommendedCadrM3h = Math.round(recommendedCadrCfm * 1.7);

  // Filter days calculation
  const daysSinceFilter = Math.max(
    0,
    Math.floor((Date.now() - new Date(localFilterDate).getTime()) / (1000 * 60 * 60 * 24))
  );
  const filterNeedsCheck = daysSinceFilter >= 150;

  const toggleAction = async (id: string) => {
    const next = completedIds.includes(id)
      ? completedIds.filter((x) => x !== id)
      : [...completedIds, id];
    await onSaveIndoorState(next, localRoomSqFt, localFilterDate);
    showToast('Indoor air checklist updated.', 'success');
  };

  const completedItems = INDOOR_CHECKLIST.filter((c) => completedIds.includes(c.id));
  const estimatedExposureReduction = Math.min(
    75,
    completedItems.reduce((s, c) => s + c.impactPct, 0)
  );
  const monthlyMoneySaved = completedItems.reduce((s, c) => s + c.monthlySavingsInr, 0);

  return (
    <div className="space-y-8 pb-8">
      {/* Hero & Ventilation Intelligence */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 surface-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="text-xs font-medium text-[#164E3B]">
              Indoor Air Specialist · {profile.homeType}
            </div>
            <h1 className="text-2xl font-bold text-[#202B27] mt-1">Indoor Air Quality Lab</h1>
            <p className="text-sm text-[#5A6B64] mt-1">
              Practical, science-backed steps to lower indoor particulate exposure and keep rooms comfortable.
            </p>
          </div>

          {/* A. Ventilation Intelligence */}
          <div
            className={`p-5 rounded-xl border ${
              env?.unavailable
                ? 'bg-[#F5F8F6] border-[#164E3B]/15'
                : isOutdoorFavourable
                ? 'bg-[#B9E4CD]/30 border-[#164E3B]/25'
                : 'bg-[#F4B942]/15 border-[#F4B942]/40'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#202B27]">
              <Wind className="w-4 h-4 text-[#164E3B]" />
              Ventilation Intelligence ·{' '}
              {env?.unavailable
                ? 'Live AQI Unavailable'
                : isOutdoorFavourable
                ? 'Open Windows Recommended'
                : 'Keep Windows Closed'}
            </div>
            <p className="text-sm text-[#202B27] mt-2 leading-relaxed">
              {env?.unavailable
                ? 'Live outdoor air readings are unavailable right now. Use kitchen exhaust during cooking and avoid unnecessary indoor smoke sources.'
                : isOutdoorFavourable
                ? `Outdoor AQI in ${profile.city} is ${aqi} (${env?.category}). Opening opposite windows for 15–20 minutes enables healthy cross-ventilation.`
                : `Outdoor AQI in ${profile.city} is ${aqi} (${env?.category}). Keep street-facing windows closed to limit particulate intrusion; rely on kitchen exhaust while cooking and HEPA filtration if available.`}
            </p>
          </div>

          {/* Summary Progress */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-[#F5F8F6]">
              <div className="text-xs text-[#5A6B64]">Actions Done</div>
              <div className="text-xl font-bold font-mono-data text-[#164E3B] mt-0.5">
                {completedItems.length}/{INDOOR_CHECKLIST.length}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F8F6]">
              <div className="text-xs text-[#5A6B64]">Est. Exposure Cut</div>
              <div className="text-xl font-bold font-mono-data text-[#202B27] mt-0.5">
                ~{estimatedExposureReduction}%
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F8F6]">
              <div className="text-xs text-[#5A6B64]">Est. Monthly Saved</div>
              <div className="text-xl font-bold font-mono-data text-[#164E3B] mt-0.5">
                ₹{monthlyMoneySaved}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-[#164E3B]/10 bg-[#EAF2ED]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/indoor_living_purifier_1795789240183.jpg"
                alt="Calm modern living room with HEPA air purifier and clean natural light"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                <Home className="w-10 h-10 text-[#164E3B] mb-2" />
                <p className="text-sm font-medium text-[#164E3B]">Healthy Indoor Sanctuary</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* B. Interactive Checklist & C. Air Purification CADR Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 surface-card rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#202B27]">Indoor Air Quality Checklist</h2>
          <p className="text-xs text-[#5A6B64]">
            Mark completed actions to track your household’s estimated indoor exposure reduction and savings.
          </p>

          <div className="space-y-3">
            {INDOOR_CHECKLIST.map((item) => {
              const done = completedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleAction(item.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                    done ? 'bg-[#B9E4CD]/25 border-[#164E3B]' : 'bg-white border-[#164E3B]/15 hover:bg-[#F5F8F6]'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      done ? 'bg-[#164E3B] border-[#164E3B] text-white' : 'border-[#5A6B64]/40'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#202B27]">{item.title}</span>
                      <span className="text-xs font-mono-data text-[#164E3B] shrink-0">
                        ~{item.impactPct}% est.
                      </span>
                    </div>
                    <p className="text-xs text-[#5A6B64] mt-1">{item.detail}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* C. Air Purification & Scientific Notes */}
        <section className="lg:col-span-5 space-y-6">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Fan className="w-4 h-4 text-[#164E3B]" />
              <h2 className="text-lg font-bold text-[#202B27]">HEPA Purifier &amp; CADR Sizing</h2>
            </div>

            <p className="text-xs text-[#5A6B64] leading-relaxed">
              True HEPA filters mechanically trap fine PM2.5 particles. Match the purifier’s Clean Air Delivery Rate
              (CADR) to your room size for 4–5 air changes per hour.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#5A6B64] mb-1">
                  Room Area: <strong className="font-mono-data text-[#202B27]">{localRoomSqFt} sq ft</strong>
                </label>
                <input
                  type="range"
                  min={80}
                  max={600}
                  step={10}
                  value={localRoomSqFt}
                  onChange={(e) => setLocalRoomSqFt(Number(e.target.value))}
                  className="w-full accent-[#164E3B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F5F8F6]">
                <div>
                  <div className="text-xs text-[#5A6B64]">Min. CADR (CFM)</div>
                  <div className="text-lg font-bold font-mono-data text-[#164E3B]">{recommendedCadrCfm} CFM</div>
                </div>
                <div>
                  <div className="text-xs text-[#5A6B64]">Min. CADR (m³/h)</div>
                  <div className="text-lg font-bold font-mono-data text-[#164E3B]">{recommendedCadrM3h} m³/h</div>
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <label className="block text-xs font-medium text-[#5A6B64]">Last HEPA Filter Replacement</label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={localFilterDate}
                    onChange={(e) => setLocalFilterDate(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#164E3B]/20 text-xs font-mono-data"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await onSaveIndoorState(completedIds, localRoomSqFt, localFilterDate);
                      showToast('Purifier sizing & filter date saved.', 'success');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#164E3B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
                <div className={`text-xs ${filterNeedsCheck ? 'text-[#9C3219] font-semibold' : 'text-[#5A6B64]'}`}>
                  {Number.isFinite(daysSinceFilter)
                    ? `${daysSinceFilter} days elapsed · ${
                        filterNeedsCheck
                          ? 'Inspect or replace HEPA filter soon (typically every 6–9 months in high-PM cities).'
                          : 'Filter schedule on track.'
                      }`
                    : 'Set date to track maintenance reminders.'}
                </div>
              </div>
            </div>
          </div>

          {/* Mandatory Scientific & Safety Clarifications */}
          <div className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-[#202B27]">
              <Info className="w-4 h-4 text-[#164E3B] shrink-0 mt-0.5" />
              <div>
                <strong>About Indoor Plants:</strong> Ordinary houseplants add comfort and humidity, but scientific
                studies confirm they cannot meaningfully remove dangerous levels of indoor PM2.5 particulate pollution.
                Rely on source reduction, ventilation timing, and True HEPA filtration instead.
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-[#202B27]">
              <AlertTriangle className="w-4 h-4 text-[#E76F51] shrink-0 mt-0.5" />
              <div>
                <strong>Avoid Ozone Generators:</strong> Never use ozone-emitting air cleaners indoors; ozone irritates
                lungs and worsens respiratory symptoms.
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* D. Room-by-Room Recommendations */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#164E3B]" />
            <h2 className="text-lg font-bold text-[#202B27]">Room-by-Room Recommendations</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ROOM_GUIDES.map((r) => (
              <button
                key={r.room}
                type="button"
                onClick={() => setActiveRoom(r.room)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeRoom === r.room ? 'bg-[#164E3B] text-white' : 'bg-[#F5F8F6] text-[#5A6B64] hover:text-[#202B27]'
                }`}
              >
                {r.room}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ROOM_GUIDES.map((r) => (
            <div
              key={r.room}
              className={`p-4 rounded-xl border transition-colors ${
                activeRoom === r.room
                  ? 'bg-[#B9E4CD]/25 border-[#164E3B]'
                  : 'bg-[#F5F8F6]/60 border-[#164E3B]/10'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[#202B27]">
                <Sparkles className="w-3.5 h-3.5 text-[#164E3B]" />
                {r.room}
              </div>
              <p className="text-xs text-[#5A6B64] mt-1.5 leading-relaxed">{r.guidance}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
