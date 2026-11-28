import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_WEATHERS = ['rain', 'sunny', 'snow', 'night', 'cloudy'] as const;
type WeatherMode = (typeof ALLOWED_WEATHERS)[number];

interface WeatherDecision {
  weather: WeatherMode;
  title: string;
  summary: string;
  effectLabel: string;
  professorQuote: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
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

function isAllowedWeather(value: unknown): value is WeatherMode {
  return typeof value === 'string' && (ALLOWED_WEATHERS as readonly string[]).includes(value);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '16kb' }));

  app.post('/api/weather', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 240) : '';
      const rawZone = typeof body.zone === 'string' ? body.zone.trim().slice(0, 80) : 'Kampus Główny ALK';
      const currentWeather = isAllowedWeather(body.currentWeather) ? body.currentWeather : 'cloudy';
      const rawEcts = Number(body.ects);
      const ects = Number.isFinite(rawEcts) ? Math.max(0, Math.min(30, Math.round(rawEcts))) : 0;

      const ai = getGeminiClient();

      const systemInstruction = [
        'Jesteś mistrzem gry i reżyserem pogody w grze 2D "Kozminski Escape: Polowanie na ECTS" osadzonej na kampusie Akademii Leona Koźmińskiego (ALK) przy ul. Jagiellońskiej w Warszawie.',
        'Twoim zadaniem jest podjęcie decyzji o jednym z 5 trybów pogody/aury i zwrócenie krótkiego, klimatycznego opisu po polsku.',
        'Dostępne wartości pola "weather" (WYŁĄCZNIE jedna z tych 5):',
        '- "rain": Deszczowa szaruga, śliska posadzka na Patio ALK (zmniejszone tarcie), padające krople i narzekający profesor.',
        '- "sunny": Złociste promienie słońca, pewny chód studenta i łagodniejszy egzaminator.',
        '- "snow": Prószący śnieg i zimowe zaspy wokół Budynku D.',
        '- "night": Nocne zakuwanie w bibliotece pod osłoną gwiazd.',
        '- "cloudy": Umiarkowana aura i standardowe warunki na kampusie.',
        'Zasady:',
        '1. Jeśli gracz opisał sytuację lub nastrój, dopasuj pogodę dokładnie do opisu.',
        '2. Jeśli gracz nie podał opisu, wybierz ciekawy stan pogody dopasowany do etapu gry (ECTS i strefy kampusu), starając się zmienić aurę względem obecnej.',
        '3. Pola tekstowe mają być krótkie i czytelne w HUD gry: title (max 36 znaków), summary (1 krótkie zdanie, max 95 znaków), effectLabel (max 48 znaków), professorQuote (1 zabawny cytat profesora ALK w cudzysłowie „...”, max 110 znaków).',
      ].join('\n');

      const userContent = rawPrompt
        ? `Opis gracza: "${rawPrompt}". Obecna strefa: ${rawZone}. Zebrane ECTS: ${ects}/30. Poprzednia pogoda: ${currentWeather}. Wybierz najlepszy stan pogody.`
        : `Brak ręcznego opisu gracza. Obecna strefa: ${rawZone}. Zebrane ECTS: ${ects}/30. Poprzednia pogoda: ${currentWeather}. Losowy kontekst czasu: ${new Date().toISOString()}. Zdecyduj o nowej dynamicznej pogodzie na kampusie ALK (preferuj zmianę względem "${currentWeather}").`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userContent,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weather: {
                type: Type.STRING,
                enum: ['rain', 'sunny', 'snow', 'night', 'cloudy'],
                description: 'Wybrany stan pogody: rain, sunny, snow, night lub cloudy.',
              },
              title: {
                type: Type.STRING,
                description: 'Krótka nazwa aury po polsku (np. Deszczowa szaruga na Patio).',
              },
              summary: {
                type: Type.STRING,
                description: 'Jedno krótkie zdanie uzasadniające decyzję Gemini dla kampusu ALK.',
              },
              effectLabel: {
                type: Type.STRING,
                description: 'Zwięzły opis efektu w grze (np. Śliskie Patio · Zmniejszone tarcie).',
              },
              professorQuote: {
                type: Type.STRING,
                description: 'Krótka, humorystyczna wypowiedź Prof. Egzaminatora reagująca na tę pogodę.',
              },
            },
            required: ['weather', 'title', 'summary', 'effectLabel', 'professorQuote'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini zwrócił pustą odpowiedź. Spróbuj ponownie.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Partial<WeatherDecision>;
      if (!isAllowedWeather(parsed.weather)) {
        res.status(502).json({ error: 'Nieprawidłowy stan pogody w odpowiedzi Gemini.' });
        return;
      }

      const decision: WeatherDecision = {
        weather: parsed.weather,
        title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 60) : parsed.weather,
        summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim().slice(0, 160) : '',
        effectLabel: typeof parsed.effectLabel === 'string' && parsed.effectLabel.trim() ? parsed.effectLabel.trim().slice(0, 80) : '',
        professorQuote: typeof parsed.professorQuote === 'string' && parsed.professorQuote.trim() ? parsed.professorQuote.trim().slice(0, 160) : '',
      };

      res.json(decision);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Nieznany błąd serwera';
      if (message === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'Brak skonfigurowanego klucza GEMINI_API_KEY po stronie serwera. Ustaw klucz w Settings > Secrets.',
        });
        return;
      }
      console.error('[API /api/weather] Gemini error:', err);
      res.status(502).json({
        error: 'Nie udało się pobrać decyzji pogodowej z Gemini. Spróbuj ponownie za chwilę.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use('/css', express.static(path.join(__dirname, 'css')));
    app.use('/js', express.static(path.join(__dirname, 'js')));
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kozminski Escape server running on http://localhost:${PORT}`);
  });
}

startServer();
