import { GoogleGenAI, Type } from '@google/genai';
import type {
  BreatheBotStructuredReply,
  CommandInsightResponse,
  EnvironmentData,
  RoutineItem,
  UserProfile,
} from '../src/types';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SAFETY_POLICY = `
MANDATORY HEALTH & ENVIRONMENTAL SAFETY RULES:
1. Never provide medical diagnoses or replace professional medical advice. Always advise seeing a doctor for breathing difficulties.
2. Never guarantee protection from air pollution.
3. Never recommend outdoor exercise during Poor, Very Poor, Severe, Unhealthy, Very Unhealthy, or Hazardous AQI conditions.
4. Recommend reducing outdoor exposure during high pollution and using properly fitted N95 (or equivalent particulate) respirators when outdoor travel is necessary; explicitly note cloth masks do NOT filter fine PM2.5.
5. Never suggest ozone generators as air-cleaning solutions.
6. Never claim ordinary indoor plants alone meaningfully remove dangerous levels of particulate pollution.
7. Never fabricate measurements or claim personal lifestyle changes directly reduce citywide AQI by a specific number. Clearly distinguish personal exposure reduction from citywide emissions avoided.
`;

function formatContextBlock(profile: Partial<UserProfile>, env: Partial<EnvironmentData>): string {
  const aqiText = env.unavailable
    ? 'Live AQI data is currently unavailable.'
    : `AQI: ${env.aqi} (${env.category}, ${env.standard} standard), PM2.5: ${env.pm25} µg/m³, PM10: ${env.pm10} µg/m³, Temp: ${env.temperature}°C, Humidity: ${env.humidity}%, Wind: ${env.windSpeed} km/h. Source: ${env.source}.`;

  return `
USER & HOUSEHOLD CONTEXT:
- Location: ${profile.area ? `${profile.area}, ` : ''}${profile.city || 'Unknown City'} (${profile.countryCode || 'IN'})
- Household Size: ${profile.familyCount || 1} members
- Vulnerable Groups: Children=${Boolean(profile.hasChildren)}, Elderly=${Boolean(profile.hasElderly)}, Outdoor Workers=${Boolean(profile.hasOutdoorWorkers)}, Pets=${Boolean(profile.hasPets)}
- Lifestyle: ${profile.lifestyle || 'Not specified'}
- Primary Transport: ${profile.primaryTransport || 'Not specified'}
- Home: ${profile.homeType || 'Apartment'}, Cross-ventilation=${Boolean(profile.hasVentilation)}, Air Purifier=${Boolean(profile.hasAirPurifier)}, Indoor Plants=${Boolean(profile.hasIndoorPlants)}
- Priorities: ${(profile.preferences || []).join(', ') || 'Health protection, sustainable living'}

ENVIRONMENTAL READINGS:
${aqiText}
`;
}

