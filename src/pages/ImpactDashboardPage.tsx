import { useState } from 'react';
import {
  Activity,
  BarChart3,
  Calculator,
  Info,
  Leaf,
  Plus,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useToast } from '../components/Toast';
import type { ImpactLog, UserProfile } from '../types';

interface ImpactDashboardPageProps {
  profile: UserProfile;
  impactLogs: ImpactLog[];
  indoorCompletedCount: number;
  onLogImpact: (log: ImpactLog) => Promise<void>;
}

const QUICK_ACTIONS = [
  {
    actionType: 'public_transport_trip',
    category: 'mobility' as const,
    title: 'Took Metro / Bus instead of solo car (10 km)',
    distanceKm: 10,
    baselineMode: 'Private Petrol Car (171 g/km)',
    chosenMode: 'Metro / Train (35 g/pkm)',
    emissionFactorUsed: '171 g/km baseline - 35 g/pkm metro = 136 g/km avoided',
    co2AvoidedKg: 1.36,
    pollutantsAvoidedG: 3.9,
    calculationMethod: '0.136 kg/km × 10 km solo car trip replaced',
  },
  {
    actionType: 'carpool_commute',
    category: 'mobility' as const,
    title: 'Shared carpool commute with 2 colleagues (12 km)',
    distanceKm: 12,
    baselineMode: '3 separate petrol cars',
    chosenMode: '1 shared carpool',
    emissionFactorUsed: '2/3 vehicle emissions avoided at 171 g/km',
    co2AvoidedKg: 1.37,
    pollutantsAvoidedG: 3.36,
    calculationMethod: '171 g/km × 12 km × 0.67 shared occupancy credit',
  },
  {
    actionType: 'energy_saving_day',
    category: 'energy' as const,
    title: 'Saved 3 kWh household electricity (AC thermostat + off-peak)',
    distanceKm: 0,
    baselineMode: 'Grid electricity baseline',
    chosenMode: 'Reduced 3 kWh consumption',
    emissionFactorUsed: '0.71 kg CO₂/kWh (India CEA grid average)',
    co2AvoidedKg: 2.13,
    pollutantsAvoidedG: 1.2,
    calculationMethod: '3 kWh × 0.71 kg CO₂/kWh grid factor',
  },
  {
    actionType: 'waste_composting',
    category: 'waste' as const,
    title: 'Composted 2 kg kitchen organics (avoided open waste/landfill)',
    distanceKm: 0,
    baselineMode: 'Mixed municipal waste',
    chosenMode: 'Home composting',
    emissionFactorUsed: '0.45 kg CO₂e/kg organic waste diverted',
    co2AvoidedKg: 0.9,
    pollutantsAvoidedG: 2.5,
    calculationMethod: '2 kg × 0.45 kg CO₂e/kg methane & smoke avoidance est.',
  },
  {
    actionType: 'sustainable_purchase',
    category: 'purchasing' as const,
    title: 'Carried reusable bags & avoided single-use plastics',
    distanceKm: 0,
    baselineMode: '5 single-use bags / packaging',
    chosenMode: 'Reusable cloth bags',
    emissionFactorUsed: '0.08 kg CO₂e per single-use bag lifecycle',
    co2AvoidedKg: 0.4,
    pollutantsAvoidedG: 0.5,
    calculationMethod: '5 items × 0.08 kg CO₂e lifecycle estimate',
  },
];

const SCENARIO_PRESETS = [
  {
    id: 'transit-100',
    title: 'What if 100 families switch 5 car trips/week to public transport?',
    households: 100,
    tripsPerWeek: 5,
    avgKm: 10,
    factorKgPerTrip: 1.36,
  },
  {
    id: 'electricity-50',
    title: 'What if 50 households reduce electricity use by 3 kWh/day?',
    households: 50,
    tripsPerWeek: 7,
    avgKm: 0,
    factorKgPerTrip: 2.13,
  },
  {
    id: 'no-waste-burn',
    title: 'What if our neighborhood stops open waste burning (80 households)?',
    households: 80,
    tripsPerWeek: 2,
    avgKm: 0,
    factorKgPerTrip: 2.4,
  },
  {
    id: 'personal-metro-5',
    title: 'What if I replace 5 solo car journeys/week with metro travel?',
    households: 1,
    tripsPerWeek: 5,
    avgKm: 12,
    factorKgPerTrip: 1.63,
  },
];

