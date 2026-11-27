import { useState } from 'react';
import { ArrowRight, CheckCircle2, Info, Navigation, Sparkles, TrainFront } from 'lucide-react';
import { useToast } from '../components/Toast';
import { TRANSPORT_MODES } from '../lib/aqi';
import type { EnvironmentData, ImpactLog, UserProfile } from '../types';

interface MobilityPlannerPageProps {
  profile: UserProfile;
  env: EnvironmentData | null;
  onLogImpact: (log: ImpactLog) => Promise<void>;
}

export function MobilityPlannerPage({ profile, env, onLogImpact }: MobilityPlannerPageProps) {
  const { showToast } = useToast();
  const [origin, setOrigin] = useState(profile.area || profile.city);
  const [destination, setDestination] = useState('City Center / Workplace');
  const [distanceKm, setDistanceKm] = useState(12);
  const [passengers, setPassengers] = useState(1);
  const [baselineModeId, setBaselineModeId] = useState('petrol_car');
  const [aiAdvice, setAiAdvice] = useState<{
    recommendation: string;
    exposureTip: string;
    combinedOption: string;
  } | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const baselineSpec = TRANSPORT_MODES.find((m) => m.id === baselineModeId) || TRANSPORT_MODES[0];

  const computeModeStats = (mode: (typeof TRANSPORT_MODES)[number]) => {
    const divisor = mode.perPassengerDivisible ? Math.max(1, passengers) : 1;
    const effectivePassengers = mode.id === 'carpool' ? Math.max(2, passengers) : divisor;
    const co2Kg = (mode.co2GramsPerKm * distanceKm) / 1000 / effectivePassengers;
    const localG = (mode.localPollutantsGramsPerKm * distanceKm) / effectivePassengers;
    const timeMin = Math.round((distanceKm / mode.avgSpeedKmh) * 60);
    const costInr = Math.round(
      (mode.costPerKmInr * distanceKm) / (mode.perPassengerDivisible ? effectivePassengers : 1)
    );
    return { co2Kg, localG, timeMin, costInr };
  };

  const baselineStats = computeModeStats(baselineSpec);

  const fetchAiRecommendation = async () => {
    setLoadingAi(true);
    try {
      const res = await fetch('/api/ai/mobility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin,
          destination,
          distanceKm,
          passengers,
          preferredMode: baselineSpec.label,
          aqi: env?.aqi ?? null,
          category: env?.category ?? 'Unknown',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not fetch recommendation');
      setAiAdvice(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate recommendation', 'error');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleLogModeChoice = async (mode: (typeof TRANSPORT_MODES)[number]) => {
    const chosenStats = computeModeStats(mode);
    const co2Saved = Math.max(0, baselineStats.co2Kg - chosenStats.co2Kg);
    const pollutantsSaved = Math.max(0, baselineStats.localG - chosenStats.localG);

    const log: ImpactLog = {
      id: `journey-${Date.now()}`,
      actionType: 'low_emission_journey',
      category: 'mobility',
      title: `${mode.label}: ${origin} → ${destination} (${distanceKm} km)`,
      distanceKm,
      baselineMode: baselineSpec.label,
      chosenMode: mode.label,
      emissionFactorUsed: `Baseline ${baselineSpec.co2GramsPerKm} g/km vs ${mode.label} ${mode.co2GramsPerKm} g/km`,
      co2AvoidedKg: Number(co2Saved.toFixed(2)),
      pollutantsAvoidedG: Number(pollutantsSaved.toFixed(2)),
      calculationMethod: `(${baselineSpec.co2GramsPerKm} - ${mode.co2GramsPerKm}) g/km × ${distanceKm} km`,
      isEstimated: true,
      createdAtIso: new Date().toISOString(),
    };

    await onLogImpact(log);
    showToast(`Logged ${mode.label} trip (~${co2Saved.toFixed(2)} kg CO₂ avoided vs ${baselineSpec.label}).`, 'success');
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Input & Banner Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 surface-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#164E3B]">
                Sustainability Planner · Transparent Emission Factors
              </div>
              <h1 className="text-2xl font-bold text-[#202B27] mt-1">Low-Emission Mobility Planner</h1>
              <p className="text-sm text-[#5A6B64] mt-1">
                Compare travel time, cost, CO₂, and local tailpipe pollutants across 9 transport options.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchAiRecommendation}
              disabled={loadingAi}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164E3B] text-white text-xs font-semibold hover:bg-[#123F30] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {loadingAi ? 'Analyzing Route...' : 'Get AI Route Advice'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5A6B64] mb-1">Starting Point</label>
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5A6B64] mb-1">Destination</label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5A6B64] mb-1">
                Distance (<span className="font-mono-data">{distanceKm} km</span>)
              </label>
              <input
                type="number"
                min={0.5}
                max={500}
                step={0.5}
                value={distanceKm}
                onChange={(e) => setDistanceKm(Math.max(0.5, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm font-mono-data"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5A6B64] mb-1">Passengers</label>
              <input
                type="number"
                min={1}
                max={6}
                value={passengers}
                onChange={(e) => setPassengers(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm font-mono-data"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5A6B64] mb-1.5">
              Baseline Vehicle / Preferred Transport (for savings comparison)
            </label>
            <select
              value={baselineModeId}
              onChange={(e) => setBaselineModeId(e.target.value)}
              className="w-full sm:w-72 px-3.5 py-2 rounded-xl border border-[#164E3B]/20 text-sm bg-white"
            >
              {TRANSPORT_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.co2GramsPerKm} g CO₂/km)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl overflow-hidden border border-[#164E3B]/10 bg-[#EAF2ED]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/sustainable_metro_commute_1795789241273.jpg"
              alt="Clean electric tram and dedicated cycling lane along a tree-lined urban boulevard"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full min-h-[220px] object-cover"
            />
          ) : (
            <div className="w-full h-full min-h-[220px] flex flex-col items-center justify-center p-6 text-center">
              <TrainFront className="w-10 h-10 text-[#164E3B] mb-2" />
              <p className="text-sm font-medium text-[#164E3B]">Clean Urban Mobility</p>
            </div>
          )}
        </div>
      </section>

      {/* AI Recommendation Card */}
      {aiAdvice && (
        <section className="surface-card rounded-2xl p-6 bg-[#B9E4CD]/20 border-[#164E3B]/20 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#164E3B]">
            <Navigation className="w-4 h-4" />
            AI Mobility Recommendation ({origin} → {destination})
          </div>
          <p className="text-sm text-[#202B27] leading-relaxed">{aiAdvice.recommendation}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#202B27]">
            <div className="p-3 rounded-xl bg-white border border-[#164E3B]/10">
              <strong className="text-[#164E3B]">Combined Option: </strong>
              {aiAdvice.combinedOption}
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#164E3B]/10">
              <strong className="text-[#164E3B]">Exposure Precaution: </strong>
              {aiAdvice.exposureTip}
            </div>
          </div>
        </section>
      )}

      {/* 9-Mode Comparison Table */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#202B27]">Transport Mode Comparison ({distanceKm} km)</h2>
          <span className="text-xs text-[#5A6B64]">
            Estimates use standard emission factors · Live traffic &amp; transit timetables are not simulated
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#164E3B]/15 text-xs text-[#5A6B64]">
                <th className="py-3 pr-4 font-semibold">Mode</th>
                <th className="py-3 px-3 font-semibold text-right">Est. Time</th>
                <th className="py-3 px-3 font-semibold text-right">Est. Cost</th>
                <th className="py-3 px-3 font-semibold text-right">Est. CO₂</th>
                <th className="py-3 px-3 font-semibold text-right">Saved vs Baseline</th>
                <th className="py-3 pl-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#164E3B]/10 text-sm">
              {TRANSPORT_MODES.map((mode) => {
                const stats = computeModeStats(mode);
                const saved = baselineStats.co2Kg - stats.co2Kg;
                const activeDisabled =
                  (mode.id === 'cycling' || mode.id === 'walking') && env?.aqi != null && env.aqi > 250;

                return (
                  <tr key={mode.id} className="hover:bg-[#F5F8F6]/70">
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-[#202B27]">{mode.label}</div>
                      <div className="text-xs text-[#5A6B64] max-w-md">
                        {mode.exposureRiskNote}
                        {activeDisabled && (
                          <span className="text-[#9C3219] font-medium">
                            {' '}
                            (Note: High AQI {env?.aqi} — avoid strenuous cycling/walking)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data text-[#202B27] whitespace-nowrap">
                      {stats.timeMin} min
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data text-[#202B27] whitespace-nowrap">
                      ₹{stats.costInr}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data text-[#202B27] whitespace-nowrap">
                      {stats.co2Kg.toFixed(2)} kg
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-data whitespace-nowrap">
                      {saved > 0.01 ? (
                        <span className="text-[#164E3B] font-semibold">-{saved.toFixed(2)} kg</span>
                      ) : saved < -0.01 ? (
                        <span className="text-[#E76F51]">+{Math.abs(saved).toFixed(2)} kg</span>
                      ) : (
                        <span className="text-[#5A6B64]">Baseline</span>
                      )}
                    </td>
                    <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleLogModeChoice(mode)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#164E3B]/10 text-[#164E3B] hover:bg-[#164E3B] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Log Journey
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pt-3 border-t border-[#164E3B]/10 flex items-start gap-2 text-xs text-[#5A6B64]">
          <Info className="w-4 h-4 text-[#164E3B] shrink-0 mt-0.5" />
          <span>
            Assumptions: Petrol Car 171 g CO₂/km · Diesel 164 g/km · Two-Wheeler 72 g/km · Public Bus 68 g/pkm · Metro
            35 g/pkm · EV 54 g/km (grid-mix estimate). Average urban speeds used for time estimates; no live traffic
            claims are made.
          </span>
        </div>
      </section>
    </div>
  );
}