export async function generateCommandInsight(
  profile: Partial<UserProfile>,
  env: Partial<EnvironmentData>
): Promise<CommandInsightResponse> {
  const ai = getAiClient();
  const prompt = `
Coordinate Agent 1 (Air Quality Analyst), Agent 2 (Family Wellness Advisor), Agent 3 (Sustainability Planner), and Agent 4 (Indoor Air Specialist) to generate a concise, personalized household briefing.

${formatContextBlock(profile, env)}
${SAFETY_POLICY}

Return a structured JSON object summarizing the current air quality, plain-language pollution explanation, prioritized family recommendations (highlighting children/elderly/adults), indoor actions, sustainable actions, and honest data confidence.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are the central BreatheWise AI Environmental Intelligence Orchestrator. Produce calm, scientifically accurate, family-oriented guidance strictly grounded in the provided data.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          air_quality_summary: { type: Type.STRING },
          aqi_category: { type: Type.STRING },
          pollution_explanation: { type: Type.STRING },
          family_recommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                action: { type: Type.STRING },
                reason: { type: Type.STRING },
                priority: { type: Type.STRING },
                cost: { type: Type.STRING },
                targetGroup: { type: Type.STRING },
              },
            },
          },
          indoor_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
          sustainable_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
          environmental_impact: {
            type: Type.OBJECT,
            properties: {
              co2_avoided_kg: { type: Type.NUMBER, nullable: true },
              calculation_status: { type: Type.STRING },
            },
          },
          data_confidence: { type: Type.STRING },
          vulnerable_member_notes: {
            type: Type.OBJECT,
            properties: {
              children: { type: Type.STRING },
              elderly: { type: Type.STRING },
              adults: { type: Type.STRING },
            },
          },
        },
      },
    },
  });

  const raw = JSON.parse((response.text ?? '{}').trim()) as CommandInsightResponse;
  return {
    air_quality_summary: raw.air_quality_summary || 'Air quality summary ready.',
    aqi_category: raw.aqi_category || env.category || 'Unavailable',
    pollution_explanation: raw.pollution_explanation || 'Review local conditions before prolonged outdoor activity.',
    family_recommendations: Array.isArray(raw.family_recommendations) ? raw.family_recommendations.slice(0, 5) : [],
    indoor_actions: Array.isArray(raw.indoor_actions) ? raw.indoor_actions.slice(0, 5) : [],
    sustainable_actions: Array.isArray(raw.sustainable_actions) ? raw.sustainable_actions.slice(0, 4) : [],
    environmental_impact: raw.environmental_impact || {
      co2_avoided_kg: null,
      calculation_status: 'Requires activity data',
    },
    data_confidence:
      raw.data_confidence ||
      (env.unavailable ? 'General guidance (live data unavailable)' : 'Based on available air quality measurements'),
    vulnerable_member_notes: raw.vulnerable_member_notes,
  };
}

export async function runBreatheBotOrchestration(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  profile: Partial<UserProfile>;
  env: Partial<EnvironmentData>;
  language: 'en' | 'hi' | 'ta';
}): Promise<BreatheBotStructuredReply> {
  const ai = getAiClient();
  const langLabel =
    params.language === 'hi'
      ? 'Hindi (Devanagari script, warm natural everyday Hindi)'
      : params.language === 'ta'
      ? 'Tamil (Tamil script, warm natural everyday Tamil)'
      : 'English';

  const recentHistory = params.history
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'User' : 'BreatheBot'}: ${h.content}`)
    .join('\n');

  const prompt = `
You are BreatheBot, the friendly, scientifically informed, calm, practical, family-oriented AI assistant for BreatheWise AI.
Coordinate relevant internal specialist agents:
- Air Quality Analyst
- Family Wellness Advisor
- Sustainability Planner
- Indoor Air Specialist
- Community Impact Analyst

Respond in: ${langLabel}.

${formatContextBlock(params.profile, params.env)}
${SAFETY_POLICY}

RECENT CONVERSATION:
${recentHistory || 'None'}

USER QUESTION:
"${params.message}"

Provide:
1. conversationalReply: A clear, personalized, empathetic response referencing the user's actual city, AQI, household members, or transport where applicable.
2. agentsConsulted: List of 1-3 specialist agents consulted.
3. structuredRecommendation: Complete all 7 structured fields (situation, explanation, recommendedAction, expectedBenefit, environmentalImpact, cost [Free | Low-cost | Investment-based], confidence [Based on actual data | General guidance | Estimate]).
4. safetyNotice: Optional brief safety reminder if relevant (e.g., medical advice disclaimer, N95 fit note, or plant limitation note).
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are BreatheBot. Never give generic boilerplate when user context is provided. Strictly follow every safety rule.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          conversationalReply: { type: Type.STRING },
          agentsConsulted: { type: Type.ARRAY, items: { type: Type.STRING } },
          structuredRecommendation: {
            type: Type.OBJECT,
            properties: {
              situation: { type: Type.STRING },
              explanation: { type: Type.STRING },
              recommendedAction: { type: Type.STRING },
              expectedBenefit: { type: Type.STRING },
              environmentalImpact: { type: Type.STRING },
              cost: { type: Type.STRING },
              confidence: { type: Type.STRING },
            },
          },
          safetyNotice: { type: Type.STRING, nullable: true },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as BreatheBotStructuredReply;
  const costVal = parsed.structuredRecommendation?.cost;
  const normalizedCost: 'Free' | 'Low-cost' | 'Investment-based' =
    costVal === 'Low-cost' || costVal === 'Investment-based' ? costVal : 'Free';

  const confVal = parsed.structuredRecommendation?.confidence;
  const normalizedConf: 'Based on actual data' | 'General guidance' | 'Estimate' =
    confVal === 'General guidance' || confVal === 'Estimate' ? confVal : 'Based on actual data';

  return {
    conversationalReply: parsed.conversationalReply || 'Here is your personalized guidance based on current conditions.',
    agentsConsulted:
      Array.isArray(parsed.agentsConsulted) && parsed.agentsConsulted.length > 0
        ? parsed.agentsConsulted
        : ['Air Quality Analyst', 'Family Wellness Advisor'],
    structuredRecommendation: {
      situation: parsed.structuredRecommendation?.situation || 'Current local air quality assessment.',
      explanation: parsed.structuredRecommendation?.explanation || 'Particulate matter influences respiratory comfort.',
      recommendedAction: parsed.structuredRecommendation?.recommendedAction || 'Follow practical exposure-reduction steps.',
      expectedBenefit: parsed.structuredRecommendation?.expectedBenefit || 'Lower daily pollutant inhalation.',
      environmentalImpact: parsed.structuredRecommendation?.environmentalImpact || 'Supports lower household emissions.',
      cost: normalizedCost,
      confidence: normalizedConf,
    },
    safetyNotice: parsed.safetyNotice || undefined,
  };
}

export async function generateDailyRoutineAi(params: {
  profile: Partial<UserProfile>;
  env: Partial<EnvironmentData>;
  workStart?: string;
  workEnd?: string;
  outdoorGoal?: string;
}): Promise<RoutineItem[]> {
  const ai = getAiClient();
  const prompt = `