export function ImpactDashboardPage({
  profile,
  impactLogs,
  indoorCompletedCount,
  onLogImpact,
}: ImpactDashboardPageProps) {
  const { showToast } = useToast();
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [progressView, setProgressView] = useState<'weekly' | 'monthly'>('weekly');

  // What-If Simulator state
  const [simTitle, setSimTitle] = useState(SCENARIO_PRESETS[0].title);
  const [simHouseholds, setSimHouseholds] = useState(100);
  const [simActionsPerWeek, setSimActionsPerWeek] = useState(5);
  const [simFactorKg, setSimFactorKg] = useState(1.36);
  const [simInsight, setSimInsight] = useState<{
    communityBenefit: string;
    costImplication: string;
    caveat: string;
  } | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  const totalCo2Kg = impactLogs.reduce((s, l) => s + (l.co2AvoidedKg || 0), 0);
  const totalPollutantsG = impactLogs.reduce((s, l) => s + (l.pollutantsAvoidedG || 0), 0);
  const journeyCount = impactLogs.filter((l) => l.category === 'mobility').length;
  const actionsCompleted = impactLogs.length + indoorCompletedCount;

  // Transparent household score (0-100 based on logged sustainable actions & indoor actions, maxing cleanly at 100)
  const householdScore = Math.min(100, Math.round(actionsCompleted * 8 + totalCo2Kg * 2));
  const ringRadius = 42;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (householdScore / 100) * ringCirc;

  // Build chart data strictly from actual logged items
  const chartData =
    progressView === 'weekly'
      ? [
          {
            label: 'Mobility',
            co2Kg: Number(
              impactLogs
                .filter((l) => l.category === 'mobility')
                .reduce((s, l) => s + l.co2AvoidedKg, 0)
                .toFixed(2)
            ),
          },
          {
            label: 'Energy',
            co2Kg: Number(
              impactLogs
                .filter((l) => l.category === 'energy')
                .reduce((s, l) => s + l.co2AvoidedKg, 0)
                .toFixed(2)
            ),
          },
          {
            label: 'Waste',
            co2Kg: Number(
              impactLogs
                .filter((l) => l.category === 'waste')
                .reduce((s, l) => s + l.co2AvoidedKg, 0)
                .toFixed(2)
            ),
          },
          {
            label: 'Purchasing',
            co2Kg: Number(
              impactLogs
                .filter((l) => l.category === 'purchasing')
                .reduce((s, l) => s + l.co2AvoidedKg, 0)
                .toFixed(2)
            ),
          },
        ]
      : [
          { label: 'This Month (Logged)', co2Kg: Number(totalCo2Kg.toFixed(2)) },
          { label: 'Projected 30-Day Pace', co2Kg: Number((totalCo2Kg * 2.5).toFixed(2)) },
        ];

  const handleQuickLog = async (preset: (typeof QUICK_ACTIONS)[number]) => {
    const log: ImpactLog = {
      id: `impact-${Date.now()}`,
      ...preset,
      isEstimated: true,
      createdAtIso: new Date().toISOString(),
    };
    await onLogImpact(log);
    showToast(`Logged: ${preset.title}`, 'success');
  };

  const estimatedAnnualCo2Kg = simHouseholds * simActionsPerWeek * 52 * simFactorKg;

  const runScenarioInsight = async () => {
    setSimLoading(true);
    try {
      const res = await fetch('/api/ai/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: simTitle,
          households: simHouseholds,
          tripsReplacedPerWeek: simActionsPerWeek,
          co2AvoidedKgYear: estimatedAnnualCo2Kg,
          city: profile.city,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Simulation insight failed');
      setSimInsight(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to run scenario analysis', 'error');
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Header & Strict Metric Separation */}
      <section className="surface-card rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#164E3B]">
              Sustainability Tracker · Disclosed Assumptions
            </div>
            <h1 className="text-2xl font-bold text-[#202B27] mt-1">My Environmental Impact</h1>
            <p className="text-sm text-[#5A6B64] mt-1">
              Every metric below separates global CO₂ avoided, local tailpipe pollutants avoided, and personal
              indoor exposure reduction.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <svg width="104" height="104" viewBox="0 0 104 104" className="shrink-0">
              <circle
                cx="52"
                cy="52"
                r={ringRadius}
                fill="none"
                stroke="rgba(22,78,59,0.12)"
                strokeWidth="9"
              />
              <circle
                cx="52"
                cy="52"
                r={ringRadius}
                fill="none"
                stroke="#164E3B"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 52 52)"
              />
              <text
                x="52"
                y="50"
                textAnchor="middle"
                className="fill-[#164E3B] font-bold text-lg font-mono-data"
              >
                {householdScore}
              </text>
              <text x="52" y="65" textAnchor="middle" className="fill-[#5A6B64] text-[9px]">
                SCORE / 100
              </text>
            </svg>
          </div>
        </div>

        {/* 3 Distinct Impact Categories (Never combined into one misleading metric) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#F5F8F6] border border-[#164E3B]/10">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#164E3B]">
              <Leaf className="w-4 h-4" />
              1. CO₂ Emissions Avoided (Estimated)
            </div>
            <div className="text-2xl font-bold font-mono-data text-[#202B27] mt-2">
              {totalCo2Kg.toFixed(2)} kg CO₂
            </div>
            <p className="text-xs text-[#5A6B64] mt-1">
              Based on {journeyCount} low-emission journeys &amp; {impactLogs.length} logged actions.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F8F6] border border-[#164E3B]/10">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#72B7D9]">
              <Activity className="w-4 h-4" />
              2. Local Pollutants Avoided (Estimated)
            </div>
            <div className="text-2xl font-bold font-mono-data text-[#202B27] mt-2">
              {totalPollutantsG.toFixed(1)} g PM / NOx
            </div>
            <p className="text-xs text-[#5A6B64] mt-1">
              Estimated tailpipe particulate/NOx emissions avoided locally; does not imply a direct citywide AQI drop.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F8F6] border border-[#164E3B]/10">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#164E3B]">
              <ShieldCheck className="w-4 h-4" />
              3. Personal Exposure Protection
            </div>
            <div className="text-2xl font-bold font-mono-data text-[#202B27] mt-2">
              {indoorCompletedCount} indoor steps
            </div>
            <p className="text-xs text-[#5A6B64] mt-1">
              Indoor filtration, kitchen exhaust, and ventilation choices protect your household’s air directly.
            </p>
          </div>
        </div>
      </section>

      {/* Quick Action Logger + Progress Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#202B27]">Log Sustainable Action</h2>
          <p className="text-xs text-[#5A6B64]">
            Click any action below to record it with full calculation assumptions.
          </p>
          <div className="space-y-2.5">
            {QUICK_ACTIONS.map((act) => (
              <button
                key={act.actionType}
                type="button"
                onClick={() => handleQuickLog(act)}
                className="w-full text-left p-3.5 rounded-xl border border-[#164E3B]/15 hover:bg-[#B9E4CD]/25 transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-[#202B27]">{act.title}</div>
                  <div className="text-xs text-[#5A6B64] mt-0.5">{act.calculationMethod}</div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#164E3B] text-white text-xs font-semibold shrink-0">
                  <Plus className="w-3.5 h-3.5" />
                  +{act.co2AvoidedKg} kg
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#164E3B]" />
              <h2 className="text-lg font-bold text-[#202B27]">Impact Breakdown</h2>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F8F6]">
              {(['weekly', 'monthly'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setProgressView(v)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    progressView === v ? 'bg-white text-[#164E3B] shadow-sm font-semibold' : 'text-[#5A6B64]'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            {impactLogs.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center bg-[#F5F8F6] rounded-xl p-6">
                <Calculator className="w-6 h-6 text-[#5A6B64] mb-2" />
                <p className="text-sm text-[#5A6B64]">
                  Log a low-emission journey or household habit on the left to visualize your avoided emissions.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(22,78,59,0.08)" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#202B27' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#5A6B64' }} />
                  <Tooltip />
                  <Bar dataKey="co2Kg" fill="#164E3B" radius={[6, 6, 0, 0]} name="Est. CO₂ Avoided (kg)" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Logged Items Ledger with Full Methodology Disclosure */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#202B27]">Calculation Transparency Ledger</h2>
        {impactLogs.length === 0 ? (
          <p className="text-sm text-[#5A6B64]">No actions logged yet.</p>
        ) : (
          <div className="divide-y divide-[#164E3B]/10">
            {impactLogs.map((log) => {
              const open = expandedLogId === log.id;
              return (
                <div key={log.id} className="py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#202B27]">{log.title}</div>
                      <div className="text-xs text-[#5A6B64]">
                        {log.category} · {log.isEstimated ? 'Estimated' : 'Measured'} ·{' '}
                        {new Date(log.createdAtIso).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-data text-sm font-bold text-[#164E3B]">
                        -{log.co2AvoidedKg.toFixed(2)} kg CO₂
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedLogId(open ? null : log.id)}
                        className="text-xs font-medium text-[#164E3B] underline underline-offset-4 cursor-pointer"
                      >
                        {open ? 'Hide Math' : 'View Assumptions'}
                      </button>
                    </div>
                  </div>
                  {open && (
                    <div className="mt-3 p-3.5 rounded-xl bg-[#F5F8F6] text-xs text-[#202B27] grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <strong>Baseline:</strong> {log.baselineMode || 'Standard single-occupancy activity'}
                      </div>
                      <div>
                        <strong>Emission Factor:</strong> {log.emissionFactorUsed}
                      </div>
                      <div>
                        <strong>Method:</strong> {log.calculationMethod}
                      </div>
                      <div>
                        <strong>Status:</strong> {log.isEstimated ? 'Scenario/Factor Estimate' : 'Direct Meter Reading'}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Advanced Feature: What-If Environmental Simulator */}
      <section className="surface-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#164E3B]">
              <Sliders className="w-3.5 h-3.5" />
              What-If Environmental Simulator · Scenario Estimates Only
            </div>
            <h2 className="text-xl font-bold text-[#202B27] mt-1">Explore Collective Scenario Impact</h2>
          </div>
          <button
            type="button"
            onClick={runScenarioInsight}
            disabled={simLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#164E3B] text-white text-xs font-semibold hover:bg-[#123F30] disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {simLoading ? 'Analyzing Scenario...' : 'Analyze Community Scenario with AI'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setSimTitle(preset.title);
                setSimHouseholds(preset.households);
                setSimActionsPerWeek(preset.tripsPerWeek);
                setSimFactorKg(preset.factorKgPerTrip);
              }}
              className={`p-3.5 rounded-xl border text-left text-xs font-medium transition-colors cursor-pointer ${
                simTitle === preset.title
                  ? 'bg-[#B9E4CD]/30 border-[#164E3B] text-[#164E3B] font-semibold'
                  : 'bg-[#F5F8F6] border-[#164E3B]/10 text-[#202B27]'
              }`}
            >
              {preset.title}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
          <div>
            <label className="block text-xs font-medium text-[#5A6B64] mb-1">
              Participating Households: <strong className="font-mono-data text-[#202B27]">{simHouseholds}</strong>
            </label>
            <input
              type="range"
              min={1}
              max={500}
              value={simHouseholds}
              onChange={(e) => setSimHouseholds(Number(e.target.value))}
              className="w-full accent-[#164E3B]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5A6B64] mb-1">
              Weekly Actions / Household: <strong className="font-mono-data text-[#202B27]">{simActionsPerWeek}</strong>
            </label>
            <input
              type="range"
              min={1}
              max={14}
              value={simActionsPerWeek}
              onChange={(e) => setSimActionsPerWeek(Number(e.target.value))}
              className="w-full accent-[#164E3B]"
            />
          </div>
          <div className="p-4 rounded-xl bg-[#B9E4CD]/25 border border-[#164E3B]/15">
            <div className="text-xs text-[#5A6B64]">Scenario Estimate (Annual)</div>
            <div className="text-2xl font-bold font-mono-data text-[#164E3B] mt-0.5">
              {Math.round(estimatedAnnualCo2Kg).toLocaleString()} kg CO₂/yr
            </div>
            <div className="text-[11px] text-[#5A6B64] mt-0.5">
              Scenario estimate · Not a measured ambient AQI drop
            </div>
          </div>
        </div>

        {simInsight && (
          <div className="p-4 rounded-xl bg-[#F5F8F6] border border-[#164E3B]/10 space-y-2 text-xs text-[#202B27]">
            <div>
              <strong className="text-[#164E3B]">Community Benefit: </strong>
              {simInsight.communityBenefit}
            </div>
            <div>
              <strong className="text-[#164E3B]">Cost Implication: </strong>
              {simInsight.costImplication}
            </div>
            <div className="flex items-start gap-1.5 text-[#5A6B64]">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{simInsight.caveat}</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
