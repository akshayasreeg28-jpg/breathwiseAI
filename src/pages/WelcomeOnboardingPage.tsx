import { useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  HeartHandshake,
  Home,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Trees,
  Users,
} from 'lucide-react';
import type { NavPage, UserProfile } from '../types';
import { useToast } from '../components/Toast';

interface WelcomeOnboardingPageProps {
  profile: UserProfile;
  onSaveProfile: (updated: UserProfile) => Promise<void>;
  onNavigate: (page: NavPage) => void;
  startInOnboarding?: boolean;
}

const LIFESTYLES: UserProfile['lifestyle'][] = [
  'Student',
  'Working professional',
  'Homemaker',
  'Outdoor worker',
  'Senior citizen',
  'Other',
];

const TRANSPORTS: UserProfile['primaryTransport'][] = [
  'Two-wheeler',
  'Car',
  'Public transport',
  'Walking',
  'Cycling',
  'Electric vehicle',
];

const HOME_TYPES: UserProfile['homeType'][] = ['Apartment', 'Independent house', 'Shared accommodation'];

const PREFERENCE_OPTIONS = [
  'Health protection',
  'Cost savings',
  'Sustainable lifestyle',
  'Reduced vehicle emissions',
  'Better indoor air quality',
];

export function WelcomeOnboardingPage({
  profile,
  onSaveProfile,
  onNavigate,
  startInOnboarding = false,
}: WelcomeOnboardingPageProps) {
  const { showToast } = useToast();
  const [showWizard, setShowWizard] = useState(startInOnboarding);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{ displayName: string; city: string; area: string; pinCode: string; countryCode: string; lat: number; lon: number }>
  >([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleGeocodeSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(searchQuery.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed');
      setSearchResults(data.results || []);
      if (!data.results?.length) {
        showToast('No matching neighborhoods found. You can enter your city manually below.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to search location', 'error');
    } finally {
      setSearching(false);
    }
  };

  const handleUseDeviceLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.', 'error');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(`/api/reverse-geocode?lat=${latitude}&lon=${longitude}`);
          const data = await res.json();
          if (res.ok && data.result) {
            setDraft((prev) => ({
              ...prev,
              city: data.result.city,
              area: data.result.area || prev.area,
              pinCode: data.result.pinCode || prev.pinCode,
              countryCode: data.result.countryCode || prev.countryCode,
              lat: latitude,
              lon: longitude,
            }));
            showToast(`Location detected: ${data.result.city}`, 'success');
          } else {
            setDraft((prev) => ({ ...prev, lat: latitude, lon: longitude }));
            showToast('Coordinates updated from device location.', 'success');
          }
        } catch {
          showToast('Coordinates captured. Please confirm your city name.', 'info');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        showToast('Location permission was declined. Please enter your city manually.', 'info');
      },
      { timeout: 8000 }
    );
  };

  const togglePreference = (pref: string) => {
    setDraft((prev) => {
      const exists = prev.preferences.includes(pref);
      return {
        ...prev,
        preferences: exists ? prev.preferences.filter((p) => p !== pref) : [...prev.preferences, pref],
      };
    });
  };

  const finishOnboarding = async () => {
    if (!draft.city.trim()) {
      showToast('Please provide at least your city name.', 'error');
      setStep(1);
      return;
    }
    setSaving(true);
    try {
      await onSaveProfile({ ...draft, onboardingCompleted: true });
      showToast('Household profile saved. Personalizing your air quality dashboard.', 'success');
      onNavigate('command');
    } catch {
      showToast('Could not save profile right now.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (showWizard) {
    return (
      <div className="max-w-3xl mx-auto py-4 md:py-8">
        <div className="surface-card rounded-2xl p-6 md:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#164E3B]/10">
            <div>
              <p className="text-xs font-medium text-[#164E3B] tracking-wide">
                Step {step} of 6 · Household Setup
              </p>
              <h1 className="text-2xl font-bold text-[#202B27] mt-1">
                {step === 1 && 'Where does your household breathe?'}
                {step === 2 && 'Tell us about your household members'}
                {step === 3 && 'What best describes your daily lifestyle?'}
                {step === 4 && 'How do you usually commute?'}
                {step === 5 && 'Describe your home environment'}
                {step === 6 && 'Choose your environmental priorities'}
              </h1>
            </div>
            <button
              onClick={() => setShowWizard(false)}
              className="text-sm text-[#5A6B64] hover:text-[#202B27] underline underline-offset-4 cursor-pointer"
            >
              Back to Overview
            </button>
          </div>

          {/* Step progress bar */}
          <div className="grid grid-cols-6 gap-2 my-6" aria-label="Onboarding progress">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className={`h-1.5 rounded-full transition-colors ${
                  n <= step ? 'bg-[#164E3B]' : 'bg-[#164E3B]/15'
                }`}
              />
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-[#202B27] mb-2">
                  Search city, neighbourhood, or PIN code
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#5A6B64] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleGeocodeSearch()}
                      placeholder="e.g., Indiranagar Bengaluru, Connaught Place Delhi..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#164E3B]/20 bg-[#F5F8F6] text-sm focus:outline-none focus:ring-2 focus:ring-[#164E3B]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleGeocodeSearch}
                    disabled={searching}
                    className="px-4 py-2.5 rounded-xl bg-[#164E3B] text-white text-sm font-medium hover:bg-[#123F30] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {searching ? 'Searching...' : 'Find Area'}
                  </button>
                  <button
                    type="button"
                    onClick={handleUseDeviceLocation}
                    disabled={locating}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#164E3B]/25 text-[#164E3B] text-sm font-medium hover:bg-[#B9E4CD]/30 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                    {locating ? 'Locating...' : 'Use Device Location'}
                  </button>
                </div>
                <p className="text-xs text-[#5A6B64] mt-2">
                  Device location is only accessed with your explicit browser permission to match local monitoring stations.
                </p>
              </div>

              {searchResults.length > 0 && (
                <div className="border border-[#164E3B]/15 rounded-xl divide-y divide-[#164E3B]/10 bg-[#F5F8F6]/70">
                  {searchResults.map((res, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setDraft((prev) => ({
                          ...prev,
                          city: res.city,
                          area: res.area,
                          pinCode: res.pinCode,
                          countryCode: res.countryCode,
                          lat: res.lat,
                          lon: res.lon,
                        }));
                        setSearchResults([]);
                        showToast(`Selected ${res.city}`, 'success');
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-[#B9E4CD]/30 transition-colors text-sm cursor-pointer"
                    >
                      <div className="font-medium text-[#202B27]">{res.city}{res.area ? ` · ${res.area}` : ''}</div>
                      <div className="text-xs text-[#5A6B64] truncate">{res.displayName}</div>
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-[#5A6B64] mb-1">City *</label>
                  <input
                    type="text"
                    value={draft.city}
                    onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#164E3B]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#164E3B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A6B64] mb-1">Area / Neighbourhood (Optional)</label>
                  <input
                    type="text"
                    value={draft.area}
                    onChange={(e) => setDraft({ ...draft, area: e.target.value })}
                    placeholder="e.g., Sector 18"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#164E3B]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#164E3B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5A6B64] mb-1">PIN Code (Optional)</label>
                  <input
                    type="text"
                    value={draft.pinCode}
                    onChange={(e) => setDraft({ ...draft, pinCode: e.target.value })}
                    placeholder="e.g., 110001"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#164E3B]/20 text-sm font-mono-data focus:outline-none focus:ring-2 focus:ring-[#164E3B]"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#202B27] mb-2">
                  Number of family members in household: <span className="font-mono-data text-[#164E3B]">{draft.familyCount}</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={12}
                  value={draft.familyCount}
                  onChange={(e) => setDraft({ ...draft, familyCount: Number(e.target.value) })}
                  className="w-full accent-[#164E3B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: 'hasChildren' as const, label: 'Children in household', desc: 'Developing lungs need stricter outdoor AQI limits' },
                  { key: 'hasElderly' as const, label: 'Elderly family members', desc: 'Tailors gentle indoor & respiratory precautions' },
                  { key: 'hasOutdoorWorkers' as const, label: 'Members working outdoors', desc: 'Includes commute & N95 respirator guidance' },
                  { key: 'hasPets' as const, label: 'Household pets', desc: 'Considers ventilation & pet-safe indoor cleaning' },
                ].map((item) => {
                  const checked = draft[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setDraft({ ...draft, [item.key]: !checked })}
                      className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[#B9E4CD]/35 border-[#164E3B]'
                          : 'bg-white border-[#164E3B]/15 hover:bg-[#F5F8F6]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#202B27]">{item.label}</span>
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                            checked ? 'bg-[#164E3B] border-[#164E3B] text-white' : 'border-[#5A6B64]/40'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </div>
                      <p className="text-xs text-[#5A6B64] mt-1">{item.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LIFESTYLES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setDraft({ ...draft, lifestyle: item })}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    draft.lifestyle === item
                      ? 'bg-[#B9E4CD]/35 border-[#164E3B] text-[#164E3B] font-semibold'
                      : 'bg-white border-[#164E3B]/15 hover:bg-[#F5F8F6] text-[#202B27]'
                  }`}
                >
                  <div className="text-sm">{item}</div>
                </button>
              ))}
            </div>
          )}

          {step === 4 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TRANSPORTS.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDraft({ ...draft, primaryTransport: mode })}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    draft.primaryTransport === mode
                      ? 'bg-[#B9E4CD]/35 border-[#164E3B] text-[#164E3B] font-semibold'
                      : 'bg-white border-[#164E3B]/15 hover:bg-[#F5F8F6] text-[#202B27]'
                  }`}
                >
                  <div className="text-sm">{mode}</div>
                </button>
              ))}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#202B27] mb-2">Home type</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {HOME_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setDraft({ ...draft, homeType: type })}
                      className={`p-3.5 rounded-xl border text-sm text-left transition-colors cursor-pointer ${
                        draft.homeType === type
                          ? 'bg-[#B9E4CD]/35 border-[#164E3B] font-semibold text-[#164E3B]'
                          : 'bg-white border-[#164E3B]/15 hover:bg-[#F5F8F6]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { key: 'hasVentilation' as const, label: 'Cross-ventilation windows' },
                  { key: 'hasAirPurifier' as const, label: 'HEPA air purifier available' },
                  { key: 'hasIndoorPlants' as const, label: 'Indoor plants present' },
                ].map((opt) => {
                  const active = draft[opt.key];
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setDraft({ ...draft, [opt.key]: !active })}
                      className={`p-4 rounded-xl border text-left text-sm transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#B9E4CD]/35 border-[#164E3B] font-medium text-[#164E3B]'
                          : 'bg-white border-[#164E3B]/15 hover:bg-[#F5F8F6]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-3">
              <p className="text-sm text-[#5A6B64]">Select what matters most to your household (optional):</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PREFERENCE_OPTIONS.map((pref) => {
                  const selected = draft.preferences.includes(pref);
                  return (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => togglePreference(pref)}
                      className={`p-4 rounded-xl border text-left text-sm flex items-center justify-between transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#B9E4CD]/35 border-[#164E3B] font-semibold text-[#164E3B]'
                          : 'bg-white border-[#164E3B]/15 hover:bg-[#F5F8F6]'
                      }`}
                    >
                      <span>{pref}</span>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-8 mt-8 border-t border-[#164E3B]/10">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep(step - 1) : setShowWizard(false))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#164E3B]/20 text-sm font-medium text-[#202B27] hover:bg-[#F5F8F6] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              {step > 1 ? 'Previous' : 'Overview'}
            </button>

            <div className="flex items-center gap-3">
              {step > 1 && step < 6 && (
                <button
                  type="button"
                  onClick={() => setStep(step + 1)}
                  className="px-4 py-2.5 text-sm font-medium text-[#5A6B64] hover:text-[#202B27] cursor-pointer"
                >
                  Skip optional step
                </button>
              )}
              {step < 6 ? (
                <button
                  type="button"
                  onClick={() => setStep(step + 1)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#164E3B] text-white text-sm font-medium hover:bg-[#123F30] cursor-pointer"
                >
                  Continue
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={finishOnboarding}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#164E3B] text-white text-sm font-medium hover:bg-[#123F30] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving Profile...' : 'Save & Open Command Center'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-12 pb-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-6 py-2">
          <div className="text-sm font-medium text-[#164E3B]">
            BreatheWise AI · Understand your air. Protect your family. Make every breath count.
          </div>

          <h1
            className="text-4xl md:text-5xl font-bold text-[#202B27] leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Every Breath Matters. Make Every Choice Count.
          </h1>

          <p className="text-base md:text-lg text-[#5A6B64] max-w-2xl leading-relaxed">
            Air pollution affects our homes, journeys and everyday lives. BreatheWise AI transforms complex
            environmental information into simple, personalized actions that help families stay informed, reduce
            exposure and build healthier communities.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('command')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#164E3B] text-white text-sm font-semibold hover:bg-[#123F30] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explore My Air Quality
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('breathebot')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#164E3B]/25 bg-white text-[#164E3B] text-sm font-semibold hover:bg-[#B9E4CD]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              Meet BreatheBot
            </button>
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="px-4 py-3 text-sm font-medium text-[#164E3B] underline underline-offset-4 hover:text-[#123F30] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {profile.onboardingCompleted ? 'Update Household Profile' : 'Personalize Household Setup'}
            </button>
          </div>

          <div className="pt-4 border-t border-[#164E3B]/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#5A6B64]">
            <span>Active Area: <strong className="text-[#202B27]">{profile.city}</strong></span>
            <span>Household: <strong className="text-[#202B27] tabular-nums">{profile.familyCount}</strong> member(s)</span>
            <span>Primary Mode: <strong className="text-[#202B27]">{profile.primaryTransport}</strong></span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#164E3B]/10 bg-[#EAF2ED] relative">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/hero_clean_air_city_1795789239373.jpg"
                alt="Sunlit sustainable urban neighborhood with green balcony gardens and clean walkways"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#B9E4CD]/40 to-[#72B7D9]/25">
                <Trees className="w-10 h-10 text-[#164E3B] mb-3" />
                <p className="text-sm font-medium text-[#164E3B]">Environmental Wellness Companion</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5 Core Capabilities */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#202B27]">Five Pillars of Environmental Readiness</h2>
            <p className="text-sm text-[#5A6B64] mt-1">
              From real-time particulate readings to safer family schedules and measurable emission choices.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            {
              title: 'Understand Your Air',
              desc: 'Live AQI, PM2.5, PM10, weather dispersion, and plain-language explanations.',
              icon: Compass,
              target: 'command' as NavPage,
            },
            {
              title: 'Protect Your Family',
              desc: 'BreatheBot guidance tailored for children, elderly relatives, and outdoor commuters.',
              icon: ShieldCheck,
              target: 'breathebot' as NavPage,
            },
            {
              title: 'Build Smarter Routines',
              desc: 'Time-of-day schedules matching ventilation and travel to cleaner hours.',
              icon: Sparkles,
              target: 'routine' as NavPage,
            },
            {
              title: 'Reduce Your Footprint',
              desc: 'Transparent mobility comparisons and verified emission-saving impact tracking.',
              icon: Home,
              target: 'impact' as NavPage,
            },
            {
              title: 'Empower Your Community',
              desc: 'Neighborhood challenges, civic air observations, and shared stewardship.',
              icon: HeartHandshake,
              target: 'community' as NavPage,
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <button
                key={feat.title}
                type="button"
                onClick={() => onNavigate(feat.target)}
                className="surface-card rounded-2xl p-5 text-left hover:border-[#164E3B]/35 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="w-9 h-9 rounded-xl bg-[#B9E4CD]/40 text-[#164E3B] flex items-center justify-center mb-3">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-[#202B27]">{feat.title}</h3>
                  <p className="text-xs text-[#5A6B64] mt-1.5 leading-relaxed">{feat.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#164E3B]">
                  Open module <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Household Personalization Banner */}
      <section className="surface-card rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#164E3B]">
            <Users className="w-4 h-4" />
            Household Personalization
          </div>
          <h3 className="text-xl font-bold text-[#202B27]">
            {profile.onboardingCompleted
              ? `Tailored for ${profile.city} (${profile.familyCount} member household)`
              : 'Set up your household profile in 60 seconds'}
          </h3>
          <p className="text-sm text-[#5A6B64]">
            Share your neighborhood, family members, transport habits, and home ventilation setup so BreatheBot and
            routine schedules adapt directly to your daily reality. Optional questions can always be skipped.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowWizard(true)}
          className="px-5 py-3 rounded-xl bg-[#164E3B] text-white text-sm font-semibold hover:bg-[#123F30] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {profile.onboardingCompleted ? 'Edit Household Preferences' : 'Start Guided Setup'}
        </button>
      </section>
    </div>
  );
}