Coordinate Agent 3 (Sustainability Planner), Agent 2 (Family Wellness Advisor), and Agent 4 (Indoor Air Specialist) to create a realistic 6-slot daily routine for today.

${formatContextBlock(params.profile, params.env)}
Work/School Schedule: ${params.workStart || '08:30'} to ${params.workEnd || '17:30'}
Outdoor Activity Need: ${params.outdoorGoal || 'Light walk / errands'}
${SAFETY_POLICY}

Generate 6 chronological schedule items from 06:30 AM to 09:00 PM tailored to this household's AQI, weather, lifestyle, transport, and vulnerable members.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            time: { type: Type.STRING },
            title: { type: Type.STRING },
            category: { type: Type.STRING },
            actions: { type: Type.ARRAY, items: { type: Type.STRING } },
            aiReason: { type: Type.STRING },
            exposureRisk: { type: Type.STRING },
            ecoBenefit: { type: Type.STRING },
          },
        },
      },
    },
  });

  const items = JSON.parse((response.text ?? '[]').trim()) as Array<Partial<RoutineItem>>;
  const validCategories = ['Morning', 'Commute', 'Indoor', 'Evening', 'Sustainable', 'Personal'] as const;
  return items.slice(0, 8).map((item, idx) => {
    const cat = validCategories.includes(item.category as (typeof validCategories)[number])
      ? (item.category as RoutineItem['category'])
      : 'Indoor';
    const risk = item.exposureRisk === 'High' || item.exposureRisk === 'Moderate' ? item.exposureRisk : 'Low';
    return {
      id: `routine-item-${Date.now()}-${idx}`,
      time: item.time || '08:00 AM',
      title: item.title || 'Daily Check-In',
      category: cat,
      actions: Array.isArray(item.actions) ? item.actions.slice(0, 4) : [],
      aiReason: item.aiReason || 'Tailored to current air quality and household profile.',
      exposureRisk: risk,
      ecoBenefit: item.ecoBenefit || 'Supports lower household energy and transport emissions.',
      completed: false,
    };
  });
}

