import { useEffect, useRef, useState } from 'react';
import { Bot, Mic, MicOff, Send, Shield, Volume2, VolumeX } from 'lucide-react';
import { useToast } from '../components/Toast';
import type { BreatheBotMessage, EnvironmentData, UserProfile } from '../types';

interface BreatheBotPageProps {
  profile: UserProfile;
  env: EnvironmentData | null;
}

type VoiceLang = 'en' | 'hi' | 'ta';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const LANG_CONFIG: Record<
  VoiceLang,
  { label: string; bcp47: string; voicePrefixes: string[]; placeholder: string }
> = {
  en: {
    label: 'English',
    bcp47: 'en-IN',
    voicePrefixes: ['en-IN', 'en-GB', 'en-US', 'en'],
    placeholder: 'Ask BreatheBot or tap the mic to speak in English...',
  },
  hi: {
    label: 'हिन्दी',
    bcp47: 'hi-IN',
    voicePrefixes: ['hi-IN', 'hi'],
    placeholder: 'हिन्दी में पूछें या माइक बटन दबाएं...',
  },
  ta: {
    label: 'தமிழ்',
    bcp47: 'ta-IN',
    voicePrefixes: ['ta-IN', 'ta'],
    placeholder: 'தமிழில் கேட்கவும் அல்லது மைக் பட்டனை அழுத்தவும்...',
  },
};

const SUGGESTED_QUESTIONS = [
  'Is it safe for my children to play outside today?',
  'How can I reduce indoor pollution?',
  'What should my family do during severe smog?',
  'Should I open my windows today?',
  'How can I travel to college with fewer emissions?',
  'What can I do to reduce pollution without spending money?',
  'Give me a low-emission routine for tomorrow.',
  'How can I protect my elderly parents?',
  'Why is PM2.5 dangerous?',
  'How much pollution can I prevent by using public transport?',
];

function buildSpokenSummaryForEnv(
  lang: VoiceLang,
  profile: UserProfile,
  env: EnvironmentData | null
): string {
  if (!env || env.unavailable || env.aqi == null) {
    if (lang === 'hi') {
      return `${profile.city} के लिए लाइव वायु गुणवत्ता डेटा अभी उपलब्ध नहीं है। बाहर अधिक प्रदूषण होने पर खिड़कियाँ बंद रखें और बाहर जाने पर सही फिटिंग वाला N95 मास्क पहनें।`;
    }
    if (lang === 'ta') {
      return `${profile.city} நகரத்திற்கான நேரலை காற்றின் தரத் தகவல் தற்போது கிடைக்கவில்லை. மாசு அதிகமாக இருக்கும் போது ஜன்னல்களை மூடி வைத்து, வெளியே செல்லும்போது சரியான N95 முகக்கவசம் அணியவும்.`;
    }
    return `Live air quality data for ${profile.city} is temporarily unavailable. Keep windows closed during peak traffic and wear a well-fitted N95 respirator outdoors if air appears hazy.`;
  }

  const pm25Part = env.pm25 != null ? `${env.pm25}` : 'unavailable';
  if (lang === 'hi') {
    const advice =
      env.aqi > 200
        ? 'बाहर कठिन व्यायाम न करें और बच्चों तथा बुजुर्गों को घर के अंदर रखें।'
        : env.aqi > 100
        ? 'संवेदनशील व्यक्तियों को लंबे समय तक बाहर रहने से बचना चाहिए।'
        : 'वायु गुणवत्ता सामान्य बाहरी गतिविधियों के लिए अनुकूल है।';
    return `${profile.city} में वर्तमान AQI ${env.aqi} है, जो ${env.category} श्रेणी में है। PM2.5 स्तर ${pm25Part} माइक्रोग्राम प्रति घन मीटर है। ${advice}`;
  }
  if (lang === 'ta') {
    const advice =
      env.aqi > 200
        ? 'வெளியில் கடுமையான உடற்பயிற்சியைத் தவிர்க்கவும்; குழந்தைகள் மற்றும் முதியவர்களை உள்ளேயே பாதுகாப்பாக வைக்கவும்.'
        : env.aqi > 100
        ? 'உணர்திறன் கொண்டவர்கள் நீண்ட நேரம் வெளியில் இருப்பதைக் குறைக்கவும்.'
        : 'வெளிப்புறச் செயல்பாடுகளுக்கு காற்றின் தரம் மிதமாகவும் பாதுகாப்பாகவும் உள்ளது.';
    return `${profile.city} நகரத்தில் தற்போதைய AQI ${env.aqi}, இது ${env.category} நிலையில் உள்ளது. PM2.5 அளவு ${pm25Part} மைக்ரோகிராம். ${advice}`;
  }
  const advice =
    env.aqi > 200
      ? 'Avoid prolonged outdoor exertion and keep children and elderly family members indoors where air is cleaner.'
      : env.aqi > 100
      ? 'Sensitive individuals should pace prolonged outdoor activity.'
      : 'Conditions are generally suitable for outdoor routines and brief cross-ventilation.';
  return `In ${profile.city}, the current AQI is ${env.aqi} in the ${env.category} category, with PM2.5 at ${pm25Part} micrograms per cubic meter. ${advice}`;
}

