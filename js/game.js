/**
 * KOZMINSKI ESCAPE: POLOWANIE NA ECTS
 * Główny silnik gry (js/game.js)
 * Akademia Leona Koźmińskiego (ALK) w Warszawie
 * Z dynamicznym systemem pogody sterowanym decyzjami Gemini
 */

(function () {
  'use strict';

  // --- Elementy DOM ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // HUD
  const ectsCounterEl = document.getElementById('ects-counter');
  const ectsProgressBarEl = document.getElementById('ects-progress-bar');
  const staminaBarEl = document.getElementById('stamina-bar');
  const staminaStatusEl = document.getElementById('stamina-status-text');
  const campusStatusEl = document.getElementById('campus-status');
  const audioToggleBtn = document.getElementById('btn-audio-toggle');
  const audioIconEl = document.getElementById('audio-icon');
  const pauseToggleBtn = document.getElementById('btn-pause-toggle');
  const pauseIconEl = document.getElementById('pause-icon');

  // Panel Dynamicznej Pogody Gemini
  const weatherIconEl = document.getElementById('weather-icon');
  const weatherTitleEl = document.getElementById('weather-title');
  const weatherSourceEl = document.getElementById('weather-source');
  const weatherEffectEl = document.getElementById('weather-effect');
  const weatherFormEl = document.getElementById('weather-gemini-form');
  const weatherPromptInputEl = document.getElementById('weather-prompt-input');
  const btnGeminiWeatherEl = document.getElementById('btn-gemini-weather');
  const weatherVerdictEl = document.getElementById('weather-verdict');
  const weatherModeButtons = Array.from(document.querySelectorAll('[data-weather-btn]'));
  const zoneWeatherAlertEl = document.getElementById('zone-weather-alert');
  const zoneWeatherIconEl = document.getElementById('zone-weather-icon');
  const zoneWeatherTextEl = document.getElementById('zone-weather-text');

  // Dymek profesora
  const speechBubbleEl = document.getElementById('speech-bubble');
  const professorQuoteEl = document.getElementById('professor-quote');

  // Wskaźnik bonusu
  const buffIndicatorEl = document.getElementById('active-buff-indicator');
  const buffIconEl = document.getElementById('buff-icon');
  const buffNameEl = document.getElementById('buff-name');
  const buffTimerEl = document.getElementById('buff-timer');

  // Modale
  const startModal = document.getElementById('start-modal');
  const gameOverModal = document.getElementById('game-over-modal');
  const victoryModal = document.getElementById('victory-modal');

  // Przyciski modali
  const btnStartGame = document.getElementById('btn-start-game');
  const btnRestartGame = document.getElementById('btn-restart-game');
  const btnVictoryRestart = document.getElementById('btn-victory-restart');

  // Statystyki końcowe
  const failEctsEl = document.getElementById('fail-ects-score');
  const failTimeEl = document.getElementById('fail-time-score');
  const failCoffeesEl = document.getElementById('fail-coffees-score');
  const victoryEctsEl = document.getElementById('victory-ects-score');
  const victoryTimeEl = document.getElementById('victory-time-score');

  // Przyciski dotykowe (#mobile-controls)
  const btnUp = document.getElementById('btn-up');
  const btnDown = document.getElementById('btn-down');
  const btnLeft = document.getElementById('btn-left');
  const btnRight = document.getElementById('btn-right');
  const btnSprint = document.getElementById('btn-sprint');

  // Przycisk Artylerii (odrzut profesora do kąta mapy)
  const btnArtillery = document.getElementById('btn-artillery');
  const artilleryStatusBadge = document.getElementById('artillery-status-badge');
  const btnMobileArtillery = document.getElementById('btn-mobile-artillery');

  let artilleryCooldown = 0;
  const ARTILLERY_COOLDOWN_TIME = 10.0;
  let screenShakeDuration = 0;
  let blastParticles = [];

  // --- Stan Rozgrywki ---
  const TARGET_ECTS = 30;
  let gameState = 'START'; // 'START', 'PLAYING', 'PAUSED', 'GAMEOVER', 'VICTORY'
  let ectsCollected = 0;
  let coffeesDrunk = 0;
  let startTime = 0;
  let elapsedTime = 0;
  let lastFrameTime = performance.now();
  let currentZoneName = 'Kampus Główny · Budynek D';

  // --- System Dynamicznej Pogody Gemini ---
  const WEATHER_PRESETS = {
    rain: {
      id: 'rain',
      icon: '🌧️',
      title: 'Deszcz · Szaruga nad ALK',
      effectLabel: 'Śliskie Patio ALK (niskie tarcie) · Narzekający profesor',
      summary: 'Deszczowa szaruga zmoczyła posadzkę na Patio ALK — uważaj na poślizg!',
      playerSpeedMod: 0.97,
      staminaRegenMod: 0.95,
      staminaDrainMod: 1.0,
      profSpeedMod: 1.02,
      profSightRange: 255,
      quoteInterval: 6.2,
      freezeBonus: 0,
      quotes: [
        "„Co za ulewa! Całe protokoły egzaminacyjne przemokły mi na Patio!”",
        "„Ślisko jak na wykładzie z pochodnych, a pan jeszcze biega po deszczu!”",
        "„Znowu zapomniałem parasola z Budynku D! Wszystko przez tę sesję!”",
        "„Panie Kowalski, na mokrym Patio nie wyhamuje pan przed poprawką!”",
        "„Taka szaruga, a w Dziekanacie kolejka pod sam dach!”"
      ]
    },
    sunny: {
      id: 'sunny',
      icon: '☀️',
      title: 'Słońce · Złota Godzina',
      effectLabel: 'Pewny chód (+14% prędkości) · Łagodniejszy egzaminator',
      summary: 'Złociste promienie dodają energii studentom i łagodzą nastrój egzaminatora.',
      playerSpeedMod: 1.14,
      staminaRegenMod: 1.25,
      staminaDrainMod: 0.92,
      profSpeedMod: 0.84,
      profSightRange: 205,
      quoteInterval: 10.5,
      freezeBonus: 0.65,
      quotes: [
        "„Piękna pogoda na Patio... może dziś postawię chociaż trójkę na szynach.”",
        "„Słońce grzeje nad Jagiellońską, aż szkoda oblać dziś cały rocznik!”",
        "„Widzę pewny krok! W taką pogodę nawet mikroekonomia wydaje się prostsza.”",
        "„Chwileczkę, zdejmę marynarkę... ale indeks i tak proszę pokazać!”",
        "„Ładny dzień na obronę punktów ECTS, panie kolego!”"
      ]
    },
    snow: {
      id: 'snow',
      icon: '❄️',
      title: 'Śnieg · Zimowa Sesja',
      effectLabel: 'Prószący śnieg · Zaspy wokół Budynku D spowalniają krok',
      summary: 'Zimowe zaspy wokół Budynku D utrudniają ucieczkę, a śnieg zasypuje kampus.',
      playerSpeedMod: 0.98,
      staminaRegenMod: 1.0,
      staminaDrainMod: 0.9,
      profSpeedMod: 0.94,
      profSightRange: 245,
      quoteInterval: 8.2,
      freezeBonus: 0.25,
      quotes: [
        "„Zaspy pod Budynkiem D sięgają po kolana, a pan bez czapki po ECTS-y?!”",
        "„Sesja zimowa w pełni! Nawet w Katedrze Finansów zamarzła kawa!”",
        "„Ostrożnie przy Budynku D, tam zaspy spowalniają lepiej niż trudne kolokwium!”",
        "„Śnieg sypie, indeks pusty — klasyczny styczeń na Koźmińskim!”",
        "„Proszę otrzepać buty przed wejściem do Sali D-101!”"
      ]
    },
    night: {
      id: 'night',
      icon: '🌙',
      title: 'Noc · Zakuwanie w Bibliotece',
      effectLabel: 'Gwiaździsta noc · +60% regeneracji staminy w Bibliotece',
      summary: 'Pod osłoną gwiazd lampki w Bibliotece ALK dodają sił do nocnego zakuwania.',
      playerSpeedMod: 1.0,
      staminaRegenMod: 1.0,
      staminaDrainMod: 0.95,
      profSpeedMod: 0.96,
      profSightRange: 225,
      quoteInterval: 8.8,
      freezeBonus: 0.2,
      quotes: [
        "„Która godzina?! Nocne zakuwanie w Bibliotece nie zwalnia z terminów!”",
        "„Pod gwiazdami nad Patio łatwiej się schować, ale znajdę pana po notatkach!”",
        "„Światło w Budynku C jeszcze się pali? Ktoś tu nadrabia zaległości przed świtem!”",
        "„Północ minęła, a pan wciąż poluje na brakujące punkty ECTS!”",
        "„W Bibliotece ALK cisza nocna, proszę biegać na palcach!”"
      ]
    },
    cloudy: {
      id: 'cloudy',
      icon: '☁️',
      title: 'Zachmurzenie · Standard ALK',
      effectLabel: 'Umiarkowana aura · Standardowe warunki na kampusie',
      summary: 'Umiarkowana aura nad kampusem — klasyczne zasady polowania na ECTS.',
      playerSpeedMod: 1.0,
      staminaRegenMod: 1.0,
      staminaDrainMod: 1.0,
      profSpeedMod: 1.0,
      profSightRange: 260,
      quoteInterval: 8.5,
      freezeBonus: 0,
      quotes: [
        "„Panie Kowalski! Termin oddania eseju minął wczoraj o północy!”",
        "„Czy pan myśli, że zaliczy pan Finanse Behawioralne bieganiem po Patio?!”",
        "„W Dziekanacie już drukują dla pana protokół wrześniowy!”",
        "„Proszę się natychmiast zatrzymać, Egzamin z Mikroekonomii nie poczeka!”",
        "„Gdzie jest pańska analiza SWOT i bibliografia w formacie APA?!”",
        "„Widzę pana za automatem z kawą w Budynku D!”",
        "„Brak obecności na wykładzie oznacza zerówkę!”",
        "„Kolego, punkty ECTS same się nie obronią!”"
      ]
    }
  };

  let currentWeather = 'cloudy';
  let userPickedWeatherManually = false;
  let isFetchingWeather = false;

  // Cząsteczki i efekty pogodowe Canvas
  let raindrops = [];
  let rainSplashes = [];
  let snowflakes = [];
  let snowFootprints = [];
  let sunMotes = [];
  let nightStars = [];
  let cloudShadows = [];
  let skidParticles = [];

  // Zimowe zaspy wokół Budynku D (widoczne i aktywne w trybie 'snow')
  const buildingDSnowdrifts = [
    { x: 32, y: 26, rx: 46, ry: 20 },
    { x: 148, y: 24, rx: 56, ry: 18 },
    { x: 238, y: 52, rx: 32, ry: 34 },
    { x: 26, y: 122, rx: 28, ry: 44 },
    { x: 108, y: 102, rx: 42, ry: 22 },
    { x: 224, y: 175, rx: 38, ry: 24 },
    { x: 64, y: 224, rx: 52, ry: 24 },
    { x: 168, y: 232, rx: 48, ry: 22 }
  ];

  function initWeatherParticles() {
    raindrops = [];
    for (let i = 0; i < 115; i++) {
      raindrops.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        len: 10 + Math.random() * 10,
        speed: 440 + Math.random() * 200,
        alpha: 0.25 + Math.random() * 0.45
      });
    }

    snowflakes = [];
    for (let i = 0; i < 95; i++) {
      snowflakes.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 1.4 + Math.random() * 2.6,
        speedY: 26 + Math.random() * 44,
        swayAmp: 12 + Math.random() * 20,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.5
      });
    }

    sunMotes = [];
    for (let i = 0; i < 34; i++) {
      sunMotes.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 1.5 + Math.random() * 2.4,
        vx: -8 - Math.random() * 14,
        vy: 8 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2
      });
    }

    nightStars = [];
    for (let i = 0; i < 65; i++) {
      nightStars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 0.8 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 1.5 + Math.random() * 2.5
      });
    }

    cloudShadows = [
      { x: 80, y: 120, rx: 140, ry: 65, speed: 12 },
      { x: 420, y: 260, rx: 170, ry: 75, speed: 9 },
      { x: 680, y: 410, rx: 150, ry: 68, speed: 14 },
      { x: 240, y: 460, rx: 130, ry: 55, speed: 10 }
    ];

    rainSplashes = [];
    snowFootprints = [];
    skidParticles = [];
  }

  function applyWeather(weatherId, meta = {}) {
    const preset = WEATHER_PRESETS[weatherId] || WEATHER_PRESETS.cloudy;
    const prevWeather = currentWeather;
    currentWeather = preset.id;

    // Transformacja interfejsu przez atrybut data-weather na body
    document.body.setAttribute('data-weather', currentWeather);

    if (weatherIconEl) weatherIconEl.textContent = preset.icon;
    if (weatherTitleEl) weatherTitleEl.textContent = meta.title || preset.title;
    if (weatherSourceEl) weatherSourceEl.textContent = meta.source || 'Standardowa aura';
    if (weatherEffectEl) weatherEffectEl.textContent = meta.effectLabel || preset.effectLabel;

    if (weatherVerdictEl) {
      weatherVerdictEl.classList.remove('is-error');
      const summaryText = meta.summary || preset.summary;
      weatherVerdictEl.textContent = meta.source === 'Decyzja Gemini'
        ? `Gemini: ${summaryText}`
        : summaryText;
    }

    weatherModeButtons.forEach((btn) => {
      const isMatch = btn.getAttribute('data-weather-btn') === currentWeather;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });

    if (meta.professorQuote) {
      triggerProfessorQuote(meta.professorQuote, false);
    } else if (prevWeather !== currentWeather && gameState === 'PLAYING') {
      const q = preset.quotes[Math.floor(Math.random() * preset.quotes.length)];
      triggerProfessorQuote(q, false);
    }

    if (prevWeather !== currentWeather && window.SoundSystem && !meta.silent) {
      window.SoundSystem.play('weather');
    }

    updateZoneWeatherAlert();
  }

  async function loadStaticDailyWeather(options = {}) {
    try {
      const response = await fetch('./data/weather.json', { cache: 'no-store' });
      if (!response.ok) return false;
      const data = await response.json();
      if (!data || !data.weather || !WEATHER_PRESETS[data.weather]) return false;

      const tempPart = typeof data.temperatureC === 'number' ? ` · ${data.temperatureC}°C` : '';
      const sourceLabel = data.updatedAt ? `Gemini 12:00${tempPart}` : 'Decyzja Gemini';

      applyWeather(data.weather, {
        source: sourceLabel,
        title: data.title,
        summary: data.summary,
        effectLabel: data.effectLabel,
        professorQuote: options.announceQuote ? data.professorQuote : '',
        silent: Boolean(options.silent)
      });

      if (options.staticNotice && weatherVerdictEl) {
        weatherVerdictEl.classList.remove('is-error');
        weatherVerdictEl.textContent = `GitHub Pages (aktualizacja 12:00): ${data.summary || WEATHER_PRESETS[data.weather].summary}`;
      }
      return true;
    } catch {
      return false;
    }
  }

  async function requestGeminiWeather(customPrompt = '') {
    if (isFetchingWeather) return;
    isFetchingWeather = true;

    const btnLabel = btnGeminiWeatherEl ? btnGeminiWeatherEl.querySelector('.gemini-btn-label') : null;
    if (btnGeminiWeatherEl) btnGeminiWeatherEl.disabled = true;
    if (btnLabel) btnLabel.textContent = 'Gemini decyduje...';
    if (weatherVerdictEl) {
      weatherVerdictEl.classList.remove('is-error');
      weatherVerdictEl.textContent = 'Gemini analizuje sytuację na kampusie ALK...';
    }

    try {
      const response = await fetch('/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: customPrompt,
          currentWeather,
          ects: ectsCollected,
          zone: currentZoneName
        })
      });

      // Na statycznym GitHub Pages brak endpointu /api/weather (404/405) — wczytaj codzienny plik data/weather.json z GitHub Actions
      if (response.status === 404 || response.status === 405) {
        const loaded = await loadStaticDailyWeather({ announceQuote: true, staticNotice: true });
        if (loaded) return;
        throw new Error('Brak pliku data/weather.json z codzienną pogodą Gemini.');
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Błąd połączenia z serwerem Gemini.');
      }

      if (!data.weather || !WEATHER_PRESETS[data.weather]) {
        throw new Error('Gemini zwrócił nieznany tryb pogody.');
      }

      applyWeather(data.weather, {
        source: 'Decyzja Gemini',
        title: data.title,
        summary: data.summary,
        effectLabel: data.effectLabel,
        professorQuote: data.professorQuote
      });

      if (weatherPromptInputEl && customPrompt) {
        weatherPromptInputEl.value = '';
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Nie udało się pobrać decyzji Gemini.';
      if (weatherVerdictEl) {
        weatherVerdictEl.classList.add('is-error');
        weatherVerdictEl.textContent = errMsg;
      }
    } finally {
      isFetchingWeather = false;
      if (btnGeminiWeatherEl) btnGeminiWeatherEl.disabled = false;
      if (btnLabel) btnLabel.textContent = 'Decyzja Gemini';
    }
  }

  // Sterowanie
  const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false
  };

  let quoteTimer = 0;
  let quoteDisplayTime = 0;

  // Strefy Kampusu ALK
  const zones = [
    { id: 'buildingD', name: "Budynek D · Katedra Finansów", x: 0, y: 0, w: 260, h: 260, color: "#0d1b33" },
    { id: 'buildingA', name: "Budynek A · Aula Główna", x: 540, y: 0, w: 260, h: 260, color: "#10213d" },
    { id: 'patio', name: "Zielone Patio ALK", x: 260, y: 140, w: 280, h: 260, color: "#063022" },
    { id: 'library', name: "Budynek C · Biblioteka i Dziekanat", x: 0, y: 280, w: 260, h: 260, color: "#0f1d38" },
    { id: 'bistro', name: "Kawiarnia & Bistro Koźmiński", x: 540, y: 280, w: 260, h: 260, color: "#25180d" }
  ];

  function isInZone(entity, zoneId) {
    const z = zones.find(item => item.id === zoneId);
    if (!z) return false;
    return entity.x >= z.x && entity.x <= z.x + z.w && entity.y >= z.y && entity.y <= z.y + z.h;
  }

  // Ściany i Przeszkody w Kampusie (kolizje)
  const obstacles = [
    // Budynek D: meble katedry
    { x: 50, y: 50, w: 50, h: 35, label: "Katedra ALK" },
    { x: 150, y: 120, w: 40, h: 60, label: "Sala D-101" },
    // Budynek A: aula
    { x: 610, y: 60, w: 70, h: 35, label: "Rektorat" },
    { x: 690, y: 140, w: 45, h: 50, label: "Gabloty ALK" },
    // Zielone Patio: donice z roślinnością
    { x: 310, y: 190, w: 45, h: 35, label: "Patio ALK" },
    { x: 445, y: 190, w: 45, h: 35, label: "Patio ALK" },
    { x: 375, y: 310, w: 50, h: 35, label: "Ławka Patio" },
    // Budynek C: regały
    { x: 60, y: 350, w: 60, h: 45, label: "Biblioteka" },
    { x: 160, y: 420, w: 45, h: 50, label: "Dziekanat" },
    // Bistro ALK: kawiarnia
    { x: 600, y: 360, w: 50, h: 45, label: "Lada Bistro" },
    { x: 700, y: 410, w: 45, h: 45, label: "Stoliki Bistro" }
  ];

  // Gracz (Student)
  const player = {
    x: 400,
    y: 270,
    vx: 0,
    vy: 0,
    radius: 14,
    baseSpeed: 3.2,
    sprintSpeed: 5.6,
    stamina: 100,
    maxStamina: 100,
    staminaDrain: 28,
    staminaRegen: 20,
    isExhausted: false,
    speedBuffDuration: 0,
    shieldBuffDuration: 0,
    direction: { x: 0, y: 1 },
    footprintTimer: 0
  };

  // Egzaminator (Profesor)
  const professor = {
    x: 670,
    y: 90,
    radius: 15,
    speed: 2.3,
    baseSpeed: 2.3,
    alertSpeed: 3.6,
    isChasing: false,
    direction: { x: -1, y: 0 },
    patrolTarget: { x: 120, y: 220 },
    patrolTimer: 0,
    freezeDuration: 0,
    stepCycle: 0
  };

  // Przedmioty do zebrania
  let items = [];

  function spawnItems() {
    items = [];
    for (let i = 0; i < 14; i++) {
      spawnItem('ECTS');
    }
    for (let i = 0; i < 3; i++) {
      spawnItem('COFFEE');
    }
    for (let i = 0; i < 2; i++) {
      spawnItem('SHIELD');
    }
  }

  function spawnItem(type) {
    let valid = false;
    let x = 0, y = 0;
    let tries = 0;

    while (!valid && tries < 100) {
      tries++;
      x = 35 + Math.random() * (canvas.width - 70);
      y = 35 + Math.random() * (canvas.height - 70);

      const collidesObstacle = obstacles.some(obs =>
        x > obs.x - 18 && x < obs.x + obs.w + 18 &&
        y > obs.y - 18 && y < obs.y + obs.h + 18
      );

      const tooClose = items.some(item => {
        const dx = item.x - x;
        const dy = item.y - y;
        return Math.sqrt(dx * dx + dy * dy) < 32;
      });

      if (!collidesObstacle && !tooClose) {
        valid = true;
      }
    }

    if (valid) {
      items.push({
        x: x,
        y: y,
        radius: type === 'ECTS' ? 10 : 12,
        type: type,
        pulseOffset: Math.random() * Math.PI * 2
      });
    }
  }

  // --- Zarządzanie stanem i modalami ---
  function showModal(modal) {
    [startModal, gameOverModal, victoryModal].forEach(m => m.classList.add('hidden'));
    if (modal) {
      modal.classList.remove('hidden');
    }
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  function triggerProfessorQuote(text, allowFreeze = true) {
    const preset = WEATHER_PRESETS[currentWeather] || WEATHER_PRESETS.cloudy;
    const pool = preset.quotes;
    const quote = text || pool[Math.floor(Math.random() * pool.length)];
    professorQuoteEl.textContent = quote;
    speechBubbleEl.classList.remove('hidden-dialogue');
    quoteDisplayTime = 4.4;

    // Po trudnym pytaniu profesor na moment zamiera (cyber-freeze)
    if (allowFreeze && Math.random() < 0.45 && gameState === 'PLAYING') {
      professor.freezeDuration = 1.8 + (preset.freezeBonus || 0);
      if (window.SoundSystem) window.SoundSystem.play('freeze');
    }
  }

  function updateZoneWeatherAlert() {
    if (!zoneWeatherAlertEl || !zoneWeatherIconEl || !zoneWeatherTextEl) return;

    let icon = '';
    let message = '';

    if (currentWeather === 'rain' && isInZone(player, 'patio')) {
      icon = '🌧️';
      message = 'Śliska posadzka Patio · Niskie tarcie';
    } else if (currentWeather === 'snow' && isInZone(player, 'buildingD')) {
      icon = '❄️';
      message = 'Zimowe zaspy przy Budynku D · Wolniejszy krok';
    } else if (currentWeather === 'night' && isInZone(player, 'library')) {
      icon = '🌙';
      message = 'Nocne zakuwanie · +60% regeneracji staminy';
    } else if (currentWeather === 'sunny') {
      icon = '☀️';
      message = 'Pewny chód · Łagodniejszy egzaminator';
    }

    if (message) {
      zoneWeatherIconEl.textContent = icon;
      zoneWeatherTextEl.textContent = message;
      zoneWeatherAlertEl.classList.remove('hidden');
    } else {
      zoneWeatherAlertEl.classList.add('hidden');
    }
  }

  function startGame() {
    gameState = 'PLAYING';
    ectsCollected = 0;
    coffeesDrunk = 0;
    ectsCounterEl.textContent = '0';
    ectsProgressBarEl.style.width = '0%';
    startTime = performance.now();
    elapsedTime = 0;

    // Reset gracza
    player.x = 400;
    player.y = 270;
    player.vx = 0;
    player.vy = 0;
    player.stamina = player.maxStamina;
    player.isExhausted = false;
    player.speedBuffDuration = 0;
    player.shieldBuffDuration = 0;

    // Reset profesora na otwartej przestrzeni
    professor.x = 670;
    professor.y = 90;
    professor.speed = professor.baseSpeed;
    professor.isChasing = false;
    professor.freezeDuration = 0;
    professor.patrolTarget = { x: 120, y: 220 };

    freePositionIfNeeded(professor);
    spawnItems();

    // Reset Artylerii
    artilleryCooldown = 0;
    screenShakeDuration = 0;
    blastParticles = [];
    snowFootprints = [];
    skidParticles = [];

    if (artilleryStatusBadge) {
      artilleryStatusBadge.textContent = 'GOTOWA';
      artilleryStatusBadge.classList.add('ready');
    }
    if (btnArtillery) {
      btnArtillery.classList.remove('on-cooldown');
      btnArtillery.disabled = false;
    }
    if (btnMobileArtillery) {
      btnMobileArtillery.classList.remove('on-cooldown');
      btnMobileArtillery.disabled = false;
    }

    showModal(null);
    triggerProfessorQuote("„Rozpoczynamy kolokwium z Zasad Ekonomii! Nikomu nie pozwolę uciec!”", false);
    updateZoneWeatherAlert();

    if (window.SoundSystem) {
      window.SoundSystem.init();
    }

    // Jeśli gracz nie ustawił pogody ręcznie przed startem, poproś Gemini o pierwszą dynamiczną aurę
    if (!userPickedWeatherManually) {
      requestGeminiWeather('');
    }
  }

  function gameOver() {
    gameState = 'GAMEOVER';
    failEctsEl.textContent = ectsCollected;
    failTimeEl.textContent = formatTime(elapsedTime);
    failCoffeesEl.textContent = coffeesDrunk;
    showModal(gameOverModal);

    if (window.SoundSystem) {
      window.SoundSystem.play('hit');
    }
  }

  function victory() {
    gameState = 'VICTORY';
    victoryEctsEl.textContent = TARGET_ECTS;
    victoryTimeEl.textContent = formatTime(elapsedTime);
    showModal(victoryModal);

    if (window.SoundSystem) {
      window.SoundSystem.play('win');
    }
  }

  // --- Zdarzenia panelu pogody Gemini ---
  if (weatherFormEl) {
    weatherFormEl.addEventListener('submit', (e) => {
      e.preventDefault();
      userPickedWeatherManually = true;
      const promptText = weatherPromptInputEl ? weatherPromptInputEl.value.trim() : '';
      if (weatherPromptInputEl) weatherPromptInputEl.blur();
      requestGeminiWeather(promptText);
    });
  }

  weatherModeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-weather-btn');
      if (!mode || !WEATHER_PRESETS[mode]) return;
      userPickedWeatherManually = true;
      applyWeather(mode, { source: 'Wybór ręczny' });
    });
  });

  // --- Obsługa Sterowania Klawiaturą ---
  function isTypingInField(event) {
    const t = event.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  }

  window.addEventListener('keydown', (e) => {
    if (isTypingInField(e)) return;

    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') keys.sprint = true;

    if (e.code === 'KeyR') fireArtillery();
    if (e.code === 'KeyM') toggleAudio();
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  });

  window.addEventListener('keyup', (e) => {
    if (isTypingInField(e)) return;

    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') keys.sprint = false;
  });

  // Tworzenie cząsteczek eksplozji retro
  function createBlast(x, y) {
    const colors = ['#f2a900', '#ffc740', '#ef4444', '#f8fafc', '#dc2626'];
    for (let i = 0; i < 22; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.8 + Math.random() * 4.5;
      blastParticles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.5 + Math.random() * 0.35,
        maxLife: 0.85
      });
    }
  }

  // Funkcja Artylerii - odrzuca wykładowcę w najdalszy kąt mapy
  function fireArtillery() {
    if (gameState !== 'PLAYING' || artilleryCooldown > 0) return;

    const corners = [
      { x: 45, y: 135, name: "Narożnik Budynku D" },
      { x: 745, y: 55, name: "Narożnik Auli Głównej" },
      { x: 50, y: 490, name: "Narożnik Dziekanatu" },
      { x: 745, y: 490, name: "Narożnik Bistro ALK" }
    ];

    let farthestCorner = corners[0];
    let maxDist = -1;
    for (const c of corners) {
      const d = Math.hypot(player.x - c.x, player.y - c.y);
      if (d > maxDist) {
        maxDist = d;
        farthestCorner = c;
      }
    }

    const oldX = professor.x;
    const oldY = professor.y;

    professor.x = farthestCorner.x;
    professor.y = farthestCorner.y;
    professor.direction = { x: 0, y: 0 };
    professor.patrolTarget = { x: canvas.width / 2, y: canvas.height / 2 };
    freePositionIfNeeded(professor);

    professor.freezeDuration = 2.4;
    professor.isChasing = false;

    screenShakeDuration = 0.45;
    createBlast(oldX, oldY);
    createBlast(farthestCorner.x, farthestCorner.y);

    if (window.SoundSystem) {
      window.SoundSystem.play('artillery');
    }

    const artilleryQuotes = [
      "„Co to za nalot?! Kto zatwierdził manewr artyleryjski w Budynku D?!”",
      "„Znowu remont w Dziekanacie?! Zostałem odrzucony na drugi koniec kampusu!”",
      "„Zarządzenie Rektora: Natychmiastowa dyslokacja do kąta sali!”",
      "„Panie Kowalski! Użycie artylerii na kolokwium jest niezgodne z regulaminem ALK!”",
      "„Ewakuacja do narożnika! Zabezpieczyć protokoły egzaminacyjne!”"
    ];
    triggerProfessorQuote(artilleryQuotes[Math.floor(Math.random() * artilleryQuotes.length)], false);

    artilleryCooldown = ARTILLERY_COOLDOWN_TIME;
  }

  // --- Obsługa Przycisków Dotykowych (#mobile-controls) ---
  function bindTouchBtn(element, keyName) {
    if (!element) return;
    const startHandler = (e) => {
      e.preventDefault();
      keys[keyName] = true;
      element.classList.add('active');
    };
    const endHandler = (e) => {
      e.preventDefault();
      keys[keyName] = false;
      element.classList.remove('active');
    };

    element.addEventListener('pointerdown', startHandler);
    element.addEventListener('pointerup', endHandler);
    element.addEventListener('pointercancel', endHandler);
    element.addEventListener('pointerleave', endHandler);
  }

  bindTouchBtn(btnUp, 'up');
  bindTouchBtn(btnDown, 'down');
  bindTouchBtn(btnLeft, 'left');
  bindTouchBtn(btnRight, 'right');
  bindTouchBtn(btnSprint, 'sprint');

  if (btnArtillery) {
    btnArtillery.addEventListener('click', fireArtillery);
  }
  if (btnMobileArtillery) {
    btnMobileArtillery.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      fireArtillery();
    });
  }

  function toggleAudio() {
    if (window.SoundSystem) {
      const isMuted = window.SoundSystem.toggleMute();
      audioIconEl.textContent = isMuted ? '🔇' : '🔊';
      audioToggleBtn.title = isMuted ? "Włącz dźwięk (M)" : "Wycisz dźwięk (M)";
    }
  }
  audioToggleBtn.addEventListener('click', toggleAudio);

  function togglePause() {
    if (gameState === 'PLAYING') {
      gameState = 'PAUSED';
      pauseIconEl.textContent = '▶';
    } else if (gameState === 'PAUSED') {
      gameState = 'PLAYING';
      pauseIconEl.textContent = '⏸';
      lastFrameTime = performance.now();
    }
  }
  pauseToggleBtn.addEventListener('click', togglePause);

  btnStartGame.addEventListener('click', startGame);
  btnRestartGame.addEventListener('click', startGame);
  btnVictoryRestart.addEventListener('click', startGame);

  // --- Kolizje prostokąt - okrąg ---
  function checkCircleRectCollision(cx, cy, cr, rx, ry, rw, rh) {
    const testX = Math.max(rx, Math.min(cx, rx + rw));
    const testY = Math.max(ry, Math.min(cy, ry + rh));
    const distX = cx - testX;
    const distY = cy - testY;
    return (distX * distX + distY * distY) < (cr * cr);
  }

  function isPositionBlocked(x, y, radius) {
    if (x - radius < 10 || x + radius > canvas.width - 10 ||
        y - radius < 10 || y + radius > canvas.height - 10) {
      return true;
    }
    for (const obs of obstacles) {
      if (checkCircleRectCollision(x, y, radius, obs.x, obs.y, obs.w, obs.h)) {
        return true;
      }
    }
    return false;
  }

  function freePositionIfNeeded(entity) {
    if (!isPositionBlocked(entity.x, entity.y, entity.radius)) return;
    for (let r = 5; r <= 80; r += 5) {
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
        const nx = entity.x + Math.cos(angle) * r;
        const ny = entity.y + Math.sin(angle) * r;
        if (!isPositionBlocked(nx, ny, entity.radius)) {
          entity.x = nx;
          entity.y = ny;
          return;
        }
      }
    }
  }

  // --- Aktualizacja Cząsteczek Pogodowych (działa również w podglądzie przed startem) ---
  function updateWeatherEffects(dt) {
    const nowSec = performance.now() * 0.001;

    if (currentWeather === 'rain') {
      for (const d of raindrops) {
        d.x -= d.speed * 0.24 * dt;
        d.y += d.speed * dt;
        if (d.y > canvas.height + 15 || d.x < -15) {
          // Czasem twórz plusk na Patio ALK
          if (Math.random() < 0.22 && rainSplashes.length < 24) {
            rainSplashes.push({
              x: 265 + Math.random() * 270,
              y: 145 + Math.random() * 250,
              r: 2,
              maxR: 9 + Math.random() * 6,
              alpha: 0.65
            });
          }
          d.x = Math.random() * (canvas.width + 120);
          d.y = -12 - Math.random() * 40;
        }
      }
      for (let i = rainSplashes.length - 1; i >= 0; i--) {
        const s = rainSplashes[i];
        s.r += 26 * dt;
        s.alpha -= 1.6 * dt;
        if (s.alpha <= 0 || s.r >= s.maxR) {
          rainSplashes.splice(i, 1);
        }
      }
    } else if (currentWeather === 'snow') {
      for (const f of snowflakes) {
        f.y += f.speedY * dt;
        f.x += Math.sin(nowSec * 1.4 + f.swayPhase) * f.swayAmp * dt;
        if (f.y > canvas.height + 6) {
          f.y = -6;
          f.x = Math.random() * canvas.width;
        }
        if (f.x < -6) f.x = canvas.width + 6;
        if (f.x > canvas.width + 6) f.x = -6;
      }
    } else if (currentWeather === 'sunny') {
      for (const m of sunMotes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x < -10) m.x = canvas.width + 10;
        if (m.y > canvas.height + 10) m.y = -10;
      }
    } else if (currentWeather === 'cloudy') {
      for (const c of cloudShadows) {
        c.x += c.speed * dt;
        if (c.x - c.rx > canvas.width + 40) {
          c.x = -c.rx - 40;
        }
      }
    }

    // Zanikanie śladów poślizgu i kroków na śniegu
    for (let i = skidParticles.length - 1; i >= 0; i--) {
      const p = skidParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) skidParticles.splice(i, 1);
    }

    for (let i = snowFootprints.length - 1; i >= 0; i--) {
      snowFootprints[i].life -= dt;
      if (snowFootprints[i].life <= 0) snowFootprints.splice(i, 1);
    }
  }

  // --- Aktualizacja Fizyki & Logiki Gry ---
  function update(dt) {
    updateWeatherEffects(dt);

    if (gameState !== 'PLAYING') return;

    const weatherPreset = WEATHER_PRESETS[currentWeather] || WEATHER_PRESETS.cloudy;
    elapsedTime = (performance.now() - startTime) / 1000;

    // 0. Obsługa cooldownu Artylerii i wstrząsu ekranu
    if (artilleryCooldown > 0) {
      artilleryCooldown -= dt;
      if (artilleryCooldown <= 0) {
        artilleryCooldown = 0;
        if (artilleryStatusBadge) {
          artilleryStatusBadge.textContent = 'GOTOWA';
          artilleryStatusBadge.classList.add('ready');
        }
        if (btnArtillery) {
          btnArtillery.classList.remove('on-cooldown');
          btnArtillery.disabled = false;
        }
        if (btnMobileArtillery) {
          btnMobileArtillery.classList.remove('on-cooldown');
          btnMobileArtillery.disabled = false;
        }
      } else {
        if (artilleryStatusBadge) {
          artilleryStatusBadge.textContent = `${Math.ceil(artilleryCooldown)}s`;
          artilleryStatusBadge.classList.remove('ready');
        }
        if (btnArtillery) {
          btnArtillery.classList.add('on-cooldown');
          btnArtillery.disabled = true;
        }
        if (btnMobileArtillery) {
          btnMobileArtillery.classList.add('on-cooldown');
          btnMobileArtillery.disabled = true;
        }
      }
    } else {
      if (artilleryStatusBadge && !artilleryStatusBadge.classList.contains('ready')) {
        artilleryStatusBadge.textContent = 'GOTOWA';
        artilleryStatusBadge.classList.add('ready');
      }
    }

    if (screenShakeDuration > 0) {
      screenShakeDuration -= dt;
    }

    for (let i = blastParticles.length - 1; i >= 0; i--) {
      const p = blastParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= dt;
      if (p.life <= 0) {
        blastParticles.splice(i, 1);
      }
    }

    // 1. Dymek z wypowiedziami profesora (dopasowany do pogody)
    if (quoteDisplayTime > 0) {
      quoteDisplayTime -= dt;
      if (quoteDisplayTime <= 0) {
        speechBubbleEl.classList.add('hidden-dialogue');
      }
    }
    quoteTimer += dt;
    if (quoteTimer > weatherPreset.quoteInterval) {
      quoteTimer = 0;
      triggerProfessorQuote();
    }

    // 2. Obsługa staminy i sprintu gracza (uwzględnia słońce oraz noc w bibliotece)
    const isSprintKey = keys.sprint;
    const isMoving = keys.up || keys.down || keys.left || keys.right;
    const inLibrary = isInZone(player, 'library');
    const inPatio = isInZone(player, 'patio');
    const inBuildingD = isInZone(player, 'buildingD');

    let regenMultiplier = weatherPreset.staminaRegenMod;
    if (currentWeather === 'night' && inLibrary) {
      regenMultiplier *= 1.6;
    }

    let isSprinting = false;
    if (isSprintKey && isMoving && player.stamina > 0 && !player.isExhausted) {
      isSprinting = true;
      player.stamina -= player.staminaDrain * weatherPreset.staminaDrainMod * dt;
      if (player.stamina <= 0) {
        player.stamina = 0;
        player.isExhausted = true;
      }
    } else {
      player.stamina += player.staminaRegen * regenMultiplier * dt;
      if (player.stamina >= player.maxStamina) {
        player.stamina = player.maxStamina;
        player.isExhausted = false;
      } else if (player.stamina > 25) {
        player.isExhausted = false;
      }
    }

    const staminaPercent = (player.stamina / player.maxStamina) * 100;
    staminaBarEl.style.width = `${staminaPercent}%`;
    if (player.isExhausted) {
      staminaBarEl.classList.add('exhausted');
      staminaStatusEl.textContent = 'WYCZERPANY!';
      staminaStatusEl.style.color = '#ef4444';
    } else {
      staminaBarEl.classList.remove('exhausted');
      staminaStatusEl.textContent = isSprinting ? 'SPRINTUJESZ!' : 'GOTOWY (SHIFT)';
      staminaStatusEl.style.color = isSprinting ? '#ffc740' : '#10b981';
    }

    // 3. Obsługa buffów gracza
    let speedMultiplier = weatherPreset.playerSpeedMod;
    if (currentWeather === 'snow' && inBuildingD) {
      // Zimowe zaspy wokół Budynku D spowalniają studenta
      speedMultiplier *= 0.72;
    } else if (currentWeather === 'night' && inLibrary) {
      // Nocne zakuwanie w bibliotece daje lekką koncentrację
      speedMultiplier *= 1.08;
    }

    if (player.speedBuffDuration > 0) {
      player.speedBuffDuration -= dt;
      speedMultiplier *= 1.55;
    }
    if (player.shieldBuffDuration > 0) {
      player.shieldBuffDuration -= dt;
    }

    if (player.speedBuffDuration > 0) {
      buffIndicatorEl.classList.remove('hidden');
      buffIconEl.textContent = '☕';
      buffNameEl.textContent = 'Espresso ALK (+55% prędkości)';
      buffTimerEl.textContent = `${Math.ceil(player.speedBuffDuration)}s`;
    } else if (player.shieldBuffDuration > 0) {
      buffIndicatorEl.classList.remove('hidden');
      buffIconEl.textContent = '🪪';
      buffNameEl.textContent = 'Legitymacja ALK (Nietykalność)';
      buffTimerEl.textContent = `${Math.ceil(player.shieldBuffDuration)}s`;
    } else {
      buffIndicatorEl.classList.add('hidden');
    }

    // 4. Ruch Gracza (Studenta) — ze śliskim tarciem na Patio podczas deszczu
    let moveX = 0;
    let moveY = 0;
    if (keys.up) moveY -= 1;
    if (keys.down) moveY += 1;
    if (keys.left) moveX -= 1;
    if (keys.right) moveX += 1;

    if (moveX !== 0 && moveY !== 0) {
      moveX *= 0.7071;
      moveY *= 0.7071;
    }

    const desiredSpeed = (isSprinting ? player.sprintSpeed : player.baseSpeed) * speedMultiplier;
    const isSlipperyPatio = currentWeather === 'rain' && inPatio;

    if (isSlipperyPatio) {
      // Zmniejszone tarcie na śliskiej posadzce Patio ALK (bezwładność i poślizg)
      const accel = 0.095;
      const friction = 0.945;
      if (moveX !== 0 || moveY !== 0) {
        player.vx += (moveX * desiredSpeed - player.vx) * accel;
        player.vy += (moveY * desiredSpeed - player.vy) * accel;
      } else {
        player.vx *= friction;
        player.vy *= friction;
        if (Math.hypot(player.vx, player.vy) < 0.08) {
          player.vx = 0;
          player.vy = 0;
        }
      }

      // Kropelki poślizgu przy szybkim ruchu na mokrym Patio
      if (Math.hypot(player.vx, player.vy) > 1.4 && Math.random() < 0.35 && skidParticles.length < 30) {
        skidParticles.push({
          x: player.x + (Math.random() - 0.5) * 8,
          y: player.y + 8,
          vx: -player.vx * 8 + (Math.random() - 0.5) * 18,
          vy: -player.vy * 8 + (Math.random() - 0.5) * 18,
          life: 0.32,
          maxLife: 0.32
        });
      }
    } else {
      // Standardowa przyczepność i pewny krok
      player.vx = moveX * desiredSpeed;
      player.vy = moveY * desiredSpeed;
    }

    if (moveX !== 0 || moveY !== 0) {
      player.direction.x = moveX;
      player.direction.y = moveY;
    }

    const targetX = player.x + player.vx;
    const targetY = player.y + player.vy;

    if (!isPositionBlocked(targetX, player.y, player.radius)) {
      player.x = targetX;
    } else {
      player.vx = 0;
    }

    if (!isPositionBlocked(player.x, targetY, player.radius)) {
      player.y = targetY;
    } else {
      player.vy = 0;
    }

    // Ślady butów w zaspach śnieżnych wokół Budynku D
    if (currentWeather === 'snow' && inBuildingD && Math.hypot(player.vx, player.vy) > 0.6) {
      player.footprintTimer += dt;
      if (player.footprintTimer > 0.16 && snowFootprints.length < 28) {
        player.footprintTimer = 0;
        snowFootprints.push({
          x: player.x + (Math.random() - 0.5) * 6,
          y: player.y + 9,
          life: 2.2,
          maxLife: 2.2
        });
      }
    }

    // 5. Aktualizacja strefy kampusu w HUD i alertu strefowego pogody
    for (const z of zones) {
      if (player.x >= z.x && player.x <= z.x + z.w && player.y >= z.y && player.y <= z.y + z.h) {
        currentZoneName = z.name;
        campusStatusEl.textContent = z.name;
        break;
      }
    }
    updateZoneWeatherAlert();

    // 6. RUCH I SZTUCZNA INTELIGENCJA PROFESORA (EGZAMINATORA)
    if (professor.freezeDuration > 0) {
      professor.freezeDuration -= dt;
    } else {
      const distToPlayer = Math.hypot(player.x - professor.x, player.y - professor.y);
      const profInBuildingD = isInZone(professor, 'buildingD');
      let profWeatherMult = weatherPreset.profSpeedMod;
      if (currentWeather === 'snow' && profInBuildingD) {
        profWeatherMult *= 0.78;
      }

      if (player.shieldBuffDuration > 0) {
        professor.isChasing = false;
        professor.speed = professor.baseSpeed * 0.75 * profWeatherMult;
      } else if (distToPlayer < weatherPreset.profSightRange) {
        professor.isChasing = true;
        professor.speed = professor.alertSpeed * profWeatherMult;
      } else {
        professor.isChasing = false;
        professor.speed = professor.baseSpeed * profWeatherMult;
      }

      let chaseTargetX = player.x;
      let chaseTargetY = player.y;

      if (!professor.isChasing) {
        professor.patrolTimer += dt;
        const distToPatrol = Math.hypot(professor.patrolTarget.x - professor.x, professor.patrolTarget.y - professor.y);

        if (distToPatrol < 40 || professor.patrolTimer > 7.0) {
          professor.patrolTimer = 0;
          const patrolSpots = [
            { x: 120, y: 100 },
            { x: 670, y: 100 },
            { x: 400, y: 160 },
            { x: 400, y: 380 },
            { x: 130, y: 460 },
            { x: 670, y: 460 }
          ];
          professor.patrolTarget = patrolSpots[Math.floor(Math.random() * patrolSpots.length)];
        }

        chaseTargetX = professor.patrolTarget.x;
        chaseTargetY = professor.patrolTarget.y;
      }

      const baseAngle = Math.atan2(chaseTargetY - professor.y, chaseTargetX - professor.x);
      const angleOffsets = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, Math.PI / 2, -Math.PI / 2];
      let moved = false;

      for (const offset of angleOffsets) {
        const testAngle = baseAngle + offset;
        const stepDist = professor.speed;
        const nextX = professor.x + Math.cos(testAngle) * stepDist;
        const nextY = professor.y + Math.sin(testAngle) * stepDist;

        if (!isPositionBlocked(nextX, nextY, professor.radius)) {
          professor.x = nextX;
          professor.y = nextY;
          professor.direction.x = Math.cos(testAngle);
          professor.direction.y = Math.sin(testAngle);
          moved = true;
          break;
        }
      }

      if (!moved) {
        freePositionIfNeeded(professor);
      }

      professor.stepCycle += dt * 8;
    }

    // 7. Sprawdzenie złapania studenta przez Profesora
    const currentDist = Math.hypot(player.x - professor.x, player.y - professor.y);
    if (currentDist < player.radius + professor.radius) {
      if (player.shieldBuffDuration <= 0 && professor.freezeDuration <= 0) {
        gameOver();
        return;
      }
    }

    // 8. Zbieranie przedmiotów
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const dist = Math.hypot(player.x - item.x, player.y - item.y);

      if (dist < player.radius + item.radius) {
        if (item.type === 'ECTS') {
          ectsCollected++;
          ectsCounterEl.textContent = ectsCollected;
          const pct = Math.min(100, (ectsCollected / TARGET_ECTS) * 100);
          ectsProgressBarEl.style.width = `${pct}%`;

          if (window.SoundSystem) window.SoundSystem.play('ects');

          if (ectsCollected >= TARGET_ECTS) {
            victory();
            return;
          }
          spawnItem('ECTS');
        } else if (item.type === 'COFFEE') {
          coffeesDrunk++;
          player.speedBuffDuration = 6.0;
          player.stamina = player.maxStamina;

          if (window.SoundSystem) window.SoundSystem.play('coffee');
          triggerProfessorQuote("„Kawa nie pomoże panu napisać kolokwium szybciej!”");
          setTimeout(() => spawnItem('COFFEE'), 11000);
        } else if (item.type === 'SHIELD') {
          player.shieldBuffDuration = 5.0;

          if (window.SoundSystem) window.SoundSystem.play('shield');
          triggerProfessorQuote("„Legitymacja ważna, ale niech pan uważa na frekwencję!”");
          setTimeout(() => spawnItem('SHIELD'), 15000);
        }

        items.splice(i, 1);
      }
    }
  }

  // --- Pomocnicze funkcje renderowania pogody na Canvasie ---
  function getZoneFillColor(zone) {
    if (currentWeather === 'sunny') {
      if (zone.id === 'patio') return '#0a4731';
      if (zone.id === 'bistro') return '#342211';
      return '#132645';
    }
    if (currentWeather === 'rain') {
      if (zone.id === 'patio') return '#082c32';
      return '#0a1829';
    }
    if (currentWeather === 'snow') {
      if (zone.id === 'buildingD') return '#19324d';
      if (zone.id === 'patio') return '#0f3638';
      return '#0e1f38';
    }
    if (currentWeather === 'night') {
      if (zone.id === 'library') return '#16203e';
      if (zone.id === 'patio') return '#041a18';
      return '#060c1c';
    }
    return zone.color;
  }

  function renderWeatherGroundLayer(timeNow) {
    // 1. Mokra, połyskująca posadzka Patio w trybie deszczu
    if (currentWeather === 'rain') {
      ctx.save();
      const grad = ctx.createLinearGradient(260, 140, 540, 400);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
      grad.addColorStop(0.5, 'rgba(186, 230, 253, 0.12)');
      grad.addColorStop(1, 'rgba(14, 116, 144, 0.22)');
      ctx.fillStyle = grad;
      ctx.fillRect(260, 140, 280, 260);

      // Rozchodzące się kręgi kropel na Patio
      for (const s of rainSplashes) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(186, 230, 253, ${Math.max(0, s.alpha)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Zimowe zaspy wokół Budynku D w trybie śniegu
    if (currentWeather === 'snow') {
      ctx.save();
      // Śnieżna poświata na strefie Budynku D
      ctx.fillStyle = 'rgba(224, 242, 254, 0.12)';
      ctx.fillRect(0, 0, 260, 260);

      // Rysowanie zasp śnieżnych wokół Budynku D
      for (const d of buildingDSnowdrifts) {
        // Cień zaspy
        ctx.beginPath();
        ctx.ellipse(d.x + 2, d.y + 4, d.rx, d.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(14, 42, 71, 0.45)';
        ctx.fill();

        // Główna zaspa śnieżna
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.58)';
        ctx.fill();

        // Jasny szczyt zaspy
        ctx.beginPath();
        ctx.ellipse(d.x - d.rx * 0.15, d.y - d.ry * 0.2, d.rx * 0.65, d.ry * 0.55, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
        ctx.fill();
      }

      // Ślady butów na śniegu w Budynku D
      for (const fp of snowFootprints) {
        const a = Math.max(0, (fp.life / fp.maxLife) * 0.55);
        ctx.fillStyle = `rgba(15, 23, 42, ${a})`;
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y, 4, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Ciepła lampka nocnego zakuwania w Bibliotece ALK (Budynek C)
    if (currentWeather === 'night') {
      ctx.save();
      const pulse = 0.92 + Math.sin(timeNow * 0.7) * 0.08;
      const libGrad = ctx.createRadialGradient(130, 410, 18, 130, 410, 175 * pulse);
      libGrad.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
      libGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.14)');
      libGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = libGrad;
      ctx.fillRect(0, 270, 290, 270);
      ctx.restore();
    }

    // 4. Rozpryski poślizgu na mokrym Patio
    if (skidParticles.length > 0) {
      ctx.save();
      for (const p of skidParticles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function renderWeatherAtmosphereLayer(timeNow) {
    if (currentWeather === 'rain') {
      ctx.save();
      ctx.fillStyle = 'rgba(7, 22, 38, 0.18)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.lineWidth = 1.25;
      for (const d of raindrops) {
        ctx.strokeStyle = `rgba(186, 230, 253, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.25, d.y + d.len);
        ctx.stroke();
      }
      ctx.restore();
    } else if (currentWeather === 'sunny') {
      ctx.save();
      // Złociste promienie słońca z prawego górnego rogu
      const sunGrad = ctx.createRadialGradient(canvas.width - 30, -20, 20, canvas.width - 60, 40, 560);
      sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.30)');
      sunGrad.addColorStop(0.45, 'rgba(250, 204, 21, 0.10)');
      sunGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Diagonalne smugi światła
      ctx.fillStyle = 'rgba(254, 240, 138, 0.055)';
      for (let i = 0; i < 3; i++) {
        const shift = Math.sin(timeNow * 0.4 + i) * 18;
        ctx.beginPath();
        ctx.moveTo(520 + i * 110 + shift, 0);
        ctx.lineTo(590 + i * 110 + shift, 0);
        ctx.lineTo(310 + i * 110 + shift, canvas.height);
        ctx.lineTo(220 + i * 110 + shift, canvas.height);
        ctx.closePath();
        ctx.fill();
      }

      // Złote pyłki w słońcu
      for (const m of sunMotes) {
        const a = 0.25 + (Math.sin(timeNow * 1.6 + m.phase) + 1) * 0.25;
        ctx.fillStyle = `rgba(254, 240, 138, ${a})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (currentWeather === 'snow') {
      ctx.save();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.06)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (const f of snowflakes) {
        ctx.fillStyle = `rgba(240, 249, 255, ${f.alpha})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (currentWeather === 'night') {
      ctx.save();
      // Nocna zasłona z łuną wokół studenta i ciepłej Biblioteki
      ctx.fillStyle = 'rgba(3, 6, 20, 0.46)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Delikatna latarka/aura wokół studenta
      const playerGlow = ctx.createRadialGradient(player.x, player.y, 8, player.x, player.y, 125);
      playerGlow.addColorStop(0, 'rgba(254, 243, 199, 0.22)');
      playerGlow.addColorStop(0.6, 'rgba(129, 140, 248, 0.08)');
      playerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = playerGlow;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 125, 0, Math.PI * 2);
      ctx.fill();

      // Czerwona poświata czujnego profesora w nocy
      if (professor.isChasing) {
        const profGlow = ctx.createRadialGradient(professor.x, professor.y, 6, professor.x, professor.y, 95);
        profGlow.addColorStop(0, 'rgba(239, 68, 68, 0.28)');
        profGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = profGlow;
        ctx.beginPath();
        ctx.arc(professor.x, professor.y, 95, 0, Math.PI * 2);
        ctx.fill();
      }

      // Migoczące gwiazdy nad kampusem (z pominięciem jasnego wnętrza biblioteki)
      for (const st of nightStars) {
        if (st.x < 250 && st.y > 290) continue;
        const twinkle = 0.25 + (Math.sin(timeNow * st.speed + st.phase) + 1) * 0.37;
        ctx.fillStyle = `rgba(224, 231, 255, ${twinkle})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (currentWeather === 'cloudy') {
      ctx.save();
      for (const c of cloudShadows) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.11)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // --- Renderowanie Świata Gry (Canvas 2D) ---
  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    if (screenShakeDuration > 0) {
      const shakeMag = Math.min(10, screenShakeDuration * 16);
      const sx = (Math.random() - 0.5) * shakeMag;
      const sy = (Math.random() - 0.5) * shakeMag;
      ctx.translate(sx, sy);
    }

    const timeNow = performance.now() * 0.0035;

    // 1. Tło Kampusu - Poszczególne Budynki i Strefy
    for (const z of zones) {
      ctx.fillStyle = getZoneFillColor(z);
      ctx.fillRect(z.x, z.y, z.w, z.h);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
      ctx.lineWidth = 1;
      ctx.strokeRect(z.x, z.y, z.w, z.h);

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = currentWeather === 'night' && z.id === 'library'
        ? "rgba(253, 224, 71, 0.55)"
        : "rgba(255, 255, 255, 0.18)";
      ctx.font = "bold 11px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(z.name.toUpperCase(), z.x + 14, z.y + 24);
    }

    // 2. Zielone Patio ALK - Trawa i Centralna Strefa
    ctx.fillStyle = currentWeather === 'sunny'
      ? "rgba(16, 185, 129, 0.28)"
      : currentWeather === 'snow'
        ? "rgba(186, 230, 253, 0.14)"
        : "rgba(16, 185, 129, 0.18)";
    ctx.fillRect(260, 140, 280, 260);

    // Efekty pogodowe na podłożu (śliskie Patio, zaspy Budynku D, lampa Biblioteki)
    renderWeatherGroundLayer(timeNow);

    // Herb / Fontanna w centrum Patio
    ctx.beginPath();
    ctx.arc(400, 270, 28, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 34, 68, 0.78)";
    ctx.fill();
    ctx.strokeStyle = currentWeather === 'snow' ? "#bae6fd" : currentWeather === 'rain' ? "#38bdf8" : "#f2a900";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = currentWeather === 'snow' ? "#e0f2fe" : "#ffc740";
    ctx.font = "bold 13px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ALK", 400, 270);

    // 3. Przeszkody Kampusu (Biurka, Stoły, Donice Patio)
    for (const obs of obstacles) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.fillRect(obs.x + 4, obs.y + 4, obs.w, obs.h);

      ctx.fillStyle = currentWeather === 'night' ? "#061124" : "#001a33";
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Czapki śniegu na przeszkodach w trybie śniegu
      if (currentWeather === 'snow') {
        ctx.fillStyle = "rgba(240, 249, 255, 0.75)";
        ctx.fillRect(obs.x, obs.y, obs.w, 6);
      }

      ctx.strokeStyle = currentWeather === 'snow'
        ? "#bae6fd"
        : obs.label.includes("Patio") ? "#10b981" : "rgba(242, 169, 0, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      ctx.font = "9px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2 + (currentWeather === 'snow' ? 2 : 0));
    }

    // 4. Przedmioty do zebrania (ECTS, Kawa, Legitymacja)
    for (const item of items) {
      const pulse = Math.sin(timeNow + item.pulseOffset) * 2.2;
      const r = item.radius + pulse;

      ctx.beginPath();
      ctx.arc(item.x, item.y, r + (currentWeather === 'night' ? 8 : 5), 0, Math.PI * 2);
      if (item.type === 'ECTS') {
        ctx.fillStyle = currentWeather === 'night' ? "rgba(250, 204, 21, 0.45)" : "rgba(242, 169, 0, 0.3)";
      } else if (item.type === 'COFFEE') {
        ctx.fillStyle = "rgba(245, 158, 11, 0.38)";
      } else {
        ctx.fillStyle = "rgba(56, 189, 248, 0.4)";
      }
      ctx.fill();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `${Math.floor(r * 1.55)}px sans-serif`;
      let icon = "📜";
      if (item.type === 'COFFEE') icon = "☕";
      if (item.type === 'SHIELD') icon = "🪪";
      ctx.fillText(icon, item.x, item.y);
    }

    // 5. Rysowanie Profesora (Egzaminatora)
    ctx.beginPath();
    ctx.ellipse(professor.x, professor.y + 12, professor.radius, professor.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fill();

    if (professor.isChasing) {
      const sightR = (WEATHER_PRESETS[currentWeather] || WEATHER_PRESETS.cloudy).profSightRange;
      ctx.beginPath();
      ctx.arc(professor.x, professor.y, sightR - 20, 0, Math.PI * 2);
      ctx.strokeStyle = currentWeather === 'sunny' ? "rgba(250, 204, 21, 0.2)" : "rgba(220, 38, 38, 0.22)";
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (professor.freezeDuration > 0) {
      ctx.beginPath();
      ctx.arc(professor.x, professor.y, professor.radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
      ctx.fill();

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 13px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("❄️ FREEZE", professor.x, professor.y - 25);
    }

    ctx.beginPath();
    ctx.arc(professor.x, professor.y, professor.radius, 0, Math.PI * 2);
    ctx.fillStyle = professor.isChasing ? "#dc2626" : "#002244";
    ctx.fill();
    ctx.strokeStyle = currentWeather === 'sunny' ? "#fde047" : "#f2a900";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = "16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("👨‍🏫", professor.x, professor.y - 1);

    // Czerwona teczka z poprawkami
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(professor.x + 8, professor.y + 3, 9, 6);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.strokeRect(professor.x + 8, professor.y + 3, 9, 6);

    if (professor.isChasing && professor.freezeDuration <= 0) {
      ctx.fillStyle = currentWeather === 'rain' ? "#7dd3fc" : "#ef4444";
      ctx.font = "bold 16px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(currentWeather === 'rain' ? "☔!" : "!", professor.x, professor.y - 24);
    }

    // 6. Rysowanie Gracza (Studenta)
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 11, player.radius, player.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fill();

    if (player.shieldBuffDuration > 0) {
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius + 8, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fillStyle = player.speedBuffDuration > 0 ? "#f2a900" : "#004b87";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = "15px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🧑‍🎓", player.x, player.y - 1);

    // 7. Rysowanie cząsteczek eksplozji Artylerii
    for (const p of blastParticles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Atmosferyczna warstwa pogody (krople deszczu, płatki śniegu, promienie słońca, noc i gwiazdy, chmury)
    renderWeatherAtmosphereLayer(timeNow);

    ctx.restore();

    // Ekran pauzy
    if (gameState === 'PAUSED') {
      ctx.fillStyle = "rgba(10, 17, 40, 0.75)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#ffc740";
      ctx.font = "bold 26px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PAUZA", canvas.width / 2, canvas.height / 2 - 12);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "13px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("Wciśnij P lub ESC aby kontynuować", canvas.width / 2, canvas.height / 2 + 20);
    }
  }

  // --- Główna Pętla Gry ---
  function gameLoop(currentTimestamp) {
    const dt = Math.min((currentTimestamp - lastFrameTime) / 1000, 0.1);
    lastFrameTime = currentTimestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
  }

  // Inicjalizacja początkowa (najpierw próba wczytania codziennej decyzji z data/weather.json dla GitHub Pages)
  initWeatherParticles();
  spawnItems();
  applyWeather('cloudy', { source: 'Standardowa aura', silent: true });
  loadStaticDailyWeather({ silent: true });
  requestAnimationFrame(gameLoop);
})();
