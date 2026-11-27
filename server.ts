import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchEnvironmentData, reverseGeocode, searchLocations } from './server/environmentService';
import {
  generateCommandInsight,
  generateDailyRoutineAi,
  generateEducationExplanationAi,
  generateMobilityRecommendationAi,
  generateScenarioInsightAi,
  runBreatheBotOrchestration,
} from './server/geminiOrchestrator';
import type { AqiStandard } from './src/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function parseBoundedNumber(raw: unknown, min: number, max: number, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function handleAiError(err: unknown, res: Response) {
  const message = err instanceof Error ? err.message : 'AI service error';
  console.error('Gemini API route error:', message);
  if (message.includes('GEMINI_API_KEY') || message.includes('API_KEY_INVALID') || message.includes('403')) {
    return res.status(403).json({
      error: 'Gemini API key is missing or invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return res.status(429).json({
      error: 'AI quota temporarily reached. Please retry in a moment.',
    });
  }
  return res.status(500).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // API Health
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Forward Geocoding (OpenStreetMap Nominatim)
  app.get('/api/geocode', async (req: Request, res: Response) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q || q.length > 120) {
        return res.status(400).json({ error: 'Provide a valid search query (1-120 characters).' });
      }
      const results = await searchLocations(q);
      res.json({ results });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Location lookup failed' });
    }
  });

  // Reverse Geocoding
  app.get('/api/reverse-geocode', async (req: Request, res: Response) => {
    try {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        return res.status(400).json({ error: 'Invalid latitude or longitude.' });
      }
      const result = await reverseGeocode(lat, lon);
      res.json({ result });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Reverse geocoding failed' });
    }
  });

  // Live & Historical Environmental Data (Open-Meteo AQ + Weather + OpenAQ Station)
  app.get('/api/environment', async (req: Request, res: Response) => {
    const lat = parseBoundedNumber(req.query.lat, -90, 90, 28.6139);
    const lon = parseBoundedNumber(req.query.lon, -180, 180, 77.209);
    const locationLabel = String(req.query.city || 'New Delhi').slice(0, 120);
    const countryCode = String(req.query.country || 'IN').slice(0, 8);
    const stdRaw = String(req.query.standard || '');
    const preferredStandard: AqiStandard | undefined =
      stdRaw === 'CPCB' || stdRaw === 'US_EPA' ? stdRaw : undefined;
    const alertThreshold = parseBoundedNumber(req.query.threshold, 25, 500, 150);

    const data = await fetchEnvironmentData({
      lat,
      lon,
      locationLabel,
      countryCode,
      preferredStandard,
      alertThreshold,
    });
    res.json(data);
  });

  // Agent Orchestration: Command Center Intelligence
  app.post('/api/ai/command-insight', async (req: Request, res: Response) => {
    try {
      const { profile, env } = req.body || {};
      if (!profile || !env) {
        return res.status(400).json({ error: 'Profile and environmental context are required.' });
      }
      const insight = await generateCommandInsight(profile, env);
      res.json(insight);
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // Agent Orchestration: BreatheBot Conversational + 7-Field Structured Output
  app.post('/api/ai/breathebot', async (req: Request, res: Response) => {
    try {
      const { message, history, profile, env, language } = req.body || {};
      if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
        return res.status(400).json({ error: 'Message must be 1–1000 characters.' });
      }
      const lang: 'en' | 'hi' | 'ta' = language === 'hi' || language === 'ta' ? language : 'en';
      const reply = await runBreatheBotOrchestration({
        message: message.trim(),
        history: Array.isArray(history) ? history.slice(-8) : [],
        profile: profile || {},
        env: env || {},
        language: lang,
      });
      res.json(reply);
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // Agent Orchestration: Smart Daily Routine Generator
  app.post('/api/ai/routine', async (req: Request, res: Response) => {
    try {
      const { profile, env, workStart, workEnd, outdoorGoal } = req.body || {};
      const items = await generateDailyRoutineAi({
        profile: profile || {},
        env: env || {},
        workStart: typeof workStart === 'string' ? workStart.slice(0, 20) : undefined,
        workEnd: typeof workEnd === 'string' ? workEnd.slice(0, 20) : undefined,
        outdoorGoal: typeof outdoorGoal === 'string' ? outdoorGoal.slice(0, 120) : undefined,
      });
      res.json({ items });
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // Agent Orchestration: Mobility Planner Recommendation
  app.post('/api/ai/mobility', async (req: Request, res: Response) => {
    try {
      const { origin, destination, distanceKm, passengers, preferredMode, aqi, category } = req.body || {};
      if (typeof origin !== 'string' || typeof destination !== 'string') {
        return res.status(400).json({ error: 'Origin and destination are required.' });
      }
      const result = await generateMobilityRecommendationAi({
        origin: origin.slice(0, 100),
        destination: destination.slice(0, 100),
        distanceKm: parseBoundedNumber(distanceKm, 0.2, 2000, 10),
        passengers: parseBoundedNumber(passengers, 1, 10, 1),
        preferredMode: String(preferredMode || 'Private Petrol Car').slice(0, 60),
        aqi: typeof aqi === 'number' ? aqi : null,
        category: String(category || 'Unknown').slice(0, 40),
      });
      res.json(result);
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // Agent Orchestration: AI Pollution Education Explainer
  app.post('/api/ai/educate', async (req: Request, res: Response) => {
    try {
      const { topic, question, city, aqi } = req.body || {};
      if (typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({ error: 'Please enter a question to explain.' });
      }
      const result = await generateEducationExplanationAi({
        topic: String(topic || 'Air Quality').slice(0, 120),
        question: question.trim().slice(0, 400),
        city: String(city || 'your city').slice(0, 100),
        aqi: typeof aqi === 'number' ? aqi : null,
      });
      res.json(result);
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // Agent Orchestration: What-If Scenario Simulator Insight
  app.post('/api/ai/simulate', async (req: Request, res: Response) => {
    try {
      const { scenarioTitle, households, tripsReplacedPerWeek, co2AvoidedKgYear, city } = req.body || {};
      const result = await generateScenarioInsightAi({
        scenarioTitle: String(scenarioTitle || 'Community Action').slice(0, 140),
        households: parseBoundedNumber(households, 1, 100000, 100),
        tripsReplacedPerWeek: parseBoundedNumber(tripsReplacedPerWeek, 1, 50, 5),
        co2AvoidedKgYear: parseBoundedNumber(co2AvoidedKgYear, 0, 10000000, 1000),
        city: String(city || 'your city').slice(0, 100),
      });
      res.json(result);
    } catch (err) {
      handleAiError(err, res);
    }
  });

  // Vite dev middleware or production static assets
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response, next: NextFunction) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        next();
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BreatheWise AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
