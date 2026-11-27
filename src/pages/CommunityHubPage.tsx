import { useState } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  Flag,
  Info,
  MapPin,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LeafletMap } from '../components/LeafletMap';
import { useToast } from '../components/Toast';
import type { CommunityChallenge, CommunityProfile, CommunityReport, UserProfile } from '../types';

interface CommunityHubPageProps {
  profile: UserProfile;
  currentUid: string | null;
  isSignedIn: boolean;
  joinedChallengeIds: string[];
  onToggleChallenge: (challengeId: string) => Promise<void>;
  reports: CommunityReport[];
  onSubmitReport: (report: CommunityReport) => Promise<void>;
  onDeleteReport: (reportId: string) => Promise<void>;
  leaderboard: CommunityProfile[];
  userCo2Kg: number;
  userActionsCount: number;
}

const COMMUNITY_CHALLENGES: CommunityChallenge[] = [
  {
    id: 'public-transport-7d',
    title: '7-Day Public Transport Challenge',
    durationLabel: '7 Days',
    description: 'Replace daily solo car or two-wheeler errands with metro, bus, or shared shuttle trips.',
    targetActions: 7,
    participantsDemo: 184,
    estimatedCo2PerActionKg: 1.4,
  },
  {
    id: 'no-idling-campaign',
    title: 'No Idling Campaign',
    durationLabel: 'Ongoing',
    description: 'Switch off vehicle engines at traffic signals over 20 seconds and school pick-up zones.',
    targetActions: 10,
    participantsDemo: 246,
    estimatedCo2PerActionKg: 0.35,
  },
  {
    id: 'cleaner-cooking',
    title: 'Cleaner Cooking Awareness',
    durationLabel: '14 Days',
    description: 'Use kitchen exhaust ventilation consistently and share cleaner cooking ventilation tips.',
    targetActions: 14,
    participantsDemo: 129,
    estimatedCo2PerActionKg: 0.2,
  },
  {
    id: 'energy-saving-week',
    title: 'Energy-Saving Week',
    durationLabel: '7 Days',
    description: 'Set cooling to 24–26°C, clean AC filters, and unplug idle standby appliances.',
    targetActions: 7,
    participantsDemo: 312,
    estimatedCo2PerActionKg: 1.8,
  },
  {
    id: 'walk-cycle-challenge',
    title: 'Walk and Cycle Challenge',
    durationLabel: '10 Days',
    description: 'Walk or cycle short neighborhood errands under 2 km during Satisfactory/Good AQI hours.',
    targetActions: 10,
    participantsDemo: 165,
    estimatedCo2PerActionKg: 0.5,
  },
];

const REPORT_CATEGORIES: Array<{ id: CommunityReport['category']; label: string }> = [
  { id: 'garbage_burning', label: 'Garbage Burning' },
  { id: 'vehicle_idling', label: 'Excessive Vehicle Idling' },
  { id: 'visible_smoke', label: 'Visible Smoke Emissions' },
  { id: 'construction_dust', label: 'Construction Dust' },
  { id: 'industrial_smoke', label: 'Industrial Smoke' },
  { id: 'road_dust', label: 'Road Dust' },
];

const DEMO_PARTICIPATION_TREND = [
  { week: 'Wk 1', journeys: 310 },
  { week: 'Wk 2', journeys: 425 },
  { week: 'Wk 3', journeys: 518 },
  { week: 'Wk 4', journeys: 642 },
];

