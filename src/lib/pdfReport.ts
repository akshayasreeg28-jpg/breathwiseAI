import { jsPDF } from 'jspdf';
import type { CommandInsightResponse, EnvironmentData, ImpactLog, UserProfile } from '../types';

export function exportDailyAirQualityPdf(params: {
  profile: UserProfile;
  env: EnvironmentData;
  insight: CommandInsightResponse | null;
  impactLogs: ImpactLog[];
}) {
  const { profile, env, insight, impactLogs } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  let y = 50;

  const writeWrapped = (text: string, size = 10, color: [number, number, number] = [32, 43, 39], bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, 505);
    for (const line of lines) {
      if (y > 760) {
        doc.addPage();
        y = 50;
      }
      doc.text(line, margin, y);
      y += size * 1.42;
    }
  };

  // Header
  writeWrapped('BreatheWise AI — Daily Air Quality & Family Wellness Report', 16, [22, 78, 59], true);
  y += 4;
  writeWrapped(
    `Location: ${profile.area ? `${profile.area}, ` : ''}${profile.city} · Generated: ${new Date().toLocaleString()}`,
    9.5,
    [90, 107, 100]
  );
  y += 10;

  // Section 1: Today's AQI
  writeWrapped('1. Today’s Air Quality & Weather Snapshot', 12, [22, 78, 59], true);
  if (env.unavailable) {
    writeWrapped(env.unavailableMessage || 'Live air-quality data temporarily unavailable.');
  } else {
    writeWrapped(
      `AQI: ${env.aqi} (${env.category} · ${env.standard} Standard) | PM2.5: ${env.pm25 ?? 'N/A'} µg/m³ | PM10: ${env.pm10 ?? 'N/A'} µg/m³`
    );
    writeWrapped(
      `Weather: ${env.temperature ?? 'N/A'}°C · Humidity ${env.humidity ?? 'N/A'}% · Wind ${env.windSpeed ?? 'N/A'} km/h`
    );
    writeWrapped(`Source: ${env.source} (Updated: ${env.updatedAt})`, 9, [90, 107, 100]);
  }
  y += 8;

  // Section 2: Pollution Trends
  writeWrapped('2. Observed Trend Summary', 12, [22, 78, 59], true);
  if (env.timeOfDayComparison.length > 0) {
    const summary = env.timeOfDayComparison
      .map((t) => `${t.period}: Avg AQI ${t.avgAqi ?? 'N/A'} (PM2.5 ${t.avgPm25 ?? 'N/A'} µg/m³)`)
      .join(' | ');
    writeWrapped(summary);
  } else {
    writeWrapped('Historical trend readings were not available at export time.');
  }
  y += 8;

  // Section 3: Family Recommendations
  writeWrapped('3. Household & Vulnerable Member Guidance', 12, [22, 78, 59], true);
  writeWrapped(
    `Household: ${profile.familyCount} member(s) · Children: ${profile.hasChildren ? 'Yes' : 'No'} · Elderly: ${profile.hasElderly ? 'Yes' : 'No'} · Primary Transport: ${profile.primaryTransport}`
  );
  if (insight) {
    writeWrapped(insight.pollution_explanation);
    insight.family_recommendations.slice(0, 4).forEach((rec) => {
      writeWrapped(`• [${rec.priority} · ${rec.cost}] ${rec.action} — ${rec.reason}`);
    });
  } else {
    writeWrapped('Check live AQI before prolonged outdoor exertion. Use a fitted N95 respirator during Poor or worse conditions.');
  }
  y += 8;

  // Section 4: Indoor Air Quality Actions
  writeWrapped('4. Indoor Air Quality Actions', 12, [22, 78, 59], true);
  const indoorList = insight?.indoor_actions?.length
    ? insight.indoor_actions
    : [
        'Keep windows closed during high outdoor pollution and cross-ventilate only during cleaner windows.',
        'Run kitchen exhaust ventilation while cooking and wet-mop surfaces to reduce settled dust.',
        'Match HEPA air purifiers to room size (CADR) and never use ozone generators.',
      ];
  indoorList.forEach((item) => writeWrapped(`• ${item}`));
  y += 8;

  // Section 5: Sustainable Activities & Environmental Impact
  writeWrapped('5. Sustainable Living & Estimated Personal Impact', 12, [22, 78, 59], true);
  const totalCo2 = impactLogs.reduce((sum, l) => sum + (l.co2AvoidedKg || 0), 0);
  writeWrapped(
    `Logged sustainable actions: ${impactLogs.length} · Estimated CO2 avoided: ${totalCo2.toFixed(2)} kg (based on transparent transport & household activity emission factors).`
  );
  (insight?.sustainable_actions || ['Prefer metro, bus, carpooling, or walking for short errands.']).forEach((a) =>
    writeWrapped(`• ${a}`)
  );
  y += 12;

  writeWrapped(
    'Disclaimer: BreatheWise AI provides environmental wellness guidance, not medical diagnoses. Seek professional medical advice if experiencing breathing difficulties. Personal lifestyle logs estimate avoided emissions and do not represent direct citywide AQI reductions.',
    8.5,
    [90, 107, 100]
  );

  const safeCity = profile.city.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`BreatheWise_Daily_Report_${safeCity}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
