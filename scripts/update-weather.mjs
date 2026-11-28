import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'data', 'weather.json');

const ALLOWED_WEATHERS = ['rain', 'sunny', 'snow', 'night', 'cloudy'];
const GEMINI_MODEL = 'gemini-3.1-flash-lite';

// Akademia Leona Koźmińskiego, ul. Jagiellońska 57/59, Warszawa
const ALK_WEATHER_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=52.2647&longitude=21.0235&current=temperature_2m,precipitation,rain,snowfall,cloud_cover,weather_code,is_day,wind_speed_10m&timezone=Europe%2FWarsaw';

async function fetchWarsawWeather() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(ALK_WEATHER_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }
    const payload = await res.json();
    return payload.current ?? null;
  } finally {
    clearTimeout(timeout);
  }
}

async function generateWeatherDecision(warsawWeather) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Brak zmiennej środowiskowej GEMINI_API_KEY (ustaw ją w GitHub Secrets).');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const systemInstruction = [
    'Jesteś reżyserem pogody w grze 2D "Kozminski Escape: Polowanie na ECTS" osadzonej na kampusie Akademii Leona Koźmińskiego (ALK) przy ul. Jagiellońskiej w Warszawie.',
    'Na podstawie rzeczywistych danych pogodowych z Warszawy wybierz dokładnie jeden z 5 trybów pogody gry i wygeneruj krótkie opisy po polsku:',
    '- "rain": Deszczowa szaruga, śliska posadzka na Patio ALK (zmniejszone tarcie), padające krople i narzekający profesor.',
    '- "sunny": Złociste promienie słońca, pewny chód studenta i łagodniejszy egzaminator.',
    '- "snow": Prószący śnieg i zimowe zaspy wokół Budynku D.',
    '- "night": Nocne zakuwanie w bibliotece pod osłoną gwiazd.',
    '- "cloudy": Umiarkowana aura i standardowe warunki na kampusie.',
    'Reguły mapowania: snowfall > 0 lub kod śniegu -> "snow"; rain > 0 lub precipitation > 0.2 -> "rain"; is_day === 0 -> "night"; cloud_cover <= 35 -> "sunny"; w przeciwnym razie -> "cloudy".',
    'Wszystkie opisy mają być krótkie i zwięzłe: title (max 36 znaków), summary (1 krótkie zdanie, max 95 znaków), effectLabel (max 48 znaków), professorQuote (1 zabawny cytat profesora ALK w cudzysłowie „...”, max 110 znaków).',
  ].join('\n');

  const weatherSummary = warsawWeather
    ? JSON.stringify({
        temperature_2m: warsawWeather.temperature_2m,
        precipitation: warsawWeather.precipitation,
        rain: warsawWeather.rain,
        snowfall: warsawWeather.snowfall,
        cloud_cover: warsawWeather.cloud_cover,
        weather_code: warsawWeather.weather_code,
        is_day: warsawWeather.is_day,
        wind_speed_10m: warsawWeather.wind_speed_10m,
        time: warsawWeather.time,
      })
    : 'Brak danych telemetrycznych — wybierz najbardziej prawdopodobną pogodę dla Warszawy w dzisiejszej porze roku.';

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: `Aktualne dane pogodowe dla kampusu ALK w Warszawie: ${weatherSummary}. Podejmij decyzję o trybie pogody i wygeneruj JSON.`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          weather: {
            type: Type.STRING,
            enum: ALLOWED_WEATHERS,
            description: 'Jeden z 5 trybów: rain, sunny, snow, night lub cloudy.',
          },
          title: {
            type: Type.STRING,
            description: 'Krótka nazwa pogody po polsku.',
          },
          summary: {
            type: Type.STRING,
            description: 'Jedno krótkie zdanie uzasadniające decyzję Gemini.',
          },
          effectLabel: {
            type: Type.STRING,
            description: 'Zwięzły opis mechaniki gry dla wybranej pogody.',
          },
          professorQuote: {
            type: Type.STRING,
            description: 'Zabawny cytat Prof. Egzaminatora reagujący na pogodę.',
          },
        },
        required: ['weather', 'title', 'summary', 'effectLabel', 'professorQuote'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini zwrócił pustą odpowiedź.');
  }

  const parsed = JSON.parse(rawText);
  if (!ALLOWED_WEATHERS.includes(parsed.weather)) {
    throw new Error(`Nieprawidłowa wartość weather z Gemini: ${String(parsed.weather)}`);
  }

  return {
    weather: parsed.weather,
    title: String(parsed.title || parsed.weather).trim().slice(0, 60),
    summary: String(parsed.summary || '').trim().slice(0, 160),
    effectLabel: String(parsed.effectLabel || '').trim().slice(0, 80),
    professorQuote: String(parsed.professorQuote || '').trim().slice(0, 160),
    model: GEMINI_MODEL,
    location: 'Warszawa · Kampus ALK',
    temperatureC:
      warsawWeather && typeof warsawWeather.temperature_2m === 'number'
        ? Math.round(warsawWeather.temperature_2m * 10) / 10
        : null,
    updatedAt: new Date().toISOString(),
  };
}

async function main() {
  let warsawWeather = null;
  try {
    warsawWeather = await fetchWarsawWeather();
    console.log('Pobrano dane pogodowe z Open-Meteo dla kampusu ALK (Warszawa).');
  } catch (err) {
    console.warn('Nie udało się pobrać danych Open-Meteo, Gemini zdecyduje bez telemetrii:', err.message);
  }

  const decision = await generateWeatherDecision(warsawWeather);

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(decision, null, 2)}\n`, 'utf8');
  console.log(`Zapisano decyzję pogody (${decision.weather}) do data/weather.json przy użyciu ${GEMINI_MODEL}.`);
}

main().catch((err) => {
  console.error('Błąd aktualizacji pogody Gemini:', err.message);
  process.exit(1);
});