export function CommunityHubPage({
  profile,
  currentUid,
  isSignedIn,
  joinedChallengeIds,
  onToggleChallenge,
  reports,
  onSubmitReport,
  onDeleteReport,
  leaderboard,
  userCo2Kg,
  userActionsCount,
}: CommunityHubPageProps) {
  const { showToast } = useToast();
  const [imgFailed, setImgFailed] = useState(false);

  const [category, setCategory] = useState<CommunityReport['category']>('garbage_burning');
  const [description, setDescription] = useState('');
  const [area, setArea] = useState(profile.area || '');
  const [reportLat, setReportLat] = useState(profile.lat);
  const [reportLon, setReportLon] = useState(profile.lon);
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('Please select an image smaller than 4 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      // Compress via canvas to keep Firestore doc safely under size limits
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 640;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const useCurrentLocationForReport = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation unavailable.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setReportLat(Number(pos.coords.latitude.toFixed(5)));
        setReportLon(Number(pos.coords.longitude.toFixed(5)));
        showToast('Report pin updated to device location.', 'success');
      },
      () => showToast('Location permission declined; click the map or enter area manually.', 'info')
    );
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 5) {
      showToast('Please add at least a brief factual description (5+ characters).', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const report: CommunityReport = {
        id: `rep-${Date.now()}`,
        userId: currentUid || 'local-preview',
        authorName: profile.displayName || 'Community Contributor',
        category,
        description: description.trim(),
        city: profile.city,
        area: area.trim() || profile.area || profile.city,
        latitude: reportLat,
        longitude: reportLon,
        photoDataUrl,
        reportedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      await onSubmitReport(report);
      setDescription('');
      setPhotoDataUrl('');
      showToast('Civic observation logged responsibly.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit report', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Combine demo baseline with real user actions, clearly labeled
  const demoHouseholds = 412;
  const totalHouseholds = demoHouseholds + (isSignedIn ? 1 : 0);
  const totalJourneys = 1895 + userActionsCount;
  const totalCollectiveCo2 = 2480 + userCo2Kg;

  return (
    <div className="space-y-8 pb-8">
      {/* B. Community Impact Dashboard + Hero Image */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 surface-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-[#164E3B]">
                Community Impact Analyst · Collective Stewardship
              </div>
              <h1 className="text-2xl font-bold text-[#202B27] mt-1">Community Action Hub</h1>
              <p className="text-sm text-[#5A6B64] mt-1">
                Join neighborhood challenges, log civic observations responsibly, and track collective participation.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#5A6B64]">
              Baseline metrics include DEMO DATA + live logged user actions
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Participating Households', val: totalHouseholds.toLocaleString(), sub: 'DEMO + Live' },
              { label: 'Sustainable Journeys', val: totalJourneys.toLocaleString(), sub: 'Est. cumulative' },
              { label: 'Est. Collective CO₂ Avoided', val: `${Math.round(totalCollectiveCo2).toLocaleString()} kg`, sub: 'Factor estimate' },
              { label: 'Your Joined Challenges', val: `${joinedChallengeIds.length}`, sub: 'Active commitments' },
            ].map((stat) => (
              <div key={stat.label} className="p-3.5 rounded-xl bg-[#F5F8F6]">
                <div className="text-xs text-[#5A6B64]">{stat.label}</div>
                <div className="text-xl font-bold font-mono-data text-[#164E3B] mt-1">{stat.val}</div>
                <div className="text-[11px] text-[#5A6B64] mt-0.5">{stat.sub}</div>
              </div>
            ))}
          </div>

          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={DEMO_PARTICIPATION_TREND}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(22,78,59,0.08)" />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#5A6B64' }} />
                <YAxis tick={{ fontSize: 11, fill: '#5A6B64' }} />
                <Tooltip />
                <Bar dataKey="journeys" fill="#164E3B" radius={[6, 6, 0, 0]} name="Low-Emission Journeys (DEMO)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl overflow-hidden border border-[#164E3B]/10 bg-[#EAF2ED]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/community_urban_garden_1795789240750.jpg"
              alt="Neighborhood residents planting trees and cycling along a community greenway"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full min-h-[220px] object-cover"
            />
          ) : (
            <div className="w-full h-full min-h-[220px] flex flex-col items-center justify-center p-6 text-center">
              <Users className="w-10 h-10 text-[#164E3B] mb-2" />
              <p className="text-sm font-medium text-[#164E3B]">Community Clean Air Action</p>
            </div>
          )}
        </div>
      </section>

      {/* A. Community Challenges */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#202B27]">Community Challenges</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {COMMUNITY_CHALLENGES.map((ch) => {
            const joined = joinedChallengeIds.includes(ch.id);
            return (
              <div
                key={ch.id}
                className={`p-5 rounded-xl border flex flex-col justify-between gap-4 ${
                  joined ? 'bg-[#B9E4CD]/25 border-[#164E3B]' : 'bg-[#F5F8F6]/70 border-[#164E3B]/10'
                }`}
              >
                <div>
                  <div className="text-xs text-[#5A6B64]">
                    {ch.durationLabel} · {ch.participantsDemo + (joined ? 1 : 0)} households (DEMO)
                  </div>
                  <h3 className="text-base font-bold text-[#202B27] mt-1">{ch.title}</h3>
                  <p className="text-xs text-[#5A6B64] mt-1.5 leading-relaxed">{ch.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleChallenge(ch.id)}
                  className={`w-full py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    joined
                      ? 'bg-[#164E3B] text-white'
                      : 'bg-white border border-[#164E3B]/25 text-[#164E3B] hover:bg-[#B9E4CD]/35'
                  }`}
                >
                  {joined ? 'Joined · Click to Leave' : 'Join Challenge'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* C. Community Reporting + D. Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Civic Reporting Form + Map */}
        <section className="lg:col-span-7 surface-card rounded-2xl p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-[#164E3B]" />
              <h2 className="text-lg font-bold text-[#202B27]">Community Air Observations</h2>
            </div>
            <p className="text-xs text-[#5A6B64] mt-1">
              Log local dust or smoke observations to help map neighborhood hotspots.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F4B942]/15 border border-[#F4B942]/40 flex items-start gap-2.5 text-xs text-[#202B27]">
            <ShieldAlert className="w-4 h-4 text-[#9C6500] shrink-0 mt-0.5" />
            <div>
              <strong>Responsible Reporting Guidance:</strong> Describe observable conditions neutrally (e.g., smoke
              type, road dust). Never include personal names, vehicle license plates, or unverified accusations against
              individuals or businesses.
            </div>
          </div>

          <form onSubmit={handleSubmitReport} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5A6B64] mb-1">Observation Type</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CommunityReport['category'])}
                  className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm bg-white"
                >
                  {REPORT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5A6B64] mb-1">Area / Street</label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g., Near Ring Road Junction"
                  className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5A6B64] mb-1">Factual Description *</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe visible smoke, construction dust, or burning..."
                className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={useCurrentLocationForReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#164E3B]/20 text-xs font-medium text-[#164E3B] hover:bg-[#F5F8F6] cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                Use My GPS Pin
              </button>

              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#164E3B]/20 text-xs font-medium text-[#202B27] hover:bg-[#F5F8F6] cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                {photoDataUrl ? 'Photo Attached' : 'Attach Photo (Optional)'}
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="ml-auto px-5 py-2 rounded-xl bg-[#164E3B] text-white text-xs font-semibold hover:bg-[#123F30] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Observation'}
              </button>
            </div>
          </form>

          {/* Map & Recent Reports */}
          <LeafletMap
            centerLat={reportLat}
            centerLon={reportLon}
            zoom={12}
            heightClass="h-52"
            onSelectCoords={(lat, lon) => {
              setReportLat(lat);
              setReportLon(lon);
            }}
            markers={reports
              .filter((r) => typeof r.latitude === 'number' && typeof r.longitude === 'number')
              .map((r) => ({
                id: r.id,
                lat: r.latitude!,
                lon: r.longitude!,
                label: REPORT_CATEGORIES.find((c) => c.id === r.category)?.label || r.category,
                detail: `${r.area || r.city} · ${r.description}`,
                color: '#E76F51',
              }))}
          />

          <div className="space-y-2.5 pt-2">
            <h3 className="text-sm font-semibold text-[#202B27]">Recent Observations</h3>
            {reports.length === 0 ? (
              <p className="text-xs text-[#5A6B64]">No neighborhood observations recorded yet.</p>
            ) : (
              reports.slice(0, 5).map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl bg-[#F5F8F6] flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-semibold text-[#202B27]">
                      {REPORT_CATEGORIES.find((c) => c.id === r.category)?.label || r.category} ·{' '}
                      <span className="text-[#5A6B64] font-normal">
                        {r.area || r.city} · {r.reportedAt}
                        {r.isDemo ? ' · DEMO DATA' : ''}
                      </span>
                    </div>
                    <p className="text-[#202B27]">{r.description}</p>
                    {r.photoDataUrl && (
                      <img
                        src={r.photoDataUrl}
                        alt="Community observation attachment"
                        className="mt-2 h-20 w-32 object-cover rounded-lg border border-[#164E3B]/10"
                      />
                    )}
                  </div>
                  {currentUid && r.userId === currentUid && !r.isDemo && (
                    <button
                      type="button"
                      onClick={() => onDeleteReport(r.id)}
                      className="p-1.5 text-[#5A6B64] hover:text-[#E76F51] cursor-pointer"
                      title="Delete your observation"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* D. Community Leaderboard (Non-wealth participation recognition) */}
        <section className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#164E3B]" />
            <h2 className="text-lg font-bold text-[#202B27]">Community Recognition</h2>
          </div>
          <p className="text-xs text-[#5A6B64]">
            Ranked by consistent low-emission actions and community participation — never by spending or equipment
            ownership.
          </p>

          <div className="divide-y divide-[#164E3B]/10">
            {leaderboard.map((entry, idx) => (
              <div key={entry.userId} className="py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#B9E4CD]/40 text-[#164E3B] font-mono-data text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#202B27] truncate">
                      {entry.displayName}
                      {entry.isDemo && (
                        <span className="text-[11px] font-normal text-[#5A6B64]"> · DEMO</span>
                      )}
                    </div>
                    <div className="text-xs text-[#164E3B] font-medium">
                      {entry.badge} · {entry.city}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold font-mono-data text-[#202B27]">
                    {entry.sustainableActions} actions
                  </div>
                  <div className="text-xs font-mono-data text-[#5A6B64]">
                    ~{entry.co2AvoidedKg.toFixed(1)} kg CO₂
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-xl bg-[#F5F8F6] flex items-start gap-2 text-xs text-[#5A6B64]">
            <Info className="w-4 h-4 text-[#164E3B] shrink-0 mt-0.5" />
            <span>
              Earn recognition tiers: <strong>Clean Air Contributor</strong> (1+ actions),{' '}
              <strong>Sustainable Household</strong> (5+ actions), and <strong>Community Champion</strong> (12+
              actions).
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