export async function generateMobilityRecommendationAi(params: {
  origin: string;
  destination: string;
  distanceKm: number;
  passengers: number;
  preferredMode: string;
  aqi: number | null;
  category: string;
}): Promise<{ recommendation: string; exposureTip: string; combinedOption: string }> {
  const ai = getAiClient();
  const prompt = `
Act as Agent 3 (Sustainability Planner) and Agent 2 (Family Wellness Advisor).
Journey: From "${params.origin}" to "${params.destination}", distance ${params.distanceKm} km, ${params.passengers} passenger(s).
Current preferred transport: ${params.preferredMode}.
Local AQI: ${params.aqi ?? 'Unknown'} (${params.category}).
${SAFETY_POLICY}
Do NOT invent live traffic delays or real-time transit timetables. Balance convenience, cost, and sustainability.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          recommendation: { type: Type.STRING },
          exposureTip: { type: Type.STRING },
          combinedOption: { type: Type.STRING },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    recommendation?: string;
    exposureTip?: string;
    combinedOption?: string;
  };
  return {
    recommendation:
      parsed.recommendation ||
      'Consider metro, bus, or carpooling to cut per-person tailpipe emissions and fuel costs.',
    exposureTip:
      parsed.exposureTip || 'Keep vehicle recirculation on during congested stretches or wear a fitted N95 on two-wheelers.',
    combinedOption:
      parsed.combinedOption || 'Pair short-distance walking with public transit to bridge first- and last-mile connections.',
  };
}

export async function generateEducationExplanationAi(params: {
  topic: string;
  question: string;
  city: string;
  aqi: number | null;
}): Promise<{ simpleExplanation: string; familyAction: string; mythCheck: string }> {
  const ai = getAiClient();
  const prompt = `
Explain "${params.topic}" and answer "${params.question}" in clear, jargon-free language for families and students in ${params.city} (current AQI: ${params.aqi ?? 'unavailable'}).
${SAFETY_POLICY}
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          simpleExplanation: { type: Type.STRING },
          familyAction: { type: Type.STRING },
          mythCheck: { type: Type.STRING },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    simpleExplanation?: string;
    familyAction?: string;
    mythCheck?: string;
  };
  return {
    simpleExplanation: parsed.simpleExplanation || 'Particulate pollution depends on emission sources and local weather.',
    familyAction: parsed.familyAction || 'Check local AQI before outdoor exercise and prioritize clean indoor cooking ventilation.',
    mythCheck: parsed.mythCheck || 'Cloth masks and houseplants alone do not provide reliable protection against fine PM2.5.',
  };
}

export async function generateScenarioInsightAi(params: {
  scenarioTitle: string;
  households: number;
  tripsReplacedPerWeek: number;
  co2AvoidedKgYear: number;
  city: string;
}): Promise<{ communityBenefit: string; costImplication: string; caveat: string }> {
  const ai = getAiClient();
  const prompt = `
Act as Agent 5 (Community Impact Analyst).
Scenario in ${params.city}: "${params.scenarioTitle}" involving ${params.households} households, ${params.tripsReplacedPerWeek} weekly actions/trips, yielding an estimated ${params.co2AvoidedKgYear.toFixed(0)} kg CO2 avoided per year.
Explain community benefits, cost implications, and an honest caveat noting this is a scenario estimate, not a guaranteed citywide AQI drop.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          communityBenefit: { type: Type.STRING },
          costImplication: { type: Type.STRING },
          caveat: { type: Type.STRING },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    communityBenefit?: string;
    costImplication?: string;
    caveat?: string;
  };
  return {
    communityBenefit:
      parsed.communityBenefit || 'Collective mode shifts lower neighborhood tailpipe exhaust and noise.',
    costImplication: parsed.costImplication || 'Participating households typically save on fuel and electricity bills.',
    caveat:
      parsed.caveat ||
      'Scenario estimate based on standard emission factors; ambient citywide AQI also depends on meteorology and regional sources.',
  };
}