export function BreatheBotPage({ profile, env }: BreatheBotPageProps) {
  const { showToast } = useToast();
  const [language, setLanguage] = useState<VoiceLang>('en');
  const [input, setInput] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [messages, setMessages] = useState<BreatheBotMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      timestamp: new Date().toISOString(),
      language: 'en',
      content: `Hello! I am BreatheBot. I have your household context for ${profile.city} (${profile.familyCount} member household, ${profile.primaryTransport} commute). Ask me anything by typing or using your microphone in English, Hindi, or Tamil.`,
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const speechRecSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );
  const speechSynthSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Load available browser TTS voices
  useEffect(() => {
    if (!speechSynthSupported) return;
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [speechSynthSupported]);

  // Clean up speech APIs on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const speakText = (id: string, text: string, lang: VoiceLang) => {
    if (!speechSynthSupported) {
      showToast('Spoken summaries are not supported in this browser.', 'info');
      return;
    }

    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cfg = LANG_CONFIG[lang];
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = cfg.bcp47;

    // Pick best matching browser voice for selected language
    let matchedVoice: SpeechSynthesisVoice | undefined;
    for (const prefix of cfg.voicePrefixes) {
      matchedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(prefix.toLowerCase()));
      if (matchedVoice) break;
    }
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.rate = 0.98;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (textOverride?: string, fromVoice = false) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const activeLang = language;
    const userMsg: BreatheBotMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
      language: activeLang,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setInput('');
    setInterimTranscript('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/breathebot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, content: m.content })),
          profile,
          env: env || { unavailable: true },
          language: activeLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'BreatheBot could not respond right now.');
      }

      const botMsg: BreatheBotMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        content: data.conversationalReply,
        timestamp: new Date().toISOString(),
        language: activeLang,
        structured: data,
      };
      setMessages((prev) => [...prev, botMsg]);

      if (autoSpeak && (fromVoice || speechSynthSupported)) {
        const spokenSummary = data.structuredRecommendation?.recommendedAction
          ? `${data.conversationalReply} ${data.structuredRecommendation.recommendedAction}`
          : data.conversationalReply;
        speakText(botMsg.id, spokenSummary, activeLang);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to reach BreatheBot', 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecCtor =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      showToast('Voice recognition is not supported in this browser. Try Chrome or Edge.', 'info');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      setInterimTranscript('');
      return;
    }

    // Stop any ongoing speech playback before listening
    if (speechSynthSupported && speakingId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
    }

    try {
      const recognition = new (SpeechRecCtor as new () => SpeechRecognitionInstance)();
      recognition.lang = LANG_CONFIG[language].bcp47;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;
      setListening(true);
      setInterimTranscript('');

      let latestTranscript = '';

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const textPart = res[0]?.transcript || '';
          if (res.isFinal) {
            finalText += textPart;
          } else {
            interim += textPart;
          }
        }
        latestTranscript = (finalText || interim).trim();
        setInterimTranscript(interim);
        if (finalText.trim()) {
          setInput('');
          setInterimTranscript('');
          setListening(false);
          void sendMessage(finalText.trim(), true);
        } else if (interim) {
          setInput(interim);
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        setInterimTranscript('');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          showToast('Microphone permission denied. Enable microphone access to ask via voice.', 'error');
        } else if (event.error === 'no-speech') {
          showToast('No speech detected. Tap the microphone and speak clearly.', 'info');
        } else {
          showToast('Voice capture interrupted. You can type or try again.', 'info');
        }
      };

      recognition.onend = () => {
        setListening(false);
        if (latestTranscript && !loading) {
          setInterimTranscript('');
        }
      };

      recognition.start();
    } catch {
      setListening(false);
      showToast('Voice input could not start.', 'error');
    }
  };

  const toggleSpeak = (msg: BreatheBotMessage) => {
    const lang = msg.language || language;
    const spoken = msg.structured?.structuredRecommendation?.recommendedAction
      ? `${msg.content} ${msg.structured.structuredRecommendation.recommendedAction}`
      : msg.content;
    speakText(msg.id, spoken, lang);
  };

  const handleSpeakAirSummary = () => {
    const summaryText = buildSpokenSummaryForEnv(language, profile, env);
    speakText('air-summary-voice', summaryText, language);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-8">
      {/* Left Sidebar: Context + Voice Controls + Suggested Prompts */}
      <aside className="lg:col-span-4 space-y-5">
        <div className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#164E3B] text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#202B27]">BreatheBot</h1>
              <p className="text-xs text-[#5A6B64]">5-Agent Environmental &amp; Voice Assistant</p>
            </div>
          </div>

          <div className="text-xs text-[#5A6B64] space-y-1.5 pt-2 border-t border-[#164E3B]/10">
            <div>
              Location: <strong className="text-[#202B27]">{profile.city}</strong>
            </div>
            <div>
              Live Reading:{' '}
              <strong className="text-[#202B27] font-mono-data">
                {env && !env.unavailable ? `AQI ${env.aqi} (${env.category})` : 'Unavailable'}
              </strong>
            </div>
            <div>
              Household: <strong className="text-[#202B27]">{profile.familyCount} member(s)</strong>
              {profile.hasChildren ? ' · Children' : ''}
              {profile.hasElderly ? ' · Elderly' : ''}
            </div>
          </div>

          {/* Voice Language Switcher & Controls */}
          <div className="pt-3 border-t border-[#164E3B]/10 space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#5A6B64] mb-2">
                Voice &amp; Reply Language
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F5F8F6]">
                {(['en', 'hi', 'ta'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLanguage(code)}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      language === code ? 'bg-[#164E3B] text-white' : 'text-[#5A6B64] hover:text-[#202B27]'
                    }`}
                  >
                    {LANG_CONFIG[code].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#202B27] font-medium">Auto-speak BreatheBot replies</span>
              <button
                type="button"
                role="switch"
                aria-checked={autoSpeak}
                onClick={() => {
                  const next = !autoSpeak;
                  setAutoSpeak(next);
                  if (!next && speechSynthSupported) {
                    window.speechSynthesis.cancel();
                    setSpeakingId(null);
                  }
                }}
                className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                  autoSpeak ? 'bg-[#164E3B] text-white' : 'bg-[#F5F8F6] text-[#5A6B64]'
                }`}
              >
                {autoSpeak ? 'On' : 'Off'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleSpeakAirSummary}
              disabled={!speechSynthSupported}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#B9E4CD]/40 hover:bg-[#B9E4CD]/65 text-[#164E3B] text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {speakingId === 'air-summary-voice' ? (
                <>
                  <VolumeX className="w-4 h-4" />
                  Stop Spoken Summary
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  Speak Today’s Air Summary ({LANG_CONFIG[language].label})
                </>
              )}
            </button>

            <div className="text-[11px] text-[#5A6B64]">
              Speech input: {speechRecSupported ? 'Ready' : 'Browser unsupported'} · Voice output:{' '}
              {speechSynthSupported ? 'Ready' : 'Browser unsupported'}
            </div>
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#202B27]">Suggested Family Questions</h2>
          <div className="flex flex-col gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                disabled={loading}
                className="text-left px-3.5 py-2.5 rounded-xl bg-[#F5F8F6] hover:bg-[#B9E4CD]/35 text-xs font-medium text-[#202B27] transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Conversational Interface */}
      <section className="lg:col-span-8 surface-card rounded-2xl flex flex-col h-[760px]">
        <div className="px-6 py-4 border-b border-[#164E3B]/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#202B27]">Personalized Environmental Guidance</h2>
            <p className="text-xs text-[#5A6B64]">
              Coordinates Air Quality, Family Wellness, Indoor Air, Sustainability &amp; Community Agents
            </p>
          </div>
          <span className="text-xs text-[#5A6B64] hidden sm:inline">Not medical advice</span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-2xl rounded-2xl px-5 py-4 ${
                  msg.role === 'user'
                    ? 'bg-[#164E3B] text-white'
                    : 'bg-[#F5F8F6] text-[#202B27] border border-[#164E3B]/10'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm leading-relaxed whitespace-pre-line">{msg.content}</p>
                  {msg.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => toggleSpeak(msg)}
                      title={speakingId === msg.id ? 'Stop speaking' : 'Listen to spoken summary'}
                      aria-label={speakingId === msg.id ? 'Stop speaking' : 'Listen to spoken summary'}
                      className={`p-1.5 rounded-lg shrink-0 cursor-pointer transition-colors ${
                        speakingId === msg.id
                          ? 'bg-[#164E3B] text-white'
                          : 'hover:bg-white text-[#164E3B]'
                      }`}
                    >
                      {speakingId === msg.id ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  )}
                </div>

                {/* 7-Field Structured Recommendation */}
                {msg.structured && (
                  <div className="mt-4 pt-4 border-t border-[#164E3B]/15 space-y-3">
                    <div className="text-xs text-[#5A6B64]">
                      Agents consulted: {msg.structured.agentsConsulted.join(' · ')}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="bg-white rounded-xl p-3 border border-[#164E3B]/10">
                        <div className="font-semibold text-[#164E3B]">1. Situation</div>
                        <p className="text-[#202B27] mt-1">{msg.structured.structuredRecommendation.situation}</p>
                      </div>
                      <div className="bg-white rounded-xl p-3 border border-[#164E3B]/10">
                        <div className="font-semibold text-[#164E3B]">2. Why It Matters</div>
                        <p className="text-[#202B27] mt-1">{msg.structured.structuredRecommendation.explanation}</p>
                      </div>
                      <div className="bg-white rounded-xl p-3 border border-[#164E3B]/10">
                        <div className="font-semibold text-[#164E3B]">3. Recommended Action</div>
                        <p className="text-[#202B27] mt-1">{msg.structured.structuredRecommendation.recommendedAction}</p>
                      </div>
                      <div className="bg-white rounded-xl p-3 border border-[#164E3B]/10">
                        <div className="font-semibold text-[#164E3B]">4. Expected Benefit</div>
                        <p className="text-[#202B27] mt-1">{msg.structured.structuredRecommendation.expectedBenefit}</p>
                      </div>
                    </div>

                    <div className="bg-white rounded-xl p-3 border border-[#164E3B]/10 text-xs grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <span className="font-semibold text-[#164E3B]">5. Impact: </span>
                        {msg.structured.structuredRecommendation.environmentalImpact}
                      </div>
                      <div>
                        <span className="font-semibold text-[#164E3B]">6. Cost: </span>
                        {msg.structured.structuredRecommendation.cost}
                      </div>
                      <div>
                        <span className="font-semibold text-[#164E3B]">7. Confidence: </span>
                        {msg.structured.structuredRecommendation.confidence}
                      </div>
                    </div>

                    {msg.structured.safetyNotice && (
                      <div className="flex items-start gap-2 text-xs text-[#5A6B64] pt-1">
                        <Shield className="w-3.5 h-3.5 text-[#164E3B] shrink-0 mt-0.5" />
                        <span>{msg.structured.safetyNotice}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="bg-[#F5F8F6] border border-[#164E3B]/10 rounded-2xl px-5 py-4 text-sm text-[#5A6B64]">
                BreatheBot is consulting your local readings and household profile...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Active Voice Listening Status Bar */}
        {listening && (
          <div className="px-5 py-2.5 bg-[#B9E4CD]/35 border-t border-[#164E3B]/15 flex items-center justify-between gap-3 text-xs text-[#164E3B]">
            <span className="font-semibold">
              Listening ({LANG_CONFIG[language].label})…{' '}
              {interimTranscript ? `"${interimTranscript}"` : 'Speak your question clearly'}
            </span>
            <button
              type="button"
              onClick={toggleVoiceInput}
              className="underline underline-offset-4 font-semibold cursor-pointer"
            >
              Stop
            </button>
          </div>
        )}

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-4 border-t border-[#164E3B]/10 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            title={`Voice input (${LANG_CONFIG[language].label})`}
            aria-label={listening ? 'Stop voice input' : `Start voice input in ${LANG_CONFIG[language].label}`}
            className={`p-3 rounded-xl border transition-colors shrink-0 cursor-pointer ${
              listening
                ? 'bg-[#E76F51] text-white border-[#E76F51]'
                : 'border-[#164E3B]/20 text-[#164E3B] hover:bg-[#F5F8F6]'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={LANG_CONFIG[language].placeholder}
            className="flex-1 px-4 py-3 rounded-xl border border-[#164E3B]/20 bg-[#F5F8F6] text-sm focus:outline-none focus:ring-2 focus:ring-[#164E3B]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-[#164E3B] text-white text-sm font-semibold hover:bg-[#123F30] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </section>
    </div>
  );
}
