(() => {
  'use strict';

  const STORAGE_KEY_PREFIX = 'rimreach_active_session_v1';
  let clerkInstance = null;
  let currentUserId = null;
  let userButtonMounted = false;
  let signInMounted = false;

  function getStorageKey() {
    return currentUserId ? `${STORAGE_KEY_PREFIX}_${currentUserId}` : STORAGE_KEY_PREFIX;
  }

  const EFFORT_META = {
    soft: { label: 'Soft', cls: 'effort-soft' },
    controlled: { label: 'Controlled', cls: 'effort-controlled' },
    high: { label: 'High', cls: 'effort-high' },
    max: { label: 'Max Effort', cls: 'effort-max' }
  };

  const MUSCLE_LABELS = {
    quads: 'Quads',
    glutes: 'Glutes',
    hamstrings: 'Hamstrings',
    calves: 'Calves',
    tibialis: 'Shins',
    ankles: 'Ankles',
    hipFlexors: 'Hip Flexors',
    adductors: 'Adductors',
    core: 'Core',
    lowerBack: 'Lower Back',
    upperBack: 'Upper Back',
    shoulders: 'Shoulders',
    chest: 'Chest'
  };

  const EQUIPMENT_SHORT_LABELS = {
    'weighted-vest': 'Weighted Vest',
    'resistance-band': 'Resistance Band',
    'dumbbells': 'Dumbbells',
    'plyo-box': 'Plyo Box / Bench',
    'basketball': 'Ball & Rim',
    'pullup-bar': 'Pull-up Bar',
    'weight-plates': 'Plate / KB'
  };

  const EQUIPMENT_CATEGORY_LABELS = {
    load: 'Load',
    band: 'Band',
    surface: 'Surface',
    court: 'Court',
    other: 'Other'
  };

  const VEST_PRESETS = [
    { id: 'domyos-6-10', label: 'Domyos 6–10 kg', baseKg: 6, plateKg: 1, plateCount: 4 },
    { id: 'domyos-5', label: '5 kg fixed', baseKg: 5, plateKg: 0, plateCount: 0 },
    { id: 'adj-10', label: '10 kg (1 kg plates)', baseKg: 0, plateKg: 1, plateCount: 10 },
    { id: 'custom', label: 'Custom', baseKg: null, plateKg: null, plateCount: null }
  ];

  const BAND_LEVEL_OPTIONS = [
    { value: 'light', label: 'Light' },
    { value: 'medium', label: 'Medium' },
    { value: 'heavy', label: 'Heavy (Spanish Squats)' },
    { value: 'extra-heavy', label: 'Extra Heavy' }
  ];

  const BOX_HEIGHT_OPTIONS = [
    { value: 'low', label: 'Low (12–16" / 30–40 cm)' },
    { value: 'medium', label: 'Medium (18–20" / 45–50 cm)' },
    { value: 'high', label: 'High (24"+ / 60+ cm)' }
  ];

  const COURT_ITEM_OPTIONS = [
    { value: 'ball', label: 'Basketball' },
    { value: 'rim-10ft', label: '10ft / 3.05m Rim' },
    { value: 'rim-adjustable', label: 'Adjustable Rim' }
  ];

  let eqDialogMode = 'add'; // 'add' | 'edit'
  let eqDialogItemId = null;

  function renderEquipmentConfigChips(item) {
    const cfg = item.config || {};
    switch (item.configType) {
      case 'vest': {
        const steps = computeWeightSteps(cfg);
        if (steps.length === 0) return '';
        return `<div class="equipment-weights" aria-label="Available weights">
          ${steps.map(kg => `<span class="weight-chip">${formatWeight(kg)}</span>`).join('')}
        </div>`;
      }
      case 'bands': {
        const map = { light: 'Light', medium: 'Medium', heavy: 'Heavy', 'extra-heavy': 'Extra Heavy' };
        const levels = Array.isArray(cfg.levels) ? cfg.levels : [];
        return levels.length > 0
          ? `<div class="equipment-weights">${levels.map(l => `<span class="weight-chip">${escapeHtml(map[l] || l)}</span>`).join('')}</div>`
          : '';
      }
      case 'dumbbells': {
        const styleLbl = cfg.style === 'fixed' ? 'Fixed pair' : 'Adjustable';
        const maxLbl = Number.isFinite(Number(cfg.maxKg)) ? `up to ${formatWeight(cfg.maxKg)}` : '';
        return `<div class="equipment-weights">
          <span class="weight-chip">${escapeHtml(styleLbl)}${maxLbl ? ` · ${escapeHtml(maxLbl)}` : ''}</span>
        </div>`;
      }
      case 'box': {
        const map = { low: 'Low 12–16"', medium: 'Medium 18–20"', high: 'High 24"+' };
        const heights = Array.isArray(cfg.heights) ? cfg.heights : [];
        return heights.length > 0
          ? `<div class="equipment-weights">${heights.map(h => `<span class="weight-chip">${escapeHtml(map[h] || h)}</span>`).join('')}</div>`
          : '';
      }
      case 'court': {
        const map = { ball: 'Basketball', 'rim-10ft': '10ft Rim', 'rim-adjustable': 'Adjustable Rim' };
        const items = Array.isArray(cfg.items) ? cfg.items : [];
        return items.length > 0
          ? `<div class="equipment-weights">${items.map(i => `<span class="weight-chip">${escapeHtml(map[i] || i)}</span>`).join('')}</div>`
          : '';
      }
      case 'bar': {
        const loc = cfg.location === 'gym-park' ? 'Gym / Park bar' : 'Home bar';
        return `<div class="equipment-weights"><span class="weight-chip">${escapeHtml(loc)}</span></div>`;
      }
      case 'plates': {
        return Number.isFinite(Number(cfg.maxKg))
          ? `<div class="equipment-weights"><span class="weight-chip">Up to ${formatWeight(cfg.maxKg)}</span></div>`
          : '';
      }
      default:
        return '';
    }
  }

  const CM_PER_INCH = 2.54;
  const LB_PER_KG = 2.2046226218;

  function getUnitSystem() {
    return appState?.athleteProfile?.unitSystem === 'metric' ? 'metric' : 'imperial';
  }

  function isMetric() {
    return getUnitSystem() === 'metric';
  }

  function inchesToCm(inches, decimals = 1) {
    return Number((Number(inches) * CM_PER_INCH).toFixed(decimals));
  }

  function cmToInches(cm) {
    return Number((Number(cm) / CM_PER_INCH).toFixed(2));
  }

  function kgToLb(kg, decimals = 1) {
    return Number((Number(kg) * LB_PER_KG).toFixed(decimals));
  }

  function lbToKg(lb) {
    return Number((Number(lb) / LB_PER_KG).toFixed(2));
  }

  function formatLength(inches, { decimals = 1 } = {}) {
    if (isMetric()) {
      return `${inchesToCm(inches, decimals)} cm`;
    }
    return `${Number(Number(inches).toFixed(decimals))}"`;
  }

  function formatFeetInches(inches) {
    const totalIn = Math.round(Number(inches));
    const ft = Math.floor(totalIn / 12);
    const rem = totalIn % 12;
    return `${ft}'${rem}"`;
  }

  function formatWeight(kg) {
    if (isMetric()) {
      return `${Number(Number(kg).toFixed(1))} kg`;
    }
    return `${kgToLb(kg, 1)} lb`;
  }

  function computeWeightSteps(config) {
    if (!config || !Number.isFinite(Number(config.baseKg))) return [];
    const base = Math.max(0, Number(config.baseKg));
    const plate = Math.max(0, Number(config.plateKg) || 0);
    const count = Math.max(0, Math.round(Number(config.plateCount) || 0));
    const steps = [];
    for (let i = 0; i <= count; i++) {
      steps.push(Number((base + i * plate).toFixed(2)));
    }
    return [...new Set(steps)];
  }

  const ICONS = {
    play: '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>',
    pause: '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>',
    youtube: '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>',
    timer: '<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="10" y1="2" x2="14" y2="2"></line><circle cx="12" cy="14" r="8"></circle><line x1="12" y1="14" x2="15.5" y2="11"></line></svg>',
    edit: '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"></path></svg>',
    info: '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>',
    trash: '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path></svg>',
    flame: '<svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M12 2c.4 3.4-2.2 5.4-2.2 8.2 0 1.4 1 2.4 2.2 2.4 1.6 0 2.6-1.5 2.4-3.4 2.3 1.4 3.6 3.7 3.6 6.2A6 6 0 0 1 6 15.4C6 10.6 9.8 6.4 12 2z"/></svg>',
    restClock: '<svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4"></path><circle cx="12" cy="14" r="8"></circle><path d="M12 10v4l2.5 1.5"></path></svg>',
    close: '<svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
    gear: '<svg aria-hidden="true" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5l11 11"></path><path d="M21 21l-1-1"></path><path d="M3 3l1 1"></path><path d="M18 22l4-4"></path><path d="M2 6l4-4"></path><path d="M3 10l7-7"></path><path d="M14 21l7-7"></path></svg>',
    plusSmall: '<svg aria-hidden="true" viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>',
    checkSmall: '<svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    basketball: '<svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 3v18"></path><path d="M3 12h18"></path><path d="M5.6 5.6c3.2 3.2 3.2 9.6 0 12.8"></path><path d="M18.4 5.6c-3.2 3.2-3.2 9.6 0 12.8"></path></svg>'
  };

  let appState = null;
  let selectedWorkoutId = 'day-a';
  const expandedCues = new Set();

  const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WEEKDAY_MON_FIRST = [1, 2, 3, 4, 5, 6, 0];
  let calendarMonthDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let selectedCalendarDateKey = null;
  let volumeChartDays = [];
  let volumeChartActiveKey = null;
  let volumeChartPinnedKey = null;
  let bballDraftDays = null;

  let liveSession = loadLiveSession();
  let restEndAt = liveSession.restEndAt && liveSession.restEndAt > Date.now() ? liveSession.restEndAt : null;
  let restTarget = restEndAt ? (liveSession.restTarget || null) : null;
  let restAudioCtx = null;
  let restGoTimeout = null;

  function loadLiveSession() {
    try {
      const raw = localStorage.getItem(getStorageKey());
      if (!raw) return createBlankLiveSession('day-a');
      const parsed = JSON.parse(raw);
      const savedRestEndAt = Number(parsed.restEndAt) || null;
      const hasActiveRest = Boolean(savedRestEndAt && savedRestEndAt > Date.now());
      return {
        workoutId: parsed.workoutId || 'day-a',
        running: Boolean(parsed.running),
        startedAt: parsed.startedAt || null,
        accumulatedMs: Number(parsed.accumulatedMs) || 0,
        activeExerciseId: parsed.activeExerciseId || null,
        activeExerciseStartedAt: parsed.activeExerciseStartedAt || null,
        exerciseElapsedMs: parsed.exerciseElapsedMs || {},
        completedSets: parsed.completedSets || {},
        restEndAt: hasActiveRest ? savedRestEndAt : null,
        restTarget: hasActiveRest ? (parsed.restTarget || null) : null
      };
    } catch {
      return createBlankLiveSession('day-a');
    }
  }

  function createBlankLiveSession(workoutId) {
    return {
      workoutId,
      running: false,
      startedAt: null,
      accumulatedMs: 0,
      activeExerciseId: null,
      activeExerciseStartedAt: null,
      exerciseElapsedMs: {},
      completedSets: {},
      restEndAt: null,
      restTarget: null
    };
  }

  function saveLiveSession() {
    try {
      localStorage.setItem(getStorageKey(), JSON.stringify(liveSession));
    } catch {}
  }

  function getSessionElapsedMs() {
    if (!liveSession.running || !liveSession.startedAt) return liveSession.accumulatedMs;
    return liveSession.accumulatedMs + Math.max(0, Date.now() - liveSession.startedAt);
  }

  function getExerciseElapsedMs(exerciseId) {
    const base = liveSession.exerciseElapsedMs[exerciseId] || 0;
    if (liveSession.running && liveSession.activeExerciseId === exerciseId && liveSession.activeExerciseStartedAt) {
      return base + Math.max(0, Date.now() - liveSession.activeExerciseStartedAt);
    }
    return base;
  }

  function formatDuration(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec));
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const rem = sec % 60;
    const pad = n => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(rem)}` : `${pad(mins)}:${pad(rem)}`;
  }

  function formatDateShort(iso) {
    return new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function toLocalDateKey(dateInput) {
    const d = new Date(dateInput);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseDateKey(dateKey) {
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
    const [y, m, d] = dateKey.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }

  function getWeekStartKey(dateKey) {
    const dt = parseDateKey(dateKey);
    if (!dt) return null;
    const offset = (dt.getDay() + 6) % 7;
    dt.setDate(dt.getDate() - offset);
    return toLocalDateKey(dt);
  }

  function formatWeekRange(weekStartKey) {
    const start = parseDateKey(weekStartKey);
    if (!start) return weekStartKey;
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 12, 0, 0, 0);
    const opts = { month: 'short', day: 'numeric' };
    return `${start.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`;
  }

  function parseTimeMinutes(timeStr) {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(timeStr || '').trim());
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function getScheduleDurationMinutes(schedule) {
    const start = parseTimeMinutes(schedule?.startTime);
    const end = parseTimeMinutes(schedule?.endTime);
    if (start === null || end === null || end <= start) return 90;
    return end - start;
  }

  function getBasketballStatusForDate(schedule, dateKey, manualCourtDates = null) {
    if (!schedule || !schedule.enabled || !Array.isArray(schedule.days) || schedule.days.length === 0) {
      return { scheduled: false, cancelled: false, cancelledByWeek: false, completed: false, durationMinutes: 0 };
    }
    const dt = parseDateKey(dateKey);
    if (!dt || !schedule.days.includes(dt.getDay())) {
      return { scheduled: false, cancelled: false, cancelledByWeek: false, completed: false, durationMinutes: 0 };
    }
    const weekStart = getWeekStartKey(dateKey);
    const cancelledByWeek = Array.isArray(schedule.cancelledWeeks) && schedule.cancelledWeeks.includes(weekStart);
    const cancelledByDate = Array.isArray(schedule.cancelledDates) && schedule.cancelledDates.includes(dateKey);
    const cancelled = cancelledByWeek || cancelledByDate;
    const endMin = parseTimeMinutes(schedule.endTime) ?? (21 * 60 + 30);
    const endDt = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), Math.floor(endMin / 60), endMin % 60, 0, 0);
    const completed = !cancelled && endDt.getTime() <= Date.now();
    const doubleCounted = Boolean(manualCourtDates && manualCourtDates.has(dateKey));
    return {
      scheduled: true,
      cancelled,
      cancelledByWeek,
      completed,
      doubleCounted,
      durationMinutes: getScheduleDurationMinutes(schedule),
      startTime: schedule.startTime || '20:00',
      endTime: schedule.endTime || '21:30',
      label: schedule.label || 'Basketball Practice'
    };
  }

  function escapeHtml(str) {
    return String(str || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function showToast(message) {
    const region = document.getElementById('toast-region');
    region.innerHTML = `<div class="toast">${escapeHtml(message)}</div>`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { region.innerHTML = ''; }, 2400);
  }

  function unlockAudio() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!restAudioCtx || restAudioCtx.state === 'closed') {
        restAudioCtx = new AudioCtx();
      }
      if (restAudioCtx.state === 'suspended') {
        restAudioCtx.resume().catch(() => {});
      }
    } catch {}
  }

  function playRestBeep() {
    try {
      if (navigator.vibrate) navigator.vibrate([180, 100, 180]);
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!restAudioCtx || restAudioCtx.state === 'closed') {
        restAudioCtx = new AudioCtx();
      }
      const ctx = restAudioCtx;
      const playChime = () => {
        const now = ctx.currentTime;
        const notes = [
          { freq: 880, start: 0, dur: 0.24 },
          { freq: 1174.66, start: 0.16, dur: 0.34 }
        ];
        notes.forEach(({ freq, start, dur }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + start);
          gain.gain.setValueAtTime(0.001, now + start);
          gain.gain.linearRampToValueAtTime(0.24, now + start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + start);
          osc.stop(now + start + dur + 0.02);
        });
      };
      if (ctx.state === 'suspended') {
        ctx.resume().then(playChime).catch(() => {});
      } else {
        playChime();
      }
    } catch {}
  }

  async function api(url, options = {}) {
    const storage = window.RimReachStorage;
    if (storage && storage.getStorageMode() === 'device') {
      return storage.handleLocalApi(url, options);
    }

    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (clerkInstance && clerkInstance.session) {
      const token = await clerkInstance.session.getToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
    const resolvedUrl = storage ? storage.resolveApiUrl(url) : url;
    const res = await fetch(resolvedUrl, {
      ...options,
      headers
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  function isCourtWorkout(workoutId) {
    return workoutId === 'day-pickup';
  }

  function isCourtWarmupDone(dateKey = toLocalDateKey(new Date())) {
    return Array.isArray(appState?.courtWarmupDates) && appState.courtWarmupDates.includes(dateKey);
  }

  async function setCourtWarmupStatus(dateKey, done) {
    const targetDate = dateKey || toLocalDateKey(new Date());
    try {
      appState = await api('/api/court-warmup', {
        method: 'POST',
        body: JSON.stringify({ date: targetDate, done: Boolean(done) })
      });
      renderAll();
      showToast(done ? 'Court warmup marked done' : 'Court warmup marked not done');
    } catch (err) {
      showToast(err.message);
    }
  }

  function isCourtDayToday() {
    if (!appState?.basketballSchedule) return Boolean(appState?.load?.isCourtDayToday);
    const todayStatus = getBasketballStatusForDate(appState.basketballSchedule, toLocalDateKey(new Date()));
    return Boolean(todayStatus.scheduled && !todayStatus.cancelled);
  }

  function getNextPlyoWorkoutId() {
    return appState?.load?.nextPlyoWorkoutId || 'day-a';
  }

  function getCompletedCycleWorkoutIds() {
    if (Array.isArray(appState?.load?.completedCycleWorkoutIds)) {
      return new Set(appState.load.completedCycleWorkoutIds);
    }
    const cycle = ['day-a', 'day-b', 'day-c'];
    const idx = cycle.indexOf(getNextPlyoWorkoutId());
    return new Set(idx > 0 ? cycle.slice(0, idx) : []);
  }

  function getRecommendedWorkoutId() {
    if (isCourtDayToday()) return 'day-pickup';
    return getNextPlyoWorkoutId();
  }

  async function refreshState() {
    appState = await api('/api/state');
    const recommendedId = getRecommendedWorkoutId();
    if (getSessionElapsedMs() === 0 && !liveSession.running && recommendedId) {
      selectedWorkoutId = recommendedId;
      liveSession.workoutId = selectedWorkoutId;
    } else if (liveSession.workoutId) {
      selectedWorkoutId = liveSession.workoutId;
    }
    renderAll();
  }

  // --- Timers & Native Live Activities ---
  function pushNativeTimerState() {
    const native = window.RimReachNative;
    if (!native || !native.isNative()) return;

    const workouts = appState?.workouts || [];
    const workout = workouts.find(w => w.id === (liveSession.workoutId || selectedWorkoutId))
      || workouts.find(w => w.id === selectedWorkoutId);
    const activeEx = (workout?.exercises || []).find(e => e.id === liveSession.activeExerciseId);

    const activeRestEnd = restEndAt && restEndAt > Date.now() ? restEndAt : 0;
    const restSubtitle = activeRestEnd ? getRestDoneSubtitle(restTarget) : '';

    native.syncLiveActivity({
      workoutCode: workout?.code || 'RimReach',
      workoutTitle: workout?.title || 'Workout',
      exerciseName: activeEx?.name || '',
      isRunning: Boolean(liveSession.running),
      elapsedMs: getSessionElapsedMs(),
      restEndAtMs: activeRestEnd,
      restSubtitle
    });
  }

  function commitActiveExerciseTime() {
    if (liveSession.activeExerciseId && liveSession.activeExerciseStartedAt) {
      const delta = Math.max(0, Date.now() - liveSession.activeExerciseStartedAt);
      liveSession.exerciseElapsedMs[liveSession.activeExerciseId] =
        (liveSession.exerciseElapsedMs[liveSession.activeExerciseId] || 0) + delta;
      liveSession.activeExerciseStartedAt = liveSession.running ? Date.now() : null;
    }
  }

  function toggleSessionTimer() {
    if (liveSession.running) {
      commitActiveExerciseTime();
      liveSession.accumulatedMs = getSessionElapsedMs();
      liveSession.running = false;
      liveSession.startedAt = null;
      liveSession.activeExerciseStartedAt = null;
      saveLiveSession();
      renderTimerStrip();
      window.RimReachNative?.triggerHaptic('light');
      pushNativeTimerState();
    } else {
      liveSession.workoutId = selectedWorkoutId;
      liveSession.running = true;
      liveSession.startedAt = Date.now();
      if (liveSession.activeExerciseId) {
        liveSession.activeExerciseStartedAt = Date.now();
      }
      saveLiveSession();
      renderTimerStrip();
      window.RimReachNative?.triggerHaptic('medium');
      pushNativeTimerState();
    }
  }

  function setActiveExercise(exerciseId) {
    commitActiveExerciseTime();
    if (!liveSession.running) {
      liveSession.workoutId = selectedWorkoutId;
      liveSession.running = true;
      liveSession.startedAt = Date.now();
    }
    if (liveSession.activeExerciseId === exerciseId) {
      liveSession.activeExerciseId = null;
      liveSession.activeExerciseStartedAt = null;
    } else {
      liveSession.activeExerciseId = exerciseId;
      liveSession.activeExerciseStartedAt = Date.now();
    }
    saveLiveSession();
    renderTimerStrip();
    renderExerciseList();
    window.RimReachNative?.triggerHaptic('light');
    pushNativeTimerState();
  }

  function resetLiveTimer() {
    liveSession = createBlankLiveSession(selectedWorkoutId);
    saveLiveSession();
    stopRestTimer();
    window.RimReachNative?.endLiveActivity();
    renderTimerStrip();
    renderTrainView();
    showToast('Reset');
  }

  function getRestDoneSubtitle(target) {
    const workouts = appState?.workouts || [];
    const workout = workouts.find(w => w.id === (liveSession.workoutId || selectedWorkoutId))
      || workouts.find(w => w.id === selectedWorkoutId);
    const exercises = workout?.exercises || [];

    if (target?.exerciseId) {
      const ex = exercises.find(e => e.id === target.exerciseId)
        || workouts.flatMap(w => w.exercises || []).find(e => e.id === target.exerciseId);
      if (ex) {
        const nextSet = Number(target.setNum) + 1;
        if (ex.sets && Number.isFinite(nextSet) && nextSet <= ex.sets) {
          return `${ex.name} · Set ${nextSet} of ${ex.sets}`;
        }
        return `${ex.name} · Rest complete`;
      }
    }

    if (liveSession.activeExerciseId) {
      const activeEx = exercises.find(e => e.id === liveSession.activeExerciseId);
      if (activeEx) return `${activeEx.name} · Rest complete`;
    }

    return 'Rest complete';
  }

  function dismissRestGoOverlay() {
    if (restGoTimeout) {
      clearTimeout(restGoTimeout);
      restGoTimeout = null;
    }
    const overlay = document.getElementById('rest-go-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-active');
    overlay.hidden = true;
    overlay.innerHTML = '';
  }

  function showRestGoOverlay(target) {
    const overlay = document.getElementById('rest-go-overlay');
    if (!overlay) return;

    dismissRestGoOverlay();

    const subtitle = getRestDoneSubtitle(target);
    overlay.innerHTML = `
      <div class="rest-go-flash" aria-hidden="true"></div>
      <div class="rest-go-ring" aria-hidden="true"></div>
      <div class="rest-go-ring rest-go-ring--2" aria-hidden="true"></div>
      <div class="rest-go-ring rest-go-ring--3" aria-hidden="true"></div>
      <div class="rest-go-center">
        <div class="rest-go-word">GO</div>
        <div class="rest-go-sub">${escapeHtml(subtitle)}</div>
      </div>
      <div class="rest-go-hint" aria-hidden="true">Tap anywhere to dismiss</div>
    `;
    overlay.hidden = false;
    void overlay.offsetWidth;
    overlay.classList.add('is-active');

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    restGoTimeout = setTimeout(dismissRestGoOverlay, reducedMotion ? 1450 : 2250);
  }

  function startRestTimer(seconds, target = null) {
    dismissRestGoOverlay();
    unlockAudio();
    restEndAt = Date.now() + seconds * 1000;
    restTarget = target;
    liveSession.restEndAt = restEndAt;
    liveSession.restTarget = restTarget;
    saveLiveSession();
    const restInline = document.getElementById('rest-inline');
    if (restInline) restInline.hidden = false;
    if (!target) {
      document.querySelectorAll('[data-set-rest-pill]').forEach(el => el.remove());
    }
    window.RimReachNative?.scheduleRestNotification(restEndAt, getRestDoneSubtitle(target));
    window.RimReachNative?.triggerHaptic('light');
    pushNativeTimerState();
    updateTimerStripVisibility();
    updateTick();
  }

  function stopRestTimer() {
    restEndAt = null;
    restTarget = null;
    liveSession.restEndAt = null;
    liveSession.restTarget = null;
    saveLiveSession();
    const restInline = document.getElementById('rest-inline');
    if (restInline) restInline.hidden = true;
    document.querySelectorAll('[data-set-rest-pill]').forEach(el => el.remove());
    window.RimReachNative?.cancelRestNotification();
    pushNativeTimerState();
    updateTimerStripVisibility();
  }

  function renderSessionClock(clockEl, elapsedSec) {
    if (!clockEl) return;
    const formatted = formatDuration(elapsedSec);
    if (clockEl.dataset.rendered === formatted) return;
    clockEl.dataset.rendered = formatted;
    clockEl.innerHTML = formatted.replaceAll(':', '<span class="timer-colon">:</span>');
  }

  function updateTick() {
    const elapsedSec = Math.floor(getSessionElapsedMs() / 1000);
    renderSessionClock(document.getElementById('session-clock'), elapsedSec);

    if (liveSession.activeExerciseId) {
      const badge = document.querySelector(`[data-ex-timer="${CSS.escape(liveSession.activeExerciseId)}"]`);
      if (badge) {
        badge.textContent = formatDuration(Math.floor(getExerciseElapsedMs(liveSession.activeExerciseId) / 1000));
      }
    }

    if (restEndAt) {
      const remMs = restEndAt - Date.now();
      const restClock = document.getElementById('rest-clock');
      const inlineClocks = document.querySelectorAll('[data-set-rest-clock]');
      if (remMs <= 0) {
        const completedTarget = restTarget;
        stopRestTimer();
        playRestBeep();
        window.RimReachNative?.triggerHaptic('success');
        showRestGoOverlay(completedTarget);
      } else {
        const formatted = formatDuration(Math.ceil(remMs / 1000));
        if (restClock) restClock.textContent = formatted;
        inlineClocks.forEach(el => { el.textContent = formatted; });
      }
    }
  }

  // --- Render ---
  function renderAll() {
    if (!appState) return;
    renderTimerStrip();
    renderTrainView();
    renderLoadView();
    renderPlanView();
    renderJumpView();
    renderProfileView();
  }

  function isTimerRunning() {
    return Boolean(liveSession.running || (restEndAt && restEndAt > Date.now()));
  }

  function updateTimerStripVisibility() {
    const strip = document.getElementById('timer-strip');
    const warmupBar = document.getElementById('court-warmup-bar');
    const onCourtDay = currentView === 'train' && isCourtWorkout(selectedWorkoutId);
    if (strip) {
      strip.hidden = onCourtDay ? !isTimerRunning() : !(currentView === 'train' || isTimerRunning());
    }
    if (warmupBar) {
      warmupBar.hidden = !onCourtDay;
    }
  }

  function renderTimerStrip() {
    const strip = document.getElementById('timer-strip');
    const toggleBtn = document.getElementById('btn-toggle-timer');
    const finishBtn = document.getElementById('btn-finish-session');
    const resetBtn = document.getElementById('btn-reset-timer');
    const secondaryWrap = document.getElementById('timer-secondary-actions');

    const elapsedSec = Math.floor(getSessionElapsedMs() / 1000);
    renderSessionClock(document.getElementById('session-clock'), elapsedSec);

    strip.classList.toggle('is-running', liveSession.running);
    if (liveSession.running) {
      toggleBtn.innerHTML = `${ICONS.pause}<span>Pause</span>`;
      toggleBtn.setAttribute('aria-label', 'Pause workout');
    } else if (elapsedSec > 0) {
      toggleBtn.innerHTML = `${ICONS.play}<span>Resume</span>`;
      toggleBtn.setAttribute('aria-label', 'Resume workout');
    } else {
      toggleBtn.innerHTML = `${ICONS.play}<span>Start</span>`;
      toggleBtn.setAttribute('aria-label', 'Start workout');
    }

    const hasProgress = liveSession.running || elapsedSec > 0 || Object.values(liveSession.completedSets).some(arr => arr.length > 0);
    strip.classList.toggle('has-progress', hasProgress);
    if (secondaryWrap) {
      secondaryWrap.setAttribute('aria-hidden', String(!hasProgress));
    }
    if (finishBtn) finishBtn.tabIndex = hasProgress ? 0 : -1;
    if (resetBtn) resetBtn.tabIndex = hasProgress ? 0 : -1;
    updateTimerStripVisibility();
  }

  function renderTrainView() {
    const { workouts } = appState;
    const plyoWorkouts = workouts.filter(w => w.id !== 'day-pickup');
    const courtWorkout = workouts.find(w => w.id === 'day-pickup');

    const courtToday = isCourtDayToday();
    const recommendedWorkoutId = getRecommendedWorkoutId();
    const completedCycleIds = getCompletedCycleWorkoutIds();

    const selector = document.getElementById('workout-selector');
    const renderKey = workouts.map(w => `${w.id}:${w.code}`).join('|');

    if (selector.dataset.renderedKey !== renderKey) {
      selector.dataset.renderedKey = renderKey;
      const plyoButtonsHtml = plyoWorkouts.map((w, idx) => `
        <button type="button" class="seg-btn" data-select-workout="${escapeHtml(w.id)}" data-plyo-index="${idx}" aria-pressed="false">
          <span class="cycle-check" hidden aria-hidden="true">${ICONS.checkSmall}</span>
          <span class="seg-btn-label">${escapeHtml(w.code)}</span>
          <span class="next-dot" hidden title="Today's training" aria-label="Today's training"></span>
        </button>
      `).join('');

      const courtHtml = courtWorkout ? `
        <button type="button" class="court-day-btn" data-select-workout="${escapeHtml(courtWorkout.id)}" aria-pressed="false">
          <span class="cycle-check" hidden aria-hidden="true">${ICONS.checkSmall}</span>
          <span class="court-day-icon" aria-hidden="true">${ICONS.basketball}</span>
          <span class="court-day-label">${escapeHtml(courtWorkout.code)}</span>
          <span class="next-dot" hidden title="Today's court day" aria-label="Today's court day"></span>
        </button>
      ` : '';

      selector.innerHTML = `
        <div class="plyo-slider" style="--plyo-count: ${Math.max(1, plyoWorkouts.length)}" role="group" aria-label="Plyometric training cycle">
          <div class="plyo-slider-thumb" aria-hidden="true"></div>
          ${plyoButtonsHtml}
        </div>
        ${courtHtml}
      `;
    }

    const plyoSlider = selector.querySelector('.plyo-slider');
    const selectedPlyoIndex = plyoWorkouts.findIndex(w => w.id === selectedWorkoutId);
    if (plyoSlider) {
      if (selectedPlyoIndex >= 0) {
        plyoSlider.style.setProperty('--active-index', String(selectedPlyoIndex));
        plyoSlider.classList.remove('is-inactive');
      } else {
        plyoSlider.classList.add('is-inactive');
      }
    }

    selector.querySelectorAll('.seg-btn[data-select-workout]').forEach(btn => {
      const id = btn.dataset.selectWorkout;
      const isSelected = id === selectedWorkoutId;
      const isCycleDone = completedCycleIds.has(id);
      const isTodayTarget = id === recommendedWorkoutId;

      btn.classList.toggle('is-selected', isSelected);
      btn.classList.toggle('is-cycle-done', isCycleDone);
      btn.setAttribute('aria-pressed', String(isSelected));
      if (isTodayTarget) {
        btn.title = "Today's recommended training";
      } else if (isCycleDone) {
        btn.title = 'Completed in current cycle';
      } else {
        btn.removeAttribute('title');
      }

      const checkEl = btn.querySelector('.cycle-check');
      if (checkEl) checkEl.hidden = !isCycleDone;

      const dotEl = btn.querySelector('.next-dot');
      if (dotEl) dotEl.hidden = !isTodayTarget;
    });

    const courtBtn = selector.querySelector('.court-day-btn[data-select-workout]');
    const todayWarmupDone = isCourtWarmupDone();
    if (courtBtn) {
      const id = courtBtn.dataset.selectWorkout;
      const isSelected = id === selectedWorkoutId;
      const isTodayTarget = id === recommendedWorkoutId;

      courtBtn.classList.toggle('is-selected', isSelected);
      courtBtn.classList.toggle('is-court-today', courtToday);
      courtBtn.classList.toggle('is-warmup-done', todayWarmupDone);
      courtBtn.setAttribute('aria-pressed', String(isSelected));
      if (todayWarmupDone) {
        courtBtn.title = "Today's court warmup completed";
      } else if (courtToday) {
        courtBtn.title = "Today's scheduled court day";
      } else {
        courtBtn.title = 'Pickup / Court session';
      }

      const checkEl = courtBtn.querySelector('.cycle-check');
      if (checkEl) checkEl.hidden = !todayWarmupDone;

      const dotEl = courtBtn.querySelector('.next-dot');
      if (dotEl) dotEl.hidden = !isTodayTarget || todayWarmupDone;
    }

    const workout = workouts.find(w => w.id === selectedWorkoutId) || workouts[0];
    const isCourt = isCourtWorkout(workout.id);
    const totalSets = workout.exercises.reduce((sum, e) => sum + (e.sets || 1), 0);
    const doneSets = workout.exercises.reduce((sum, e) => sum + ((liveSession.completedSets[e.id] || []).length), 0);

    document.getElementById('main-heading').textContent = workout.title;
    document.getElementById('session-meta').textContent = isCourt
      ? (todayWarmupDone ? 'Warmup · Done today' : 'Warmup · Not done')
      : `${workout.targetMinutes}m · ${doneSets}/${totalSets} sets`;

    const warmupBar = document.getElementById('court-warmup-bar');
    if (warmupBar) {
      warmupBar.hidden = !(currentView === 'train' && isCourt);
      warmupBar.classList.toggle('is-done', todayWarmupDone);
      const subEl = document.getElementById('court-warmup-bar-sub');
      const textEl = document.getElementById('court-warmup-switch-text');
      const switchBtn = document.getElementById('btn-court-warmup-switch');
      if (subEl) {
        subEl.textContent = todayWarmupDone ? 'Today · Completed' : 'Today · Not done';
      }
      if (textEl) {
        textEl.textContent = todayWarmupDone ? 'Done' : 'Not done';
      }
      if (switchBtn) {
        switchBtn.setAttribute('aria-checked', String(todayWarmupDone));
      }
    }

    renderExerciseList();
  }

  function renderMuscleBodySvg(muscles) {
    const primary = new Set(Array.isArray(muscles?.primary) ? muscles.primary : []);
    const secondary = new Set(Array.isArray(muscles?.secondary) ? muscles.secondary : []);
    const cls = (id) => {
      if (primary.has(id)) return 'muscle is-primary';
      if (secondary.has(id)) return 'muscle is-secondary';
      return 'muscle';
    };

    return `<svg class="body-svg" viewBox="0 0 100 116" width="68" height="79" aria-hidden="true">
      <g>
        <circle class="silhouette" cx="24" cy="11" r="6.2"/>
        <path class="silhouette" d="M21 17.5 L27 17.5 L27.5 21 L20.5 21 Z"/>
        <path class="silhouette" d="M13 22 C15 20.5 33 20.5 35 22 L33.5 42 L31.5 55 L16.5 55 L14.5 42 Z"/>
        <path class="silhouette" d="M12.5 23 C9.5 24 8 27 7.5 32 L5.5 53 C5.2 55 6.8 56.5 8.5 56 C10 55.5 10.8 54 11 52 L13 35 L14 25 Z"/>
        <path class="silhouette" d="M35.5 23 C38.5 24 40 27 40.5 32 L42.5 53 C42.8 55 41.2 56.5 39.5 56 C38 55.5 37.2 54 37 52 L35 35 L34 25 Z"/>
        <path class="silhouette" d="M16.5 54 L31.5 54 L33 64 L31.5 84 L30.8 106 L32 110 C32.3 111.5 31 112.5 29 112.5 L26.5 112.5 C25.3 112.5 24.8 111.5 25 110 L25.6 86 L24.5 64 L23.5 64 L22.4 86 L23 110 C23.2 111.5 22.7 112.5 21.5 112.5 L19 112.5 C17 112.5 15.7 111.5 16 110 L17.2 106 L16.5 84 L15 64 Z"/>
        <path class="${cls('shoulders')}" d="M12 22.5 C10 23.5 8.8 26 8.5 29.5 L13.2 30 L14.2 23 Z"/>
        <path class="${cls('shoulders')}" d="M36 22.5 C38 23.5 39.2 26 39.5 29.5 L34.8 30 L33.8 23 Z"/>
        <path class="${cls('chest')}" d="M15 24.5 L23.3 24.5 L23.3 33.5 C19.5 34.5 16.2 33 15 30 Z"/>
        <path class="${cls('chest')}" d="M33 24.5 L24.7 24.5 L24.7 33.5 C28.5 34.5 31.8 33 33 30 Z"/>
        <rect class="${cls('core')}" x="18.8" y="35.5" width="10.4" height="16.5" rx="3.2"/>
        <path class="${cls('hipFlexors')}" d="M16.2 52.5 L22.2 56 L21.2 61.5 L15.5 58.5 Z"/>
        <path class="${cls('hipFlexors')}" d="M31.8 52.5 L25.8 56 L26.8 61.5 L32.5 58.5 Z"/>
        <path class="${cls('adductors')}" d="M21 60 L23.5 60 L23 76 L20.5 72 Z"/>
        <path class="${cls('adductors')}" d="M27 60 L24.5 60 L25 76 L27.5 72 Z"/>
        <path class="${cls('quads')}" d="M15.4 59.5 C17.8 58.5 20.8 59.5 22.5 62.5 L22 81.5 C20 82.8 18 82.5 16.5 80.5 L15 65 Z"/>
        <path class="${cls('quads')}" d="M32.6 59.5 C30.2 58.5 27.2 59.5 25.5 62.5 L26 81.5 C28 82.8 30 82.5 31.5 80.5 L33 65 Z"/>
        <path class="${cls('tibialis')}" d="M16.8 86.5 C18.5 85.8 20.5 86 21.5 88 L21.2 104 C19.5 104.5 18 104 17.2 102.5 Z"/>
        <path class="${cls('tibialis')}" d="M31.2 86.5 C29.5 85.8 27.5 86 26.5 88 L26.8 104 C28.5 104.5 30 104 30.8 102.5 Z"/>
        <ellipse class="${cls('ankles')}" cx="19.5" cy="108.5" rx="3" ry="2.6"/>
        <ellipse class="${cls('ankles')}" cx="28.5" cy="108.5" rx="3" ry="2.6"/>
      </g>
      <g transform="translate(52,0)">
        <circle class="silhouette" cx="24" cy="11" r="6.2"/>
        <path class="silhouette" d="M21 17.5 L27 17.5 L27.5 21 L20.5 21 Z"/>
        <path class="silhouette" d="M13 22 C15 20.5 33 20.5 35 22 L33.5 42 L31.5 55 L16.5 55 L14.5 42 Z"/>
        <path class="silhouette" d="M12.5 23 C9.5 24 8 27 7.5 32 L5.5 53 C5.2 55 6.8 56.5 8.5 56 C10 55.5 10.8 54 11 52 L13 35 L14 25 Z"/>
        <path class="silhouette" d="M35.5 23 C38.5 24 40 27 40.5 32 L42.5 53 C42.8 55 41.2 56.5 39.5 56 C38 55.5 37.2 54 37 52 L35 35 L34 25 Z"/>
        <path class="silhouette" d="M16.5 54 L31.5 54 L33 64 L31.5 84 L30.8 106 L32 110 C32.3 111.5 31 112.5 29 112.5 L26.5 112.5 C25.3 112.5 24.8 111.5 25 110 L25.6 86 L24.5 64 L23.5 64 L22.4 86 L23 110 C23.2 111.5 22.7 112.5 21.5 112.5 L19 112.5 C17 112.5 15.7 111.5 16 110 L17.2 106 L16.5 84 L15 64 Z"/>
        <path class="${cls('upperBack')}" d="M14.5 23 L33.5 23 L31.5 39 L24 42 L16.5 39 Z"/>
        <path class="${cls('lowerBack')}" d="M18 41.5 L30 41.5 L29.5 51.5 L18.5 51.5 Z"/>
        <path class="${cls('glutes')}" d="M15.8 53 C18 51.5 22 52 23.4 55 L23.2 64.5 C20.5 66 17 65 15.3 62 Z"/>
        <path class="${cls('glutes')}" d="M32.2 53 C30 51.5 26 52 24.6 55 L24.8 64.5 C27.5 66 31 65 32.7 62 Z"/>
        <path class="${cls('hamstrings')}" d="M15.8 65.5 C18.5 66.5 21.2 66.5 22.8 65.5 L22.2 82 C20 82.8 18 82.5 16.5 80.5 Z"/>
        <path class="${cls('hamstrings')}" d="M32.2 65.5 C29.5 66.5 26.8 66.5 25.2 65.5 L25.8 82 C28 82.8 30 82.5 31.5 80.5 Z"/>
        <path class="${cls('calves')}" d="M16.4 85.5 C18.5 84 21 84.5 22.2 86.8 C22.5 92 21.8 97.5 21 103.5 C19.5 104 18 103.8 17.2 102 C16.3 96 15.8 90.5 16.4 85.5 Z"/>
        <path class="${cls('calves')}" d="M31.6 85.5 C29.5 84 27 84.5 25.8 86.8 C25.5 92 26.2 97.5 27 103.5 C28.5 104 30 103.8 30.8 102 C31.7 96 32.2 90.5 31.6 85.5 Z"/>
        <ellipse class="${cls('ankles')}" cx="19.5" cy="108" rx="2.6" ry="3.2"/>
        <ellipse class="${cls('ankles')}" cx="28.5" cy="108" rx="2.6" ry="3.2"/>
      </g>
    </svg>`;
  }

  function renderExerciseGearRow(ex) {
    const ownedIds = new Set(
      (appState?.equipment || []).filter(item => item.owned).map(item => item.id)
    );
    const req = Array.isArray(ex.requiredEquipment) ? ex.requiredEquipment : [];
    const opt = Array.isArray(ex.optionalLoad) ? ex.optionalLoad : [];

    const chips = [];
    if (req.length === 0) {
      chips.push('<span class="gear-chip gear-chip--bw">Bodyweight</span>');
    } else {
      for (const id of req) {
        const label = EQUIPMENT_SHORT_LABELS[id] || id;
        const owned = ownedIds.has(id);
        chips.push(`<span class="gear-chip gear-chip--req ${owned ? 'is-owned' : ''}" title="${owned ? 'Owned in My Equipment' : 'Required gear'}">${ICONS.gear}<span>${escapeHtml(label)}</span></span>`);
      }
    }

    for (const id of opt) {
      const label = EQUIPMENT_SHORT_LABELS[id] || id;
      const owned = ownedIds.has(id);
      chips.push(`<span class="gear-chip gear-chip--load ${owned ? 'is-owned' : ''}" title="${owned ? 'Optional load (you own this!)' : 'Optional load progression'}">${ICONS.plusSmall}<span>${escapeHtml(label)}</span></span>`);
    }

    return `<div class="ex-gear-row" aria-label="Equipment and optional load">${chips.join('')}</div>`;
  }

  function renderExerciseMuscleTags(muscles) {
    const primary = Array.isArray(muscles?.primary) ? muscles.primary : [];
    const secondary = Array.isArray(muscles?.secondary) ? muscles.secondary : [];
    if (primary.length === 0 && secondary.length === 0) return '';
    const tags = [
      ...primary.map(m => `<span class="muscle-tag"><span class="muscle-dot"></span>${escapeHtml(MUSCLE_LABELS[m] || m)}</span>`),
      ...secondary.map(m => `<span class="muscle-tag muscle-tag--sec"><span class="muscle-dot muscle-dot--sec"></span>${escapeHtml(MUSCLE_LABELS[m] || m)}</span>`)
    ];
    return `<div class="ex-muscle-tags" aria-label="Activated muscles">${tags.join('')}</div>`;
  }

  function renderExerciseList() {
    const workout = appState.workouts.find(w => w.id === selectedWorkoutId) || appState.workouts[0];
    const list = document.getElementById('exercise-list');
    const isCourt = isCourtWorkout(workout.id);
    const todayWarmupDone = isCourt && isCourtWarmupDone();

    list.innerHTML = workout.exercises.map(ex => {
      const doneArr = liveSession.completedSets[ex.id] || [];
      const isWarmupEx = ex.effort === 'soft';
      const isComplete = isCourt ? (todayWarmupDone && isWarmupEx) : (doneArr.length >= ex.sets);
      const isTiming = !isCourt && liveSession.running && liveSession.activeExerciseId === ex.id;
      const exElapsedSec = isCourt ? 0 : Math.floor(getExerciseElapsedMs(ex.id) / 1000);
      const effort = EFFORT_META[ex.effort] || EFFORT_META.controlled;
      const cueOpen = expandedCues.has(ex.id);
      const muscles = ex.muscles || { primary: [], secondary: [] };
      const primaryNames = (muscles.primary || []).map(m => MUSCLE_LABELS[m] || m);
      const placardLabel = primaryNames.slice(0, 2).join(' · ') || 'Full Body';

      const setButtons = isCourt ? '' : Array.from({ length: ex.sets }, (_, idx) => {
        const setNum = idx + 1;
        const done = doneArr.includes(setNum);
        const isRestingHere = Boolean(
          restEndAt &&
          restEndAt > Date.now() &&
          restTarget &&
          restTarget.exerciseId === ex.id &&
          restTarget.setNum === setNum
        );
        const remSec = isRestingHere ? Math.max(0, Math.ceil((restEndAt - Date.now()) / 1000)) : 0;
        const restPill = isRestingHere
          ? `<span class="set-rest-pill" data-set-rest-pill>
              <span class="set-rest-time">
                ${ICONS.restClock}
                <output class="set-rest-clock" data-set-rest-clock aria-live="off">${formatDuration(remSec)}</output>
              </span>
              <button type="button" class="set-rest-cancel" data-cancel-rest aria-label="Cancel rest timer" title="Cancel rest">
                ${ICONS.close}
                <span>Skip</span>
              </button>
            </span>`
          : '';
        return `<button type="button" class="set-btn ${done ? 'is-done' : ''}" data-toggle-set="${escapeHtml(ex.id)}" data-set-num="${setNum}" data-rest-sec="${ex.restSec}" aria-pressed="${done}" aria-label="Set ${setNum} of ${escapeHtml(ex.name)}">
          ${setNum}
        </button>${restPill}`;
      }).join('');

      const titleHtml = ex.link
        ? `<a class="ex-title-link" href="${escapeHtml(ex.link)}" target="_blank" rel="noopener noreferrer" aria-label="Watch YouTube form video for ${escapeHtml(ex.name)}" title="Watch form video on YouTube"><span class="ex-title-text">${escapeHtml(ex.name)}</span><span class="ex-yt-inline" aria-hidden="true">${ICONS.youtube}</span></a>`
        : `<span class="exercise-name">${escapeHtml(ex.name)}</span>`;

      const timerActionsHtml = isCourt
        ? ''
        : `${exElapsedSec > 0 || isTiming ? `<span class="ex-timer-pill" data-ex-timer="${escapeHtml(ex.id)}">${formatDuration(exElapsedSec)}</span>` : ''}
              <button type="button" class="icon-btn ${isTiming ? 'is-active' : ''}" data-time-exercise="${escapeHtml(ex.id)}" aria-label="${isTiming ? 'Stop timing' : 'Time'} ${escapeHtml(ex.name)}" title="Time exercise">
                ${ICONS.timer}
              </button>`;

      const footerLeftHtml = isCourt
        ? (isWarmupEx
            ? `<span class="ex-court-status ${todayWarmupDone ? 'is-done' : ''}">${todayWarmupDone ? `${ICONS.checkSmall}<span>Done today</span>` : '<span>Warmup drill</span>'}</span>`
            : `<span class="ex-court-status"><span>Court play</span></span>`)
        : `<div class="set-checks" role="group" aria-label="Sets for ${escapeHtml(ex.name)}">
              ${setButtons}
            </div>`;

      return `<li class="exercise-row ${isComplete ? 'is-complete' : ''} ${isTiming ? 'is-timing' : ''}">
        <div class="ex-placard" aria-label="Target muscles: ${escapeHtml(primaryNames.join(', ') || 'General')}">
          ${renderMuscleBodySvg(muscles)}
          <span class="ex-placard-lbl">${escapeHtml(placardLabel)}</span>
        </div>

        <div class="ex-body">
          <div class="ex-header">
            <div class="ex-header-main">
              <div class="ex-title-wrap">
                ${titleHtml}
              </div>
              <div class="ex-specs">
                ${ex.sets} × ${escapeHtml(ex.reps)}${ex.restSec > 0 ? ` · ${ex.restSec}s rest` : ''}
              </div>
            </div>
            <div class="ex-actions">
              ${timerActionsHtml}
              ${ex.cues ? `<button type="button" class="icon-btn ${cueOpen ? 'is-active' : ''}" data-toggle-cue="${escapeHtml(ex.id)}" aria-expanded="${cueOpen}" aria-label="Form cue for ${escapeHtml(ex.name)}" title="Form cue">${ICONS.info}</button>` : ''}
              <button type="button" class="icon-btn" data-edit-exercise="${escapeHtml(ex.id)}" aria-label="Edit ${escapeHtml(ex.name)}" title="Edit">
                ${ICONS.edit}
              </button>
            </div>
          </div>

          ${renderExerciseGearRow(ex)}
          ${renderExerciseMuscleTags(muscles)}

          ${ex.cues ? `<p class="ex-cue" ${cueOpen ? '' : 'hidden'}>${escapeHtml(ex.cues)}</p>` : ''}

          <div class="ex-footer">
            ${footerLeftHtml}
            <span class="ex-effort ex-effort--${escapeHtml(ex.effort || 'controlled')}">
              <span class="ex-effort-dot" aria-hidden="true"></span>
              <span>${effort.label}</span>
            </span>
          </div>
        </div>
      </li>`;
    }).join('');
  }

  function renderLoadView() {
    const { load, sessions, basketballSchedule } = appState;
    const banner = document.getElementById('load-banner');
    banner.className = `load-banner status-${load.status}`;
    const reasonsHtml = Array.isArray(load.reasons) && load.reasons.length > 0
      ? `<p class="load-reasons">${escapeHtml(load.reasons.join(' · '))}</p>`
      : '';
    banner.innerHTML = `
      <h2>${escapeHtml(load.label)}</h2>
      <p>${escapeHtml(load.recommendation)}</p>
      ${reasonsHtml}
    `;

    document.getElementById('load-metrics-grid').innerHTML = `
      <div class="stat-cell">
        <span class="stat-val">${load.weeklyMinutes}m</span>
        <span class="stat-lbl">7d Time</span>
      </div>
      <div class="stat-cell">
        <span class="stat-val">${load.plyoSessions7}/${load.targets.targetSessionsPerWeek}</span>
        <span class="stat-lbl">Plyo Days</span>
      </div>
      <div class="stat-cell">
        <span class="stat-val">${load.weeklyContacts}</span>
        <span class="stat-lbl">Contacts</span>
      </div>
      <div class="stat-cell">
        <span class="stat-val">${load.avgSoreness7 !== null ? load.avgSoreness7 : '—'}</span>
        <span class="stat-lbl">Knees /10</span>
      </div>
    `;

    renderLoadCalendar();

    const manualCourtDates = new Set(
      sessions.filter(s => s.workoutId === 'day-pickup').map(s => toLocalDateKey(s.completedAt))
    );

    const chartEl = document.getElementById('volume-chart');
    const dayTotals = [];
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const todayKey = toLocalDateKey(today);

    for (let i = 13; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400000);
      const key = toLocalDateKey(d);
      const daySessions = sessions.filter(s => toLocalDateKey(s.completedAt) === key);
      const plyoMins = Math.round(
        daySessions
          .filter(s => s.workoutId !== 'day-pickup')
          .reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60
      );
      let bballMins = Math.round(
        daySessions
          .filter(s => s.workoutId === 'day-pickup')
          .reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60
      );
      const bballStatus = getBasketballStatusForDate(basketballSchedule, key, manualCourtDates);
      if (bballStatus.completed && !bballStatus.doubleCounted) {
        bballMins += bballStatus.durationMinutes;
      }
      const warmupDone = isCourtWarmupDone(key);
      const totalMins = plyoMins + bballMins;
      const parts = [];
      if (plyoMins > 0) parts.push(`Plyo ${plyoMins}m`);
      if (bballMins > 0) parts.push(`Basketball ${bballMins}m`);
      const fullDateLabel = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      dayTotals.push({
        dateKey: key,
        isToday: key === todayKey,
        label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        fullDateLabel,
        dateTitle: `${fullDateLabel}: ${totalMins > 0 ? `${totalMins} min${parts.length ? ` (${parts.join(', ')})` : ''}` : 'Rest day'}`,
        plyoMins,
        bballMins,
        totalMins,
        sessions: daySessions,
        bballStatus,
        warmupDone
      });
    }

    volumeChartDays = dayTotals;
    const maxMins = Math.max(60, ...dayTotals.map(d => d.totalMins));
    chartEl.innerHTML = dayTotals.map(d => {
      const totalPx = d.totalMins > 0 ? Math.max(10, Math.round((d.totalMins / maxMins) * 76)) : 4;
      const bballPx = d.bballMins > 0 ? Math.max(6, Math.round((d.bballMins / maxMins) * 76)) : 0;
      const plyoPx = d.plyoMins > 0 ? Math.max(6, Math.round((d.plyoMins / maxMins) * 76)) : 0;
      let barInner = '';
      if (d.totalMins === 0) {
        barInner = `<div class="bar-fill" style="block-size:4px"></div>`;
      } else if (d.bballMins > 0 && d.plyoMins > 0) {
        const sumPx = bballPx + plyoPx;
        const scale = sumPx > 76 ? 76 / sumPx : 1;
        barInner = `<div class="bar-stack">
          <div class="bar-seg bar-seg-plyo" style="block-size:${Math.max(4, Math.round(plyoPx * scale))}px"></div>
          <div class="bar-seg bar-seg-bball" style="block-size:${Math.max(4, Math.round(bballPx * scale))}px"></div>
        </div>`;
      } else if (d.bballMins > 0) {
        barInner = `<div class="bar-fill is-bball" style="block-size:${totalPx}px"></div>`;
      } else {
        const cls = d.plyoMins > 65 ? 'is-long' : 'has-work';
        barInner = `<div class="bar-fill ${cls}" style="block-size:${totalPx}px"></div>`;
      }
      const isActive = volumeChartActiveKey === d.dateKey;
      return `<button type="button" class="bar-col${isActive ? ' is-active' : ''}" data-chart-date="${d.dateKey}" aria-label="${escapeHtml(d.dateTitle)}" aria-expanded="${isActive}">
        ${d.totalMins > 0 ? `<span class="bar-val">${d.totalMins}</span>` : ''}
        ${barInner}
        <span class="bar-day">${escapeHtml(d.label)}</span>
      </button>`;
    }).join('');

    if (volumeChartPinnedKey && dayTotals.some(d => d.dateKey === volumeChartPinnedKey)) {
      showVolumeChartTooltip(volumeChartPinnedKey, { pinned: true });
    } else {
      hideVolumeChartTooltip({ clearPin: true });
    }

    const histEl = document.getElementById('session-history-list');
    if (sessions.length === 0) {
      histEl.innerHTML = `<p class="empty-state">No sessions logged yet.</p>`;
    } else {
      histEl.innerHTML = `<ul class="history-list">
        ${sessions.slice(0, 20).map(s => {
          const mins = Math.max(1, Math.round((s.durationSeconds || 0) / 60));
          const soreness = Number.isFinite(Number(s.kneeSoreness)) ? Number(s.kneeSoreness) : 0;
          return `<li class="history-item">
            <div class="history-main">
              <span class="history-title">${escapeHtml(s.workoutCode)} · ${mins}m</span>
              <span class="history-meta">${escapeHtml(formatDateShort(s.completedAt))} · ${s.totalContacts || 0} contacts · RPE ${s.rpe} · Knees ${soreness}/10</span>
              ${s.notes ? `<span class="history-notes">${escapeHtml(s.notes)}</span>` : ''}
            </div>
            <div class="history-actions">
              <button type="button" class="icon-btn" data-edit-session="${escapeHtml(s.id)}" aria-label="Edit session" title="Edit session">${ICONS.edit}</button>
              <button type="button" class="icon-btn" data-delete-session="${escapeHtml(s.id)}" aria-label="Delete session" title="Delete session">${ICONS.trash}</button>
            </div>
          </li>`;
        }).join('')}
      </ul>`;
    }
  }

  function showVolumeChartTooltip(dateKey, { pinned = false } = {}) {
    const tooltipEl = document.getElementById('volume-chart-tooltip');
    const chartEl = document.getElementById('volume-chart');
    if (!tooltipEl || !chartEl) return;

    const day = volumeChartDays.find(d => d.dateKey === dateKey);
    if (!day) {
      hideVolumeChartTooltip({ clearPin: true });
      return;
    }

    volumeChartActiveKey = dateKey;
    if (pinned) volumeChartPinnedKey = dateKey;

    chartEl.querySelectorAll('.bar-col').forEach(btn => {
      const active = btn.dataset.chartDate === dateKey;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-expanded', String(active));
    });

    const itemsHtml = [];

    for (const s of day.sessions) {
      const mins = Math.max(1, Math.round((s.durationSeconds || 0) / 60));
      const isCourt = s.workoutId === 'day-pickup';
      const soreness = Number.isFinite(Number(s.kneeSoreness)) ? Number(s.kneeSoreness) : 0;
      const titleText = s.workoutTitle && s.workoutTitle !== s.workoutCode
        ? `${escapeHtml(s.workoutTitle)} · ${mins}m`
        : `${mins}m`;
      itemsHtml.push(`<div class="bar-tooltip-item">
        <div class="bar-tooltip-title">
          <span class="cal-badge ${isCourt ? 'cal-badge-bball' : 'cal-badge-plyo'}">${escapeHtml(s.workoutCode)}</span>
          <span>${titleText}</span>
        </div>
        <span class="bar-tooltip-meta">${s.totalContacts || 0} contacts · RPE ${s.rpe} · Knees ${soreness}/10</span>
        ${s.notes ? `<span class="bar-tooltip-notes">${escapeHtml(s.notes)}</span>` : ''}
      </div>`);
    }

    const bball = day.bballStatus;
    if (bball && bball.scheduled) {
      if (bball.completed && !bball.doubleCounted) {
        itemsHtml.push(`<div class="bar-tooltip-item">
          <div class="bar-tooltip-title">
            <span class="cal-badge cal-badge-bball">Basketball</span>
            <span>${escapeHtml(bball.label)} · ${bball.durationMinutes}m</span>
          </div>
          <span class="bar-tooltip-meta">${escapeHtml(bball.startTime)}–${escapeHtml(bball.endTime)} · Scheduled practice</span>
        </div>`);
      } else if (bball.cancelled) {
        itemsHtml.push(`<div class="bar-tooltip-item">
          <div class="bar-tooltip-title">
            <span class="cal-badge cal-badge-cancelled">Cancelled</span>
            <span>${escapeHtml(bball.label)}</span>
          </div>
          <span class="bar-tooltip-meta">${bball.cancelledByWeek ? 'Holiday week' : 'Practice cancelled'}</span>
        </div>`);
      } else if (!bball.completed) {
        itemsHtml.push(`<div class="bar-tooltip-item">
          <div class="bar-tooltip-title">
            <span class="cal-badge cal-badge-muted">Scheduled</span>
            <span>${escapeHtml(bball.label)} · ${bball.durationMinutes}m</span>
          </div>
          <span class="bar-tooltip-meta">${escapeHtml(bball.startTime)}–${escapeHtml(bball.endTime)} · Upcoming</span>
        </div>`);
      }
    }

    if (day.warmupDone) {
      itemsHtml.push(`<div class="bar-tooltip-item">
        <div class="bar-tooltip-title">
          <span class="cal-badge cal-badge-done">Done</span>
          <span>Court Warmup</span>
        </div>
      </div>`);
    }

    const bodyHtml = itemsHtml.length > 0
      ? `<div class="bar-tooltip-list">${itemsHtml.join('')}</div>`
      : `<p class="bar-tooltip-empty">Rest day — no training logged.</p>`;

    tooltipEl.innerHTML = `
      <div class="bar-tooltip-head">
        <span class="bar-tooltip-date-group">
          <span class="bar-tooltip-date">${escapeHtml(day.fullDateLabel)}</span>
          ${day.isToday ? '<span class="cal-today-tag">Today</span>' : ''}
        </span>
        <span class="bar-tooltip-total">${day.totalMins > 0 ? `${day.totalMins}m` : 'Rest'}</span>
      </div>
      ${bodyHtml}
    `;

    tooltipEl.classList.toggle('is-pinned', Boolean(volumeChartPinnedKey));
    tooltipEl.hidden = false;
    positionVolumeChartTooltip(dateKey);
  }

  function positionVolumeChartTooltip(dateKey) {
    const wrapEl = document.getElementById('volume-chart-wrap');
    const chartEl = document.getElementById('volume-chart');
    const tooltipEl = document.getElementById('volume-chart-tooltip');
    if (!wrapEl || !chartEl || !tooltipEl || tooltipEl.hidden) return;

    const colEl = chartEl.querySelector(`.bar-col[data-chart-date="${dateKey}"]`);
    if (!colEl) return;

    const wrapRect = wrapEl.getBoundingClientRect();
    const colRect = colEl.getBoundingClientRect();
    const tipWidth = tooltipEl.offsetWidth;
    const tipHeight = tooltipEl.offsetHeight;

    const colCenterX = (colRect.left - wrapRect.left) + (colRect.width / 2);
    const maxLeft = Math.max(0, wrapRect.width - tipWidth);
    const left = Math.max(0, Math.min(maxLeft, colCenterX - (tipWidth / 2)));

    tooltipEl.style.insetInlineStart = `${Math.round(left)}px`;
    const arrowX = Math.max(14, Math.min(tipWidth - 14, colCenterX - left));
    tooltipEl.style.setProperty('--arrow-x', `${Math.round(arrowX)}px`);

    const spaceAbove = wrapRect.top;
    tooltipEl.classList.toggle('is-below', spaceAbove < tipHeight + 16);
  }

  function hideVolumeChartTooltip({ clearPin = false } = {}) {
    const tooltipEl = document.getElementById('volume-chart-tooltip');
    const chartEl = document.getElementById('volume-chart');
    if (clearPin) volumeChartPinnedKey = null;
    volumeChartActiveKey = null;
    if (tooltipEl) {
      tooltipEl.hidden = true;
      tooltipEl.classList.remove('is-pinned', 'is-below');
    }
    if (chartEl) {
      chartEl.querySelectorAll('.bar-col.is-active').forEach(btn => {
        btn.classList.remove('is-active');
        btn.setAttribute('aria-expanded', 'false');
      });
    }
  }

  function renderLoadCalendar() {
    const gridEl = document.getElementById('load-calendar-grid');
    const detailEl = document.getElementById('load-calendar-detail');
    const monthLabelEl = document.getElementById('calendar-month-label');
    if (!gridEl || !detailEl) return;

    const todayKey = toLocalDateKey(new Date());
    if (!selectedCalendarDateKey) {
      selectedCalendarDateKey = todayKey;
    }

    const year = calendarMonthDate.getFullYear();
    const month = calendarMonthDate.getMonth();
    if (monthLabelEl) {
      monthLabelEl.textContent = calendarMonthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    }

    const { sessions, basketballSchedule } = appState;
    const sessionsByDate = new Map();
    const manualCourtDates = new Set();
    for (const s of sessions) {
      const k = toLocalDateKey(s.completedAt);
      if (!sessionsByDate.has(k)) sessionsByDate.set(k, []);
      sessionsByDate.get(k).push(s);
      if (s.workoutId === 'day-pickup') manualCourtDates.add(k);
    }

    const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Mon = 0
    const gridStart = new Date(year, month, 1 - startOffset, 12, 0, 0, 0);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const headerHtml = WEEKDAY_MON_FIRST.map(dow =>
      `<div class="cal-dow" role="columnheader">${WEEKDAY_SHORT[dow]}</div>`
    ).join('');

    const cellsHtml = [];
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i, 12, 0, 0, 0);
      const dateKey = toLocalDateKey(d);
      const inMonth = d.getMonth() === month;
      const isToday = dateKey === todayKey;
      const isSelected = dateKey === selectedCalendarDateKey;

      const daySessions = sessionsByDate.get(dateKey) || [];
      const hasPlyo = daySessions.some(s => s.workoutId !== 'day-pickup');
      const hasManualCourt = daySessions.some(s => s.workoutId === 'day-pickup');
      const bball = getBasketballStatusForDate(basketballSchedule, dateKey, manualCourtDates);

      const dots = [];
      if (hasPlyo) {
        dots.push('<span class="cal-dot cal-dot-plyo" title="Plyo session"></span>');
      }
      if (hasManualCourt || (bball.scheduled && !bball.cancelled)) {
        const cls = (hasManualCourt || bball.completed) ? 'cal-dot-bball' : 'cal-dot-bball is-upcoming';
        dots.push(`<span class="cal-dot ${cls}" title="${escapeHtml(bball.label || 'Basketball')}"></span>`);
      } else if (bball.scheduled && bball.cancelled) {
        dots.push('<span class="cal-dot cal-dot-cancelled" title="Cancelled basketball practice"></span>');
      }

      const cellClasses = [
        'cal-cell',
        inMonth ? '' : 'is-outside',
        isToday ? 'is-today' : '',
        isSelected ? 'is-selected' : '',
        bball.scheduled && !bball.cancelled ? 'has-bball' : '',
        bball.scheduled && bball.cancelled ? 'is-cancelled' : ''
      ].filter(Boolean).join(' ');

      cellsHtml.push(`<button type="button" class="${cellClasses}" data-cal-date="${dateKey}" aria-pressed="${isSelected}" aria-label="${escapeHtml(formatDateShort(d.toISOString()))}">
        <span class="cal-day-num">${d.getDate()}</span>
        <span class="cal-dots">${dots.join('')}</span>
      </button>`);
    }

    gridEl.innerHTML = headerHtml + cellsHtml.join('');

    // Render selected day detail strip
    const selDt = parseDateKey(selectedCalendarDateKey) || new Date();
    const selWeekStart = getWeekStartKey(selectedCalendarDateKey);
    const isWeekCancelled = Boolean(
      basketballSchedule?.cancelledWeeks && basketballSchedule.cancelledWeeks.includes(selWeekStart)
    );
    const hasPracticeInSchedule = Boolean(
      basketballSchedule?.enabled && Array.isArray(basketballSchedule.days) && basketballSchedule.days.length > 0
    );
    const bball = getBasketballStatusForDate(basketballSchedule, selectedCalendarDateKey, manualCourtDates);
    const daySessions = sessionsByDate.get(selectedCalendarDateKey) || [];
    const selHasManualCourt = daySessions.some(s => s.workoutId === 'day-pickup');
    const selWarmupDone = isCourtWarmupDone(selectedCalendarDateKey);

    const itemsHtml = [];

    if (bball.scheduled) {
      const statusText = bball.cancelled
        ? (bball.cancelledByWeek ? 'Cancelled (Holiday week) — free for normal training' : 'Cancelled — free for normal training')
        : (bball.completed ? 'Completed · counted in load' : `Scheduled · ${bball.startTime}–${bball.endTime}`);
      const badgeCls = bball.cancelled ? 'cal-badge-cancelled' : 'cal-badge-bball';
      itemsHtml.push(`<div class="cal-detail-row">
        <div class="cal-detail-info">
          <span class="cal-detail-title">
            <span class="cal-badge ${badgeCls}">${bball.cancelled ? 'Cancelled' : 'Basketball'}</span>
            ${escapeHtml(bball.label)} · ${bball.durationMinutes}m
          </span>
          <span class="cal-detail-meta">${escapeHtml(statusText)}</span>
        </div>
        <div class="cal-detail-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-cal-toggle-date="${selectedCalendarDateKey}" data-next-cancelled="${bball.cancelled ? 'false' : 'true'}">
            ${bball.cancelled ? 'Restore Day' : 'Cancel Day'}
          </button>
        </div>
      </div>`);
    }

    if ((bball.scheduled && !bball.cancelled) || selHasManualCourt || selWarmupDone) {
      itemsHtml.push(`<div class="cal-detail-row">
        <div class="cal-detail-info">
          <span class="cal-detail-title">
            <span class="cal-badge ${selWarmupDone ? 'cal-badge-done' : 'cal-badge-muted'}">${selWarmupDone ? 'Done' : 'Not done'}</span>
            Court Warmup
          </span>
          <span class="cal-detail-meta">${selWarmupDone ? 'Pre-court warmup completed' : 'Pre-court warmup not marked done'}</span>
        </div>
        <div class="cal-detail-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-cal-toggle-warmup="${selectedCalendarDateKey}" data-next-done="${selWarmupDone ? 'false' : 'true'}">
            ${selWarmupDone ? 'Mark Not Done' : 'Mark Done'}
          </button>
        </div>
      </div>`);
    }

    for (const s of daySessions) {
      const mins = Math.max(1, Math.round((s.durationSeconds || 0) / 60));
      const isCourt = s.workoutId === 'day-pickup';
      const soreness = Number.isFinite(Number(s.kneeSoreness)) ? Number(s.kneeSoreness) : 0;
      itemsHtml.push(`<div class="cal-detail-row">
        <div class="cal-detail-info">
          <span class="cal-detail-title">
            <span class="cal-badge ${isCourt ? 'cal-badge-bball' : 'cal-badge-plyo'}">${escapeHtml(s.workoutCode)}</span>
            ${escapeHtml(s.workoutTitle)} · ${mins}m
          </span>
          <span class="cal-detail-meta">${s.totalContacts || 0} contacts · RPE ${s.rpe} · Knees ${soreness}/10</span>
          ${s.notes ? `<span class="history-notes">${escapeHtml(s.notes)}</span>` : ''}
        </div>
        <div class="cal-detail-actions">
          <button type="button" class="icon-btn icon-btn-sm" data-edit-session="${escapeHtml(s.id)}" aria-label="Edit session" title="Edit session">${ICONS.edit}</button>
        </div>
      </div>`);
    }

    if (itemsHtml.length === 0) {
      itemsHtml.push(`<p class="cal-detail-empty">Open day — great slot for plyo training or recovery.</p>`);
    }

    const weekActionHtml = hasPracticeInSchedule
      ? `<button type="button" class="btn btn-ghost btn-sm" data-cal-toggle-week="${selWeekStart}" data-next-cancelled="${isWeekCancelled ? 'false' : 'true'}">
          ${isWeekCancelled ? 'Restore Week' : 'Cancel Week (Holiday)'}
        </button>`
      : '';

    detailEl.innerHTML = `
      <div class="cal-detail-head">
        <div class="section-title-group">
          <span class="cal-detail-date">${escapeHtml(formatDateShort(selDt.toISOString()))}</span>
          ${selectedCalendarDateKey === todayKey ? '<span class="cal-today-tag">Today</span>' : ''}
          ${isWeekCancelled ? `<span class="cal-holiday-tag">Holiday week (${escapeHtml(formatWeekRange(selWeekStart))})</span>` : ''}
        </div>
        <div class="cal-detail-head-actions">
          ${weekActionHtml}
          <button type="button" class="btn btn-primary btn-sm" data-cal-quick-log>Log Plyo</button>
        </div>
      </div>
      <div class="cal-detail-body">${itemsHtml.join('')}</div>
    `;
  }

  function renderPlanView() {
    document.getElementById('phase-grid').innerHTML = appState.phases.map(p => {
      const isCurrent = p.id === appState.currentPhaseId;
      return `<div class="phase-row">
        <div class="phase-info">
          <span class="phase-title">${escapeHtml(p.weeks)} — ${escapeHtml(p.name)}</span>
          <span class="phase-meta">${escapeHtml(p.focus)} (${escapeHtml(p.targetWeeklyMinutes)})</span>
        </div>
        <button type="button" class="btn btn-sm ${isCurrent ? 'btn-primary' : 'btn-ghost'}" data-set-phase="${escapeHtml(p.id)}">
          ${isCurrent ? 'Active' : 'Select'}
        </button>
      </div>`;
    }).join('');

    const tbody = document.getElementById('plan-weekly-split-body');
    if (tbody) {
      const schedule = appState.basketballSchedule;
      const bballDays = schedule && schedule.enabled && Array.isArray(schedule.days)
        ? new Set(schedule.days)
        : new Set();
      const bballMins = getScheduleDurationMinutes(schedule);
      const bballTimeStr = schedule ? `${schedule.startTime}–${schedule.endTime}` : '20:00–21:30';

      const plyoTemplates = [
        { session: 'Day A — Two-Foot Elasticity', time: '40m' },
        { session: 'Day B — Unilateral Power', time: '38m' },
        { session: 'Day C — Approach & Reactive', time: '42m' }
      ];
      const targetPlyo = Math.min(3, Math.max(1, Number(appState.athleteProfile?.targetSessionsPerWeek) || 3));

      // Pick best non-basketball days spaced across Mon-Sun
      const freeDays = WEEKDAY_MON_FIRST.filter(d => !bballDays.has(d));
      const chosenPlyoDays = new Set();
      if (freeDays.length > 0) {
        const step = freeDays.length / targetPlyo;
        for (let i = 0; i < Math.min(targetPlyo, freeDays.length); i++) {
          chosenPlyoDays.add(freeDays[Math.floor(i * step)]);
        }
      }

      let plyoIdx = 0;
      tbody.innerHTML = WEEKDAY_MON_FIRST.map(dow => {
        const dayName = WEEKDAY_SHORT[dow];
        if (bballDays.has(dow)) {
          return `<tr>
            <th scope="row">${dayName}</th>
            <td><span class="cal-badge cal-badge-bball">Basketball</span> ${escapeHtml(schedule.label || 'Basketball Practice')} (${escapeHtml(bballTimeStr)})</td>
            <td>${bballMins}m</td>
          </tr>`;
        }
        if (chosenPlyoDays.has(dow) && plyoIdx < plyoTemplates.length) {
          const tpl = plyoTemplates[plyoIdx++];
          return `<tr><th scope="row">${dayName}</th><td>${escapeHtml(tpl.session)}</td><td>${tpl.time}</td></tr>`;
        }
        return `<tr><th scope="row">${dayName}</th><td>Rest / Mobility</td><td>0m</td></tr>`;
      }).join('');
    }
  }

  function renderJumpView() {
    const { jumpTests, athleteProfile } = appState;
    const standingReach = athleteProfile.standingReachInches || 100;
    const rimHeight = athleteProfile.rimHeightInches || 120;
    const dunkTarget = rimHeight + 6;

    const bestTest = jumpTests.reduce((best, t) => (!best || t.verticalInches > best.verticalInches ? t : best), null);
    const bestTouch = bestTest ? bestTest.maxTouchInches : standingReach;
    const toRim = Math.max(0, Number((rimHeight - bestTouch).toFixed(1)));
    const toDunk = Math.max(0, Number((dunkTarget - bestTouch).toFixed(1)));

    document.getElementById('jump-summary-grid').innerHTML = `
      <div class="stat-cell">
        <span class="stat-val">${bestTest ? formatLength(bestTest.verticalInches) : '—'}</span>
        <span class="stat-lbl">Best Vert</span>
      </div>
      <div class="stat-cell">
        <span class="stat-val">${formatLength(standingReach)}</span>
        <span class="stat-lbl">Reach</span>
      </div>
      <div class="stat-cell">
        <span class="stat-val">${bestTest ? (toRim === 0 ? 'Rim!' : formatLength(toRim)) : '—'}</span>
        <span class="stat-lbl">To Rim</span>
      </div>
      <div class="stat-cell">
        <span class="stat-val">${bestTest ? (toDunk === 0 ? 'Dunk!' : formatLength(toDunk)) : '—'}</span>
        <span class="stat-lbl">To Dunk</span>
      </div>
    `;

    const pct = Math.min(100, Math.max(5, Math.round(((bestTouch - standingReach) / (dunkTarget - standingReach)) * 100)));
    document.getElementById('rim-gauge').innerHTML = `
      <div class="rim-track-wrap">
        <div class="rim-track" role="progressbar" aria-valuenow="${bestTest ? pct : 0}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress toward dunk touch">
          <div class="rim-progress" style="inline-size:${bestTest ? pct : 0}%"></div>
        </div>
        <div class="rim-labels">
          <span>Reach ${formatLength(standingReach, { decimals: 0 })}</span>
          <span>Rim ${formatLength(rimHeight, { decimals: 0 })}</span>
          <span>Dunk ${formatLength(dunkTarget, { decimals: 0 })}</span>
        </div>
      </div>
    `;

    const hist = document.getElementById('jump-history-list');
    if (jumpTests.length === 0) {
      hist.innerHTML = `<p class="empty-state">No jump tests logged yet.</p>`;
    } else {
      const metric = isMetric();
      hist.innerHTML = `<ul class="history-list">
        ${jumpTests.map(t => {
          const vertIn = Number(Number(t.verticalInches).toFixed(1));
          const vertCm = inchesToCm(t.verticalInches, 1);
          const primaryVert = metric ? `${vertCm} cm (${vertIn}")` : `${vertIn}" (${Math.round(t.verticalInches * CM_PER_INCH)} cm)`;
          const touchStr = formatLength(t.maxTouchInches);
          return `<li class="history-item">
          <div class="history-main">
            <span class="history-title">${primaryVert} · ${escapeHtml(t.type)}</span>
            <span class="history-meta">${escapeHtml(formatDateShort(t.date))} · Touch ${touchStr}</span>
          </div>
          <button type="button" class="icon-btn" data-delete-jump="${escapeHtml(t.id)}" aria-label="Delete jump test">${ICONS.trash}</button>
        </li>`;
        }).join('')}
      </ul>`;
    }
  }

  function renderUnitSwitcher() {
    const unit = getUnitSystem();
    const switcher = document.getElementById('unit-switcher');
    if (switcher) {
      switcher.dataset.selected = unit;
      switcher.querySelectorAll('[data-unit-system]').forEach(btn => {
        const active = btn.dataset.unitSystem === unit;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
        btn.tabIndex = active ? 0 : -1;
      });
    }
    const summaryEl = document.getElementById('unit-system-summary');
    if (summaryEl) {
      summaryEl.textContent = unit === 'metric' ? 'Centimeters & kilograms' : 'Inches & pounds';
    }
  }

  async function setUnitSystem(nextUnit) {
    if (nextUnit !== 'metric' && nextUnit !== 'imperial') return;
    if (!appState?.athleteProfile) return;
    const prevUnit = getUnitSystem();
    if (nextUnit === prevUnit) return;

    const switcher = document.getElementById('unit-switcher');
    if (switcher) {
      switcher.classList.add('is-switching');
      clearTimeout(setUnitSystem._animT);
      setUnitSystem._animT = setTimeout(() => switcher.classList.remove('is-switching'), 400);
    }

    if (navigator.vibrate) {
      try { navigator.vibrate(10); } catch {}
    }

    // Optimistic update so the switcher and values transition immediately
    appState.athleteProfile.unitSystem = nextUnit;
    renderJumpView();
    renderProfileView({ forceInputs: true });

    try {
      appState = await api('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({ unitSystem: nextUnit })
      });
      renderJumpView();
      renderProfileView({ forceInputs: true });
      showToast(nextUnit === 'metric' ? 'Switched to Metric (cm · kg)' : 'Switched to Imperial (in · lb)');
    } catch (err) {
      appState.athleteProfile.unitSystem = prevUnit;
      renderJumpView();
      renderProfileView({ forceInputs: true });
      showToast(err.message || 'Could not update unit preference');
    }
  }

  function renderStorageSettings() {
    const storage = window.RimReachStorage;
    if (!storage) return;
    const mode = storage.getStorageMode() || 'cloud';
    const isDevice = mode === 'device';

    const summary = document.getElementById('storage-mode-summary');
    if (summary) {
      summary.textContent = isDevice ? 'Saved on this device (offline)' : 'Cloud sync (Massimo PostgreSQL)';
    }

    document.querySelectorAll('#storage-switcher [data-storage-mode]').forEach(btn => {
      const active = btn.dataset.storageMode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });

    const serverUrlInput = document.getElementById('profile-server-url');
    if (serverUrlInput && document.activeElement !== serverUrlInput) {
      serverUrlInput.value = storage.getCloudServerUrl() || window.location.origin;
    }

    const syncToCloudBtn = document.getElementById('btn-sync-device-to-cloud');
    if (syncToCloudBtn) {
      syncToCloudBtn.hidden = isDevice || !storage.hasLocalData();
    }

    const copyToDeviceBtn = document.getElementById('btn-copy-cloud-to-device');
    if (copyToDeviceBtn) {
      copyToDeviceBtn.hidden = isDevice || !appState;
    }

    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.hidden = isDevice;
    }
  }

  function renderProfileView({ forceInputs = false } = {}) {
    renderStorageSettings();
    renderUnitSwitcher();

    const equipment = Array.isArray(appState.equipment) ? appState.equipment : [];
    const ownedItems = equipment.filter(e => e.owned);
    const availableCount = equipment.length - ownedItems.length;

    const summaryEl = document.getElementById('equipment-summary');
    if (summaryEl) {
      summaryEl.textContent = `${ownedItems.length}/${equipment.length} added`;
    }

    const addEqBtn = document.getElementById('btn-open-add-equipment');
    if (addEqBtn) {
      addEqBtn.disabled = availableCount === 0;
      addEqBtn.title = availableCount === 0 ? 'All program equipment added' : 'Add equipment from catalog';
    }

    const listEl = document.getElementById('equipment-list');
    if (listEl) {
      if (ownedItems.length === 0) {
        listEl.innerHTML = `<li class="equipment-empty">
          <p class="empty-state">No equipment added yet. Tap <strong>Add</strong> to pick gear from the program catalog.</p>
        </li>`;
      } else {
        listEl.innerHTML = ownedItems.map(item => {
          const catLabel = EQUIPMENT_CATEGORY_LABELS[item.category] || 'Other';
          const chipsHtml = renderEquipmentConfigChips(item);
          const modelBadge = item.configType === 'vest' && item.config?.label
            ? `<span class="equipment-badge is-owned">${escapeHtml(item.config.label)}</span>`
            : '';
          return `<li class="equipment-row is-owned">
            <div class="equipment-main">
              <div class="equipment-title-line">
                <span class="equipment-name">${escapeHtml(item.name)}</span>
                ${modelBadge}
                <span class="equipment-badge">${escapeHtml(catLabel)}</span>
              </div>
              ${item.description ? `<p class="equipment-notes">${escapeHtml(item.description)}</p>` : ''}
              ${chipsHtml}
            </div>
            <div class="equipment-controls">
              <button type="button" class="icon-btn" data-edit-equipment="${escapeHtml(item.id)}" aria-label="Configure ${escapeHtml(item.name)}" title="Configure">
                ${ICONS.edit}
              </button>
              <button type="button" class="icon-btn" data-remove-equipment="${escapeHtml(item.id)}" aria-label="Remove ${escapeHtml(item.name)}" title="Remove">
                ${ICONS.trash}
              </button>
            </div>
          </li>`;
        }).join('');
      }
    }

    const profile = appState.athleteProfile || {};
    const metric = isMetric();
    const heightIn = profile.heightInches || 76;
    const reachIn = profile.standingReachInches || 100;
    const rimIn = profile.rimHeightInches || 120;
    const targetSessions = profile.targetSessionsPerWeek || 3;

    const unitTag = metric ? 'cm' : 'in';
    const heightLbl = document.getElementById('label-profile-height');
    if (heightLbl) heightLbl.textContent = `Height (${unitTag})`;
    const reachLbl = document.getElementById('label-profile-reach');
    if (reachLbl) reachLbl.textContent = `Standing Reach (${unitTag})`;
    const rimLbl = document.getElementById('label-profile-rim');
    if (rimLbl) rimLbl.textContent = `Rim Height (${unitTag})`;

    const heightInput = document.getElementById('profile-height');
    if (heightInput) {
      heightInput.min = metric ? '140' : '55';
      heightInput.max = metric ? '229' : '90';
      if (forceInputs || document.activeElement !== heightInput) {
        heightInput.value = metric ? inchesToCm(heightIn, 1) : Number(heightIn.toFixed(1));
      }
    }
    const reachInput = document.getElementById('profile-reach');
    if (reachInput) {
      reachInput.min = metric ? '178' : '70';
      reachInput.max = metric ? '305' : '120';
      if (forceInputs || document.activeElement !== reachInput) {
        reachInput.value = metric ? inchesToCm(reachIn, 1) : Number(reachIn.toFixed(1));
      }
    }
    const rimInput = document.getElementById('profile-rim');
    if (rimInput) {
      rimInput.min = metric ? '244' : '96';
      rimInput.max = metric ? '335' : '132';
      if (forceInputs || document.activeElement !== rimInput) {
        rimInput.value = metric ? inchesToCm(rimIn, 1) : Number(rimIn.toFixed(1));
      }
    }
    const sessionsInput = document.getElementById('profile-sessions');
    if (sessionsInput && (forceInputs || document.activeElement !== sessionsInput)) sessionsInput.value = targetSessions;

    const previewEl = document.getElementById('profile-cm-preview');
    if (previewEl) {
      previewEl.textContent = metric
        ? `${formatFeetInches(heightIn)} (${Number(heightIn.toFixed(1))}") · Reach ${Number(reachIn.toFixed(1))}"`
        : `${Math.round(heightIn * CM_PER_INCH)} cm · Reach ${Math.round(reachIn * CM_PER_INCH)} cm`;
    }

    renderBasketballScheduleProfile();
  }

  function updateBasketballDurationPreview() {
    const startVal = document.getElementById('bball-start-time')?.value || '20:00';
    const endVal = document.getElementById('bball-end-time')?.value || '21:30';
    const contactsVal = Number(document.getElementById('bball-contacts')?.value) || 0;
    const previewEl = document.getElementById('bball-duration-preview');
    if (!previewEl) return;

    const startMin = parseTimeMinutes(startVal);
    const endMin = parseTimeMinutes(endVal);
    if (startMin === null || endMin === null || endMin <= startMin) {
      previewEl.textContent = 'End time must be after start time';
      return;
    }
    const dur = endMin - startMin;
    const daysCount = bballDraftDays ? bballDraftDays.size : (appState?.basketballSchedule?.days?.length || 0);
    previewEl.textContent = `${dur} min / session · ${daysCount * dur} min/wk · ~${contactsVal} contacts`;
  }

  function renderBasketballScheduleProfile() {
    const schedule = appState?.basketballSchedule;
    if (!schedule) return;

    const enabledInput = document.getElementById('bball-enabled');
    if (enabledInput) enabledInput.checked = Boolean(schedule.enabled);

    const formEl = document.getElementById('form-bball-schedule');
    if (formEl) formEl.classList.toggle('is-disabled', !schedule.enabled);

    const orderedDays = WEEKDAY_MON_FIRST.filter(d => (schedule.days || []).includes(d));
    const dayLabels = orderedDays.map(d => WEEKDAY_SHORT[d]).join(', ');
    const dur = getScheduleDurationMinutes(schedule);
    const summaryEl = document.getElementById('bball-schedule-summary');
    if (summaryEl) {
      summaryEl.textContent = schedule.enabled && orderedDays.length > 0
        ? `${dayLabels} · ${schedule.startTime}–${schedule.endTime} (${dur}m)`
        : 'Off';
    }

    bballDraftDays = new Set(schedule.days || []);
    document.querySelectorAll('[data-bball-day]').forEach(btn => {
      const dow = Number(btn.dataset.bballDay);
      const active = bballDraftDays.has(dow);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const startInput = document.getElementById('bball-start-time');
    if (startInput && document.activeElement !== startInput) startInput.value = schedule.startTime || '20:00';
    const endInput = document.getElementById('bball-end-time');
    if (endInput && document.activeElement !== endInput) endInput.value = schedule.endTime || '21:30';
    const contactsInput = document.getElementById('bball-contacts');
    if (contactsInput && document.activeElement !== contactsInput) contactsInput.value = schedule.estimatedContacts ?? 90;

    const holidayDateInput = document.getElementById('bball-holiday-date');
    if (holidayDateInput && !holidayDateInput.value) {
      holidayDateInput.value = toLocalDateKey(new Date());
    }

    updateBasketballDurationPreview();

    const cancelledListEl = document.getElementById('bball-cancelled-list');
    if (cancelledListEl) {
      const weeks = Array.isArray(schedule.cancelledWeeks) ? schedule.cancelledWeeks : [];
      const dates = Array.isArray(schedule.cancelledDates) ? schedule.cancelledDates : [];
      if (weeks.length === 0 && dates.length === 0) {
        cancelledListEl.innerHTML = '<span class="meta-inline">No cancelled weeks or days.</span>';
      } else {
        const chips = [
          ...weeks.map(w => `<span class="holiday-chip">
            <span>Week ${escapeHtml(formatWeekRange(w))}</span>
            <button type="button" class="holiday-chip-remove" data-restore-week="${escapeHtml(w)}" aria-label="Restore week ${escapeHtml(formatWeekRange(w))}" title="Restore week">${ICONS.close}</button>
          </span>`),
          ...dates.map(d => {
            const dt = parseDateKey(d);
            const label = dt ? formatDateShort(dt.toISOString()) : d;
            return `<span class="holiday-chip">
              <span>${escapeHtml(label)}</span>
              <button type="button" class="holiday-chip-remove" data-restore-date="${escapeHtml(d)}" aria-label="Restore ${escapeHtml(label)}" title="Restore day">${ICONS.close}</button>
            </span>`;
          })
        ];
        cancelledListEl.innerHTML = chips.join('');
      }
    }
  }

  const TAB_ORDER = ['train', 'load', 'plan', 'jump', 'profile'];
  let currentView = 'train';
  let activeTabTransitionId = 0;
  let isNavPillDragging = false;
  let suppressNextNavClick = false;

  function positionMobileNavPill(view, { immediate = false } = {}) {
    const nav = document.getElementById('mobile-nav');
    const pill = document.getElementById('mobile-nav-pill');
    if (!nav || !pill || nav.offsetWidth === 0) return;

    const btn = nav.querySelector(`.mobile-nav-btn[data-view="${CSS.escape(view)}"]`);
    if (!btn) return;

    const x = btn.offsetLeft;
    const width = btn.offsetWidth;

    if (immediate) {
      nav.classList.add('is-no-transition');
    }

    pill.style.setProperty('--pill-width', `${width}px`);
    pill.style.setProperty('--pill-x', `${x}px`);
    pill.style.setProperty('--pill-sx', '1');
    pill.style.setProperty('--pill-sy', '1');

    if (immediate) {
      void pill.offsetWidth;
      requestAnimationFrame(() => {
        nav.classList.remove('is-no-transition');
      });
    }
  }

  function applyFallbackHorizontalSlide(view, direction, applyDom) {
    applyDom();
    const panel = document.querySelector(`[data-panel="${CSS.escape(view)}"]`);
    if (!panel) return;
    panel.classList.remove('is-slide-in-right', 'is-slide-in-left');
    void panel.offsetWidth;
    const cls = direction === 'forward' ? 'is-slide-in-right' : 'is-slide-in-left';
    panel.classList.add(cls);
    panel.addEventListener('animationend', () => {
      panel.classList.remove(cls);
    }, { once: true });
  }

  function switchView(view, options = {}) {
    if (!TAB_ORDER.includes(view)) return;

    const prevView = currentView;
    if (view === prevView) {
      if (!isNavPillDragging) positionMobileNavPill(view);
      return;
    }

    const prevIdx = TAB_ORDER.indexOf(prevView);
    const nextIdx = TAB_ORDER.indexOf(view);
    const direction = nextIdx > prevIdx ? 'forward' : 'backward';
    currentView = view;

    const applyDom = () => {
      document.querySelectorAll('[data-panel]').forEach(panel => {
        panel.hidden = panel.dataset.panel !== view;
      });
      updateTimerStripVisibility();
      document.querySelectorAll('[data-view]').forEach(btn => {
        const active = btn.dataset.view === view;
        btn.classList.toggle('is-active', active);
        if (active) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });
      const titles = {
        train: 'Train | RimReach',
        load: 'Load | RimReach',
        plan: 'Plan | RimReach',
        jump: 'Jump | RimReach',
        profile: 'Profile | RimReach'
      };
      document.title = titles[view] || 'RimReach';
      if (!isNavPillDragging) {
        positionMobileNavPill(view);
      }
    };

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || options.animate === false) {
      applyDom();
      return;
    }

    const supportsTypedViewTransition =
      typeof document.startViewTransition === 'function' &&
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('selector(:active-view-transition-type(forward))');

    if (supportsTypedViewTransition && !isNavPillDragging) {
      const myId = ++activeTabTransitionId;
      document.documentElement.classList.add('is-tab-transitioning');
      try {
        const vt = document.startViewTransition({
          update: applyDom,
          types: [direction]
        });
        vt.finished.catch(() => {}).finally(() => {
          if (myId === activeTabTransitionId) {
            document.documentElement.classList.remove('is-tab-transitioning');
          }
        });
        return;
      } catch {
        if (myId === activeTabTransitionId) {
          document.documentElement.classList.remove('is-tab-transitioning');
        }
      }
    }

    applyFallbackHorizontalSlide(view, direction, applyDom);
  }

  function initFloatingMobileNav() {
    const nav = document.getElementById('mobile-nav');
    const pill = document.getElementById('mobile-nav-pill');
    if (!nav || !pill) return;

    const buttons = Array.from(nav.querySelectorAll('.mobile-nav-btn'));
    if (buttons.length === 0) return;

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        if (!isNavPillDragging && nav.offsetWidth > 0) {
          positionMobileNavPill(currentView, { immediate: true });
        }
      });
      ro.observe(nav);
    } else {
      window.addEventListener('resize', () => {
        if (!isNavPillDragging) positionMobileNavPill(currentView, { immediate: true });
      });
    }

    let activePointerId = null;
    let holdTimer = null;
    let navRect = null;
    let padLeft = 5;
    let innerWidth = 0;
    let slots = [];
    let pillWidth = 0;
    let grabOffsetX = 0;
    let startX = 0;
    let lastX = 0;
    let lastTime = 0;

    function measureNav() {
      navRect = nav.getBoundingClientRect();
      padLeft = parseFloat(getComputedStyle(nav).paddingLeft) || 5;
      innerWidth = Math.max(0, navRect.width - padLeft * 2);
      slots = buttons.map(b => {
        const left = b.offsetLeft;
        const width = b.offsetWidth;
        return {
          view: b.dataset.view,
          left,
          right: left + width,
          width
        };
      });
      const activeSlot = slots.find(s => s.view === currentView) || slots[0];
      pillWidth = activeSlot ? activeSlot.width : innerWidth / buttons.length;
      return activeSlot;
    }

    function applyRubberBand(x, maxX) {
      if (x < 0) return Math.max(-8, x * 0.22);
      if (x > maxX) return Math.min(maxX + 8, maxX + (x - maxX) * 0.22);
      return x;
    }

    function beginDrag(initialX) {
      if (isNavPillDragging) return;
      isNavPillDragging = true;
      nav.classList.add('is-dragging');
      try {
        nav.setPointerCapture(activePointerId);
      } catch {}
      pill.style.setProperty('--pill-width', `${pillWidth}px`);
      pill.style.setProperty('--pill-x', `${initialX}px`);
      pill.style.setProperty('--pill-sx', '1.08');
      pill.style.setProperty('--pill-sy', '1.1');
      if (navigator.vibrate) {
        try { navigator.vibrate(8); } catch {}
      }
    }

    function checkOverlapAndSwitch(clampedX) {
      if (pillWidth <= 0 || slots.length === 0) return;
      const pillLeft = clampedX;
      const pillRight = clampedX + pillWidth;

      let bestSlot = null;
      let bestOverlap = -1;
      let currentOverlap = 0;

      for (const s of slots) {
        const overlap = Math.max(0, Math.min(pillRight, s.right) - Math.max(pillLeft, s.left));
        if (s.view === currentView) currentOverlap = overlap;
        if (overlap > bestOverlap) {
          bestOverlap = overlap;
          bestSlot = s;
        }
      }

      if (bestSlot && bestSlot.view !== currentView && bestOverlap > currentOverlap) {
        switchView(bestSlot.view);
        if (navigator.vibrate) {
          try { navigator.vibrate(10); } catch {}
        }
      }
    }

    nav.addEventListener('pointerdown', e => {
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const activeSlot = measureNav();
      if (!activeSlot || innerWidth <= 0) return;

      activePointerId = e.pointerId;
      startX = e.clientX;
      lastX = e.clientX;
      lastTime = performance.now();

      const pressedBtn = e.target.closest('.mobile-nav-btn');
      const pressedOnActive = Boolean(pressedBtn && pressedBtn.dataset.view === currentView);

      if (pressedOnActive) {
        grabOffsetX = e.clientX - (navRect.left + padLeft + activeSlot.left);
        clearTimeout(holdTimer);
        holdTimer = setTimeout(() => {
          if (activePointerId === e.pointerId && !isNavPillDragging) {
            beginDrag(activeSlot.left);
          }
        }, 110);
      } else {
        grabOffsetX = pillWidth / 2;
      }
    });

    nav.addEventListener('pointermove', e => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;

      const dx = e.clientX - startX;
      const maxX = Math.max(0, innerWidth - pillWidth);
      const rawX = e.clientX - navRect.left - padLeft - grabOffsetX;

      if (!isNavPillDragging) {
        if (Math.abs(dx) < 5) return;
        clearTimeout(holdTimer);
        holdTimer = null;
        beginDrag(applyRubberBand(rawX, maxX));
      }

      const now = performance.now();
      const dt = Math.max(8, now - lastTime);
      const vx = Math.abs(e.clientX - lastX) / dt;
      const stretch = Math.min(0.12, vx * 0.055);
      const sx = (1.08 + stretch).toFixed(3);
      const sy = (1.1 - stretch * 0.45).toFixed(3);

      const visualX = applyRubberBand(rawX, maxX);
      const clampedX = Math.max(0, Math.min(maxX, rawX));

      pill.style.setProperty('--pill-x', `${visualX}px`);
      pill.style.setProperty('--pill-sx', sx);
      pill.style.setProperty('--pill-sy', sy);

      lastX = e.clientX;
      lastTime = now;

      checkOverlapAndSwitch(clampedX);
    });

    function finishPointer(e) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      clearTimeout(holdTimer);
      holdTimer = null;

      const wasDragging = isNavPillDragging;
      if (wasDragging) {
        isNavPillDragging = false;
        suppressNextNavClick = true;
        setTimeout(() => { suppressNextNavClick = false; }, 60);
        nav.classList.remove('is-dragging');
        try {
          if (nav.hasPointerCapture(e.pointerId)) {
            nav.releasePointerCapture(e.pointerId);
          }
        } catch {}
        positionMobileNavPill(currentView);
      }

      activePointerId = null;
    }

    nav.addEventListener('pointerup', finishPointer);
    nav.addEventListener('pointercancel', finishPointer);

    positionMobileNavPill(currentView, { immediate: true });
  }

  function initDialogFallbacks() {
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', e => { pressedOutside = outside(e, dialog); });
        dialog.addEventListener('pointerup', e => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
      }
    }

    document.querySelectorAll('[data-close-dialog]').forEach(btn => {
      btn.addEventListener('click', () => btn.closest('dialog')?.close('cancel'));
    });
  }

  function openFinishDialog(defaultWorkoutId) {
    const dialog = document.getElementById('dialog-finish-session');
    const select = document.getElementById('finish-workout');
    select.innerHTML = appState.workouts
      .map(w => `<option value="${escapeHtml(w.id)}">${escapeHtml(w.code)} — ${escapeHtml(w.title)}</option>`)
      .join('');
    select.value = defaultWorkoutId || selectedWorkoutId;

    const elapsedMins = Math.max(1, Math.round(getSessionElapsedMs() / 60000));
    const workout = appState.workouts.find(w => w.id === select.value);
    document.getElementById('finish-minutes').value = getSessionElapsedMs() >= 60000
      ? elapsedMins
      : (workout ? workout.targetMinutes : 35);
    document.getElementById('finish-notes').value = '';
    dialog.showModal();
  }

  function openEditSessionDialog(sessionId) {
    const session = (appState?.sessions || []).find(s => s.id === sessionId);
    if (!session) return;

    const dialog = document.getElementById('dialog-edit-session');
    const select = document.getElementById('edit-session-workout');
    const workouts = appState.workouts || [];
    const options = workouts.map(w =>
      `<option value="${escapeHtml(w.id)}">${escapeHtml(w.code)} — ${escapeHtml(w.title)}</option>`
    );
    if (!workouts.some(w => w.id === session.workoutId)) {
      options.unshift(`<option value="${escapeHtml(session.workoutId)}">${escapeHtml(session.workoutCode)} — ${escapeHtml(session.workoutTitle)}</option>`);
    }
    select.innerHTML = options.join('');
    select.value = session.workoutId;

    document.getElementById('edit-session-id').value = session.id;
    document.getElementById('edit-session-date').value = toLocalDateKey(session.completedAt);
    document.getElementById('edit-session-minutes').value = Math.max(1, Math.round((session.durationSeconds || 0) / 60));
    document.getElementById('edit-session-contacts').value = Math.max(0, Math.round(Number(session.totalContacts) || 0));
    document.getElementById('edit-session-rpe').value = Number.isFinite(Number(session.rpe)) ? Number(session.rpe) : 7;
    document.getElementById('edit-session-soreness').value = Number.isFinite(Number(session.kneeSoreness)) ? Number(session.kneeSoreness) : 0;
    document.getElementById('edit-session-notes').value = session.notes || '';

    dialog.showModal();
  }

  const LOAD_EQUIPMENT_IDS = ['weighted-vest', 'dumbbells', 'weight-plates', 'resistance-band'];

  function renderPickerChips(containerId, options, selectedValues, selectedClass = 'is-selected') {
    const container = document.getElementById(containerId);
    if (!container) return;
    const selectedSet = new Set(Array.isArray(selectedValues) ? selectedValues : []);
    container.innerHTML = options.map(([value, label]) => {
      const isSelected = selectedSet.has(value);
      return `<button type="button" class="picker-chip ${isSelected ? selectedClass : ''}" data-picker-value="${escapeHtml(value)}" data-selected-class="${selectedClass}" aria-pressed="${isSelected}">${escapeHtml(label)}</button>`;
    }).join('');
  }

  function readPickerChips(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return [];
    return Array.from(container.querySelectorAll('.picker-chip[aria-pressed="true"]'))
      .map(btn => btn.dataset.pickerValue)
      .filter(Boolean);
  }

  function openEditExerciseDialog(exerciseId) {
    const workout = appState.workouts.find(w => w.id === selectedWorkoutId);
    const ex = workout?.exercises.find(e => e.id === exerciseId);
    if (!ex) return;

    document.getElementById('edit-ex-workout-id').value = workout.id;
    document.getElementById('edit-ex-id').value = ex.id;
    document.getElementById('edit-ex-name').value = ex.name;
    document.getElementById('edit-ex-effort').value = ex.effort || 'controlled';
    document.getElementById('edit-ex-link').value = ex.link || '';
    document.getElementById('edit-ex-sets').value = ex.sets;
    document.getElementById('edit-ex-reps').value = ex.reps;
    document.getElementById('edit-ex-rest').value = ex.restSec;
    document.getElementById('edit-ex-cues').value = ex.cues || '';

    renderPickerChips('edit-ex-muscles', Object.entries(MUSCLE_LABELS), ex.muscles?.primary || [], 'is-selected-muscle');
    renderPickerChips('edit-ex-req-gear', Object.entries(EQUIPMENT_SHORT_LABELS), ex.requiredEquipment || []);
    renderPickerChips(
      'edit-ex-opt-load',
      LOAD_EQUIPMENT_IDS.map(id => [id, EQUIPMENT_SHORT_LABELS[id]]),
      ex.optionalLoad || []
    );

    document.getElementById('dialog-edit-exercise').showModal();
  }

  function updateVestWeightsPreview() {
    const previewEl = document.getElementById('eq-weights-preview');
    const baseInput = document.getElementById('eq-base-kg');
    const plateInput = document.getElementById('eq-plate-kg');
    const countInput = document.getElementById('eq-plate-count');
    if (!previewEl || !baseInput || !plateInput || !countInput) return;

    const unit = isMetric() ? 'kg' : 'lb';
    const steps = computeWeightSteps({
      baseKg: Number(baseInput.value),
      plateKg: Number(plateInput.value),
      plateCount: Number(countInput.value)
    });
    previewEl.textContent = steps.length > 0
      ? `Available steps: ${steps.map(v => `${v} ${unit}`).join(' · ')}`
      : '';
  }

  function renderEquipmentConfigStep(item) {
    eqDialogItemId = item.id;
    document.getElementById('eq-id').value = item.id;
    document.getElementById('eq-step-pick').hidden = true;
    document.getElementById('eq-step-config').hidden = false;
    document.getElementById('btn-eq-back').hidden = eqDialogMode !== 'add';
    document.getElementById('eq-dialog-title').textContent = eqDialogMode === 'add'
      ? `Configure ${item.name}`
      : item.name;
    const submitBtn = document.getElementById('eq-submit-btn');
    submitBtn.hidden = false;
    submitBtn.textContent = eqDialogMode === 'add' ? 'Add Equipment' : 'Save';
    document.getElementById('eq-config-desc').textContent = item.description || '';

    const container = document.getElementById('eq-config-fields');
    const cfg = item.config || {};
    const metric = isMetric();
    const unit = metric ? 'kg' : 'lb';

    switch (item.configType) {
      case 'vest': {
        const activePreset = cfg.preset || 'domyos-6-10';
        const baseVal = metric ? (cfg.baseKg ?? 6) : kgToLb(cfg.baseKg ?? 6, 1);
        const plateVal = metric ? (cfg.plateKg ?? 1) : kgToLb(cfg.plateKg ?? 1, 1);
        container.innerHTML = `
          <div>
            <p class="choice-group-label">Quick preset</p>
            <div class="choice-chips" role="group" aria-label="Weighted vest presets">
              ${VEST_PRESETS.map(p => `<button type="button" class="choice-chip ${activePreset === p.id ? 'is-selected' : ''}" data-vest-preset="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`).join('')}
            </div>
          </div>
          <div class="weight-config-box">
            <input type="hidden" id="eq-vest-preset" value="${escapeHtml(activePreset)}">
            <div class="field">
              <label for="eq-config-label">Model</label>
              <input id="eq-config-label" type="text" value="${escapeHtml(cfg.label || 'Domyos 6–10 kg')}" required>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="eq-base-kg">Base (${unit})</label>
                <input id="eq-base-kg" type="number" step="0.5" min="0" max="${metric ? 100 : 220}" value="${baseVal}" required>
              </div>
              <div class="field">
                <label for="eq-plate-kg">Plate (${unit})</label>
                <input id="eq-plate-kg" type="number" step="0.5" min="0" max="${metric ? 50 : 110}" value="${plateVal}" required>
              </div>
              <div class="field">
                <label for="eq-plate-count">Plates</label>
                <input id="eq-plate-count" type="number" step="1" min="0" max="30" value="${cfg.plateCount ?? 4}" required>
              </div>
            </div>
            <div class="meta-inline" id="eq-weights-preview"></div>
          </div>
        `;
        updateVestWeightsPreview();
        break;
      }
      case 'bands': {
        const selected = new Set(Array.isArray(cfg.levels) ? cfg.levels : ['heavy']);
        container.innerHTML = `
          <div>
            <p class="choice-group-label">Which resistance levels do you have?</p>
            <div class="choice-chips">
              ${BAND_LEVEL_OPTIONS.map(opt => `<label class="choice-chip">
                <input type="checkbox" name="eq-band-level" value="${escapeHtml(opt.value)}" ${selected.has(opt.value) ? 'checked' : ''}>
                <span>${escapeHtml(opt.label)}</span>
              </label>`).join('')}
            </div>
          </div>
        `;
        break;
      }
      case 'dumbbells': {
        const style = cfg.style === 'fixed' ? 'fixed' : 'adjustable';
        const maxVal = metric ? (cfg.maxKg ?? 15) : kgToLb(cfg.maxKg ?? 15, 1);
        container.innerHTML = `
          <div>
            <p class="choice-group-label">Dumbbell type</p>
            <div class="choice-chips">
              <label class="choice-chip">
                <input type="radio" name="eq-db-style" value="adjustable" ${style === 'adjustable' ? 'checked' : ''}>
                <span>Adjustable</span>
              </label>
              <label class="choice-chip">
                <input type="radio" name="eq-db-style" value="fixed" ${style === 'fixed' ? 'checked' : ''}>
                <span>Fixed pair</span>
              </label>
            </div>
          </div>
          <div class="field">
            <label for="eq-db-max">Max weight per dumbbell (${unit})</label>
            <input id="eq-db-max" type="number" step="0.5" min="1" max="${metric ? 100 : 220}" value="${maxVal}" required>
          </div>
        `;
        break;
      }
      case 'box': {
        const selected = new Set(Array.isArray(cfg.heights) ? cfg.heights : ['low', 'medium']);
        container.innerHTML = `
          <div>
            <p class="choice-group-label">Available box / bench heights</p>
            <div class="choice-chips">
              ${BOX_HEIGHT_OPTIONS.map(opt => `<label class="choice-chip">
                <input type="checkbox" name="eq-box-height" value="${escapeHtml(opt.value)}" ${selected.has(opt.value) ? 'checked' : ''}>
                <span>${escapeHtml(opt.label)}</span>
              </label>`).join('')}
            </div>
          </div>
        `;
        break;
      }
      case 'court': {
        const selected = new Set(Array.isArray(cfg.items) ? cfg.items : ['ball', 'rim-10ft']);
        container.innerHTML = `
          <div>
            <p class="choice-group-label">What do you have access to?</p>
            <div class="choice-chips">
              ${COURT_ITEM_OPTIONS.map(opt => `<label class="choice-chip">
                <input type="checkbox" name="eq-court-item" value="${escapeHtml(opt.value)}" ${selected.has(opt.value) ? 'checked' : ''}>
                <span>${escapeHtml(opt.label)}</span>
              </label>`).join('')}
            </div>
          </div>
        `;
        break;
      }
      case 'bar': {
        const loc = cfg.location === 'gym-park' ? 'gym-park' : 'home';
        container.innerHTML = `
          <div>
            <p class="choice-group-label">Where is your pull-up bar?</p>
            <div class="choice-chips">
              <label class="choice-chip">
                <input type="radio" name="eq-bar-loc" value="home" ${loc === 'home' ? 'checked' : ''}>
                <span>Home (doorway / wall)</span>
              </label>
              <label class="choice-chip">
                <input type="radio" name="eq-bar-loc" value="gym-park" ${loc === 'gym-park' ? 'checked' : ''}>
                <span>Gym / Park</span>
              </label>
            </div>
          </div>
        `;
        break;
      }
      case 'plates': {
        const maxVal = metric ? (cfg.maxKg ?? 10) : kgToLb(cfg.maxKg ?? 10, 1);
        container.innerHTML = `
          <div class="field">
            <label for="eq-plates-max">Max plate / kettlebell weight (${unit})</label>
            <input id="eq-plates-max" type="number" step="0.5" min="1" max="${metric ? 200 : 440}" value="${maxVal}" required>
          </div>
        `;
        break;
      }
      default:
        container.innerHTML = '';
    }
  }

  function renderEquipmentPickStep() {
    eqDialogMode = 'add';
    eqDialogItemId = null;
    document.getElementById('eq-id').value = '';
    document.getElementById('eq-step-pick').hidden = false;
    document.getElementById('eq-step-config').hidden = true;
    document.getElementById('btn-eq-back').hidden = true;
    document.getElementById('eq-submit-btn').hidden = true;
    document.getElementById('eq-dialog-title').textContent = 'Add Equipment';

    const available = (appState.equipment || []).filter(e => !e.owned);
    const catalogEl = document.getElementById('eq-catalog-list');
    if (available.length === 0) {
      catalogEl.innerHTML = `<p class="empty-state">You have added all equipment from the RimReach program.</p>`;
      return;
    }

    catalogEl.innerHTML = available.map(item => {
      const catLabel = EQUIPMENT_CATEGORY_LABELS[item.category] || 'Other';
      return `<button type="button" class="catalog-option" data-pick-equipment="${escapeHtml(item.id)}">
        <span class="catalog-option-main">
          <span class="catalog-option-title">
            <span>${escapeHtml(item.name)}</span>
            <span class="equipment-badge">${escapeHtml(catLabel)}</span>
          </span>
          <span class="catalog-option-desc">${escapeHtml(item.description || '')}</span>
        </span>
        <svg class="catalog-option-chevron" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </button>`;
    }).join('');
  }

  function readEquipmentConfigFromForm(item) {
    const metric = isMetric();
    switch (item.configType) {
      case 'vest': {
        const rawBase = Number(document.getElementById('eq-base-kg')?.value);
        const rawPlate = Number(document.getElementById('eq-plate-kg')?.value);
        return {
          preset: document.getElementById('eq-vest-preset')?.value || 'custom',
          label: document.getElementById('eq-config-label')?.value.trim() || 'Weighted Vest',
          baseKg: metric ? rawBase : lbToKg(rawBase),
          plateKg: metric ? rawPlate : lbToKg(rawPlate),
          plateCount: Number(document.getElementById('eq-plate-count')?.value) || 0
        };
      }
      case 'bands': {
        const levels = [...document.querySelectorAll('input[name="eq-band-level"]:checked')].map(el => el.value);
        return { levels: levels.length > 0 ? levels : ['heavy'] };
      }
      case 'dumbbells': {
        const style = document.querySelector('input[name="eq-db-style"]:checked')?.value || 'adjustable';
        const rawMax = Number(document.getElementById('eq-db-max')?.value) || 15;
        return { style, maxKg: metric ? rawMax : lbToKg(rawMax) };
      }
      case 'box': {
        const heights = [...document.querySelectorAll('input[name="eq-box-height"]:checked')].map(el => el.value);
        return { heights: heights.length > 0 ? heights : ['low'] };
      }
      case 'court': {
        const items = [...document.querySelectorAll('input[name="eq-court-item"]:checked')].map(el => el.value);
        return { items: items.length > 0 ? items : ['ball'] };
      }
      case 'bar': {
        const location = document.querySelector('input[name="eq-bar-loc"]:checked')?.value || 'home';
        return { location };
      }
      case 'plates': {
        const rawMax = Number(document.getElementById('eq-plates-max')?.value) || 10;
        return { maxKg: metric ? rawMax : lbToKg(rawMax) };
      }
      default:
        return {};
    }
  }

  function openEquipmentDialog(equipmentId = null) {
    const dialog = document.getElementById('dialog-equipment');
    if (equipmentId) {
      const item = (appState.equipment || []).find(e => e.id === equipmentId);
      if (!item) return;
      eqDialogMode = 'edit';
      renderEquipmentConfigStep(item);
    } else {
      renderEquipmentPickStep();
    }
    dialog.showModal();
  }

  function bindEvents() {
    document.querySelectorAll('[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (suppressNextNavClick && btn.closest('#mobile-nav')) return;
        switchView(btn.dataset.view);
      });
    });

    document.getElementById('btn-toggle-timer').addEventListener('click', toggleSessionTimer);
    document.getElementById('btn-reset-timer').addEventListener('click', resetLiveTimer);
    document.getElementById('btn-finish-session').addEventListener('click', () => openFinishDialog(selectedWorkoutId));
    document.getElementById('btn-quick-log-pickup').addEventListener('click', () => openFinishDialog('day-pickup'));

    const stopRestBtn = document.getElementById('btn-stop-rest');
    if (stopRestBtn) stopRestBtn.addEventListener('click', stopRestTimer);

    const restGoOverlay = document.getElementById('rest-go-overlay');
    if (restGoOverlay) {
      restGoOverlay.addEventListener('click', dismissRestGoOverlay);
    }
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && restGoOverlay && !restGoOverlay.hidden) {
        dismissRestGoOverlay();
      }
    });

    const warmupSwitch = document.getElementById('btn-court-warmup-switch');
    if (warmupSwitch) {
      warmupSwitch.addEventListener('click', () => {
        setCourtWarmupStatus(toLocalDateKey(new Date()), !isCourtWarmupDone());
      });
    }

    document.getElementById('workout-selector').addEventListener('click', e => {
      const btn = e.target.closest('[data-select-workout]');
      if (!btn) return;
      selectedWorkoutId = btn.dataset.selectWorkout;
      if (!liveSession.running && getSessionElapsedMs() === 0) {
        liveSession.workoutId = selectedWorkoutId;
        saveLiveSession();
      }
      renderTimerStrip();
      renderTrainView();
    });

    document.getElementById('exercise-list').addEventListener('click', e => {
      const cancelRestBtn = e.target.closest('[data-cancel-rest]');
      if (cancelRestBtn) {
        stopRestTimer();
        showToast('Rest cancelled');
        return;
      }

      const setBtn = e.target.closest('[data-toggle-set]');
      if (setBtn) {
        const exId = setBtn.dataset.toggleSet;
        const setNum = Number(setBtn.dataset.setNum);
        const restSec = Number(setBtn.dataset.restSec) || 0;
        const arr = liveSession.completedSets[exId] || [];
        const idx = arr.indexOf(setNum);
        if (idx >= 0) {
          arr.splice(idx, 1);
          if (restTarget && restTarget.exerciseId === exId && restTarget.setNum === setNum) {
            stopRestTimer();
          }
        } else {
          arr.push(setNum);
          if (!liveSession.running) {
            liveSession.workoutId = selectedWorkoutId;
            liveSession.running = true;
            liveSession.startedAt = Date.now();
          }
          if (restSec > 0) {
            startRestTimer(restSec, { exerciseId: exId, setNum });
          }
        }
        liveSession.completedSets[exId] = arr;
        saveLiveSession();
        renderTimerStrip();
        renderTrainView();
        return;
      }

      const timeBtn = e.target.closest('[data-time-exercise]');
      if (timeBtn) {
        setActiveExercise(timeBtn.dataset.timeExercise);
        return;
      }

      const cueBtn = e.target.closest('[data-toggle-cue]');
      if (cueBtn) {
        const id = cueBtn.dataset.toggleCue;
        if (expandedCues.has(id)) expandedCues.delete(id);
        else expandedCues.add(id);
        renderExerciseList();
        return;
      }

      const editBtn = e.target.closest('[data-edit-exercise]');
      if (editBtn) {
        openEditExerciseDialog(editBtn.dataset.editExercise);
      }
    });

    document.getElementById('btn-open-add-exercise').addEventListener('click', () => {
      document.getElementById('form-add-exercise').reset();
      renderPickerChips('add-ex-muscles', Object.entries(MUSCLE_LABELS), ['quads', 'glutes'], 'is-selected-muscle');
      renderPickerChips('add-ex-req-gear', Object.entries(EQUIPMENT_SHORT_LABELS), []);
      renderPickerChips('add-ex-opt-load', LOAD_EQUIPMENT_IDS.map(id => [id, EQUIPMENT_SHORT_LABELS[id]]), []);
      document.getElementById('dialog-add-exercise').showModal();
    });

    document.addEventListener('click', (e) => {
      const chip = e.target.closest('.picker-chip[data-picker-value]');
      if (!chip) return;
      const next = chip.getAttribute('aria-pressed') !== 'true';
      chip.setAttribute('aria-pressed', String(next));
      const cls = chip.dataset.selectedClass || 'is-selected';
      chip.classList.toggle(cls, next);
    });

    document.getElementById('btn-open-jump-dialog').addEventListener('click', () => {
      const metric = isMetric();
      const unitTag = metric ? 'cm' : 'in';
      const reachLbl = document.getElementById('label-jump-reach');
      if (reachLbl) reachLbl.textContent = `Reach (${unitTag})`;
      const touchLbl = document.getElementById('label-jump-touch');
      if (touchLbl) touchLbl.textContent = `Max Touch (${unitTag})`;

      const reachInput = document.getElementById('jump-reach');
      const touchInput = document.getElementById('jump-touch');
      const standingReachIn = appState.athleteProfile.standingReachInches || 100;
      reachInput.min = metric ? '178' : '70';
      reachInput.max = metric ? '305' : '120';
      reachInput.value = metric ? inchesToCm(standingReachIn, 1) : Number(standingReachIn.toFixed(1));
      touchInput.min = metric ? '200' : '80';
      touchInput.max = metric ? '410' : '160';
      touchInput.value = '';
      document.getElementById('jump-notes').value = '';
      document.getElementById('dialog-jump-test').showModal();
    });

    const finishDialog = document.getElementById('dialog-finish-session');
    finishDialog.addEventListener('close', async () => {
      const action = finishDialog.returnValue;
      finishDialog.returnValue = '';
      if (action !== 'save') return;

      commitActiveExerciseTime();
      const workoutId = document.getElementById('finish-workout').value;
      const durationMinutes = Number(document.getElementById('finish-minutes').value) || 30;
      const rawRpe = Number(document.getElementById('finish-rpe').value);
      const rpe = Number.isFinite(rawRpe) ? rawRpe : 7;
      const rawSoreness = Number(document.getElementById('finish-soreness').value);
      const kneeSoreness = Number.isFinite(rawSoreness) ? rawSoreness : 2;
      const notes = document.getElementById('finish-notes').value.trim();

      const workout = appState.workouts.find(w => w.id === workoutId);
      const exerciseLogs = workout ? workout.exercises.map(ex => {
        const completedSets = (liveSession.completedSets[ex.id] || []).length;
        const ratio = completedSets > 0 ? Math.min(1, completedSets / ex.sets) : 1;
        return {
          exerciseId: ex.id,
          name: ex.name,
          completedSets: completedSets || ex.sets,
          targetSets: ex.sets,
          durationSeconds: Math.round(getExerciseElapsedMs(ex.id) / 1000),
          contacts: Math.round((ex.contacts || 0) * ratio)
        };
      }) : [];

      try {
        const res = await api('/api/sessions', {
          method: 'POST',
          body: JSON.stringify({
            workoutId,
            durationSeconds: Math.round(durationMinutes * 60),
            rpe,
            kneeSoreness,
            notes,
            exerciseLogs
          })
        });
        appState = res.state;
        liveSession = createBlankLiveSession(getRecommendedWorkoutId());
        selectedWorkoutId = liveSession.workoutId;
        saveLiveSession();
        stopRestTimer();
        renderAll();
        showToast('Session saved');
        switchView('load');
      } catch (err) {
        showToast(err.message);
      }
    });

    const editExDialog = document.getElementById('dialog-edit-exercise');
    editExDialog.addEventListener('close', async () => {
      const action = editExDialog.returnValue;
      editExDialog.returnValue = '';
      if (action !== 'save') return;

      const workoutId = document.getElementById('edit-ex-workout-id').value;
      const exerciseId = document.getElementById('edit-ex-id').value;
      const existingWorkout = appState.workouts.find(w => w.id === workoutId);
      const existingEx = existingWorkout?.exercises.find(e => e.id === exerciseId);
      const primaryMuscles = readPickerChips('edit-ex-muscles');
      const secondaryMuscles = (existingEx?.muscles?.secondary || []).filter(m => !primaryMuscles.includes(m));
      try {
        appState = await api(`/api/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(exerciseId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: document.getElementById('edit-ex-name').value,
            effort: document.getElementById('edit-ex-effort').value,
            link: document.getElementById('edit-ex-link').value,
            sets: Number(document.getElementById('edit-ex-sets').value),
            reps: document.getElementById('edit-ex-reps').value,
            restSec: Number(document.getElementById('edit-ex-rest').value),
            cues: document.getElementById('edit-ex-cues').value,
            muscles: { primary: primaryMuscles, secondary: secondaryMuscles },
            requiredEquipment: readPickerChips('edit-ex-req-gear'),
            optionalLoad: readPickerChips('edit-ex-opt-load')
          })
        });
        renderTrainView();
        showToast('Saved');
      } catch (err) {
        showToast(err.message);
      }
    });

    const addExDialog = document.getElementById('dialog-add-exercise');
    addExDialog.addEventListener('close', async () => {
      const action = addExDialog.returnValue;
      addExDialog.returnValue = '';
      if (action !== 'save') return;

      try {
        appState = await api(`/api/workouts/${encodeURIComponent(selectedWorkoutId)}/exercises`, {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('add-ex-name').value,
            effort: document.getElementById('add-ex-effort').value,
            link: document.getElementById('add-ex-link').value,
            sets: Number(document.getElementById('add-ex-sets').value),
            reps: document.getElementById('add-ex-reps').value,
            restSec: Number(document.getElementById('add-ex-rest').value),
            contacts: Number(document.getElementById('add-ex-contacts').value),
            cues: document.getElementById('add-ex-cues').value,
            muscles: { primary: readPickerChips('add-ex-muscles'), secondary: [] },
            requiredEquipment: readPickerChips('add-ex-req-gear'),
            optionalLoad: readPickerChips('add-ex-opt-load')
          })
        });
        renderTrainView();
        showToast('Added');
      } catch (err) {
        showToast(err.message);
      }
    });

    const jumpDialog = document.getElementById('dialog-jump-test');
    jumpDialog.addEventListener('close', async () => {
      const action = jumpDialog.returnValue;
      jumpDialog.returnValue = '';
      if (action !== 'save') return;

      const metric = isMetric();
      const rawReach = Number(document.getElementById('jump-reach').value);
      const rawTouch = Number(document.getElementById('jump-touch').value);

      try {
        appState = await api('/api/jump-tests', {
          method: 'POST',
          body: JSON.stringify({
            type: document.getElementById('jump-type').value,
            standingReachInches: metric ? cmToInches(rawReach) : rawReach,
            maxTouchInches: metric ? cmToInches(rawTouch) : rawTouch,
            notes: document.getElementById('jump-notes').value
          })
        });
        renderJumpView();
        renderProfileView();
        showToast('Saved');
      } catch (err) {
        showToast(err.message);
      }
    });

    const editSessionDialog = document.getElementById('dialog-edit-session');
    editSessionDialog.addEventListener('close', async () => {
      const action = editSessionDialog.returnValue;
      editSessionDialog.returnValue = '';
      if (action !== 'save') return;

      const sessionId = document.getElementById('edit-session-id').value;
      const existing = (appState?.sessions || []).find(s => s.id === sessionId);
      if (!sessionId || !existing) return;

      const workoutId = document.getElementById('edit-session-workout').value;
      const durationMinutes = Number(document.getElementById('edit-session-minutes').value);
      const totalContacts = Number(document.getElementById('edit-session-contacts').value);
      const rpe = Number(document.getElementById('edit-session-rpe').value);
      const kneeSoreness = Number(document.getElementById('edit-session-soreness').value);
      const notes = document.getElementById('edit-session-notes').value.trim();
      const dateVal = document.getElementById('edit-session-date').value;

      const patch = {
        workoutId,
        durationSeconds: Math.round((Number.isFinite(durationMinutes) ? durationMinutes : 30) * 60),
        totalContacts: Number.isFinite(totalContacts) ? totalContacts : existing.totalContacts,
        rpe: Number.isFinite(rpe) ? rpe : existing.rpe,
        kneeSoreness: Number.isFinite(kneeSoreness) ? kneeSoreness : existing.kneeSoreness,
        notes
      };

      if (dateVal && dateVal !== toLocalDateKey(existing.completedAt)) {
        const parsedDay = parseDateKey(dateVal);
        if (parsedDay) {
          const prevDt = new Date(existing.completedAt);
          if (Number.isFinite(prevDt.getTime())) {
            parsedDay.setHours(prevDt.getHours(), prevDt.getMinutes(), prevDt.getSeconds(), 0);
          }
          patch.completedAt = parsedDay.toISOString();
        }
      }

      try {
        appState = await api(`/api/sessions/${encodeURIComponent(sessionId)}`, {
          method: 'PATCH',
          body: JSON.stringify(patch)
        });
        renderAll();
        showToast('Session updated');
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('session-history-list').addEventListener('click', async e => {
      const editBtn = e.target.closest('[data-edit-session]');
      if (editBtn) {
        openEditSessionDialog(editBtn.dataset.editSession);
        return;
      }
      const btn = e.target.closest('[data-delete-session]');
      if (!btn) return;
      try {
        appState = await api(`/api/sessions/${encodeURIComponent(btn.dataset.deleteSession)}`, { method: 'DELETE' });
        renderAll();
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('jump-history-list').addEventListener('click', async e => {
      const btn = e.target.closest('[data-delete-jump]');
      if (!btn) return;
      try {
        appState = await api(`/api/jump-tests/${encodeURIComponent(btn.dataset.deleteJump)}`, { method: 'DELETE' });
        renderJumpView();
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('phase-grid').addEventListener('click', async e => {
      const btn = e.target.closest('[data-set-phase]');
      if (!btn) return;
      try {
        appState = await api('/api/settings', {
          method: 'PATCH',
          body: JSON.stringify({ currentPhaseId: btn.dataset.setPhase })
        });
        renderPlanView();
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('btn-open-add-equipment').addEventListener('click', () => {
      openEquipmentDialog(null);
    });

    document.getElementById('btn-eq-back').addEventListener('click', () => {
      renderEquipmentPickStep();
    });

    document.getElementById('eq-catalog-list').addEventListener('click', e => {
      const btn = e.target.closest('[data-pick-equipment]');
      if (!btn) return;
      const item = (appState.equipment || []).find(eq => eq.id === btn.dataset.pickEquipment);
      if (item) renderEquipmentConfigStep(item);
    });

    document.getElementById('eq-config-fields').addEventListener('click', e => {
      const presetBtn = e.target.closest('[data-vest-preset]');
      if (!presetBtn) return;
      const preset = VEST_PRESETS.find(p => p.id === presetBtn.dataset.vestPreset);
      if (!preset) return;

      document.querySelectorAll('[data-vest-preset]').forEach(btn => {
        btn.classList.toggle('is-selected', btn === presetBtn);
      });
      const presetInput = document.getElementById('eq-vest-preset');
      if (presetInput) presetInput.value = preset.id;

      if (preset.baseKg !== null) {
        const metric = isMetric();
        const labelInput = document.getElementById('eq-config-label');
        const baseInput = document.getElementById('eq-base-kg');
        const plateInput = document.getElementById('eq-plate-kg');
        const countInput = document.getElementById('eq-plate-count');
        if (labelInput) labelInput.value = preset.label;
        if (baseInput) baseInput.value = metric ? preset.baseKg : kgToLb(preset.baseKg, 1);
        if (plateInput) plateInput.value = metric ? preset.plateKg : kgToLb(preset.plateKg, 1);
        if (countInput) countInput.value = preset.plateCount;
        updateVestWeightsPreview();
      }
    });

    document.getElementById('eq-config-fields').addEventListener('input', e => {
      if (['eq-base-kg', 'eq-plate-kg', 'eq-plate-count'].includes(e.target.id)) {
        updateVestWeightsPreview();
      }
    });

    document.getElementById('equipment-list').addEventListener('click', async e => {
      const editBtn = e.target.closest('[data-edit-equipment]');
      if (editBtn) {
        openEquipmentDialog(editBtn.dataset.editEquipment);
        return;
      }
      const removeBtn = e.target.closest('[data-remove-equipment]');
      if (removeBtn) {
        try {
          appState = await api(`/api/equipment/${encodeURIComponent(removeBtn.dataset.removeEquipment)}`, {
            method: 'PATCH',
            body: JSON.stringify({ owned: false })
          });
          renderProfileView();
          renderExerciseList();
          showToast('Equipment removed');
        } catch (err) {
          showToast(err.message);
        }
      }
    });

    const eqDialog = document.getElementById('dialog-equipment');
    eqDialog.addEventListener('close', async () => {
      const action = eqDialog.returnValue;
      eqDialog.returnValue = '';
      if (action !== 'save' || !eqDialogItemId) return;

      const item = (appState.equipment || []).find(e => e.id === eqDialogItemId);
      if (!item) return;

      const config = readEquipmentConfigFromForm(item);
      try {
        appState = await api(`/api/equipment/${encodeURIComponent(item.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ owned: true, config })
        });
        renderProfileView();
        renderExerciseList();
        showToast(eqDialogMode === 'add' ? `${item.name} added` : 'Configuration saved');
      } catch (err) {
        showToast(err.message);
      }
    });

    const unitSwitcher = document.getElementById('unit-switcher');
    if (unitSwitcher) {
      unitSwitcher.addEventListener('click', e => {
        const btn = e.target.closest('[data-unit-system]');
        if (!btn) return;
        setUnitSystem(btn.dataset.unitSystem);
      });

      unitSwitcher.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const nextUnit = (e.key === 'Home' || (e.key === 'ArrowLeft' && getUnitSystem() === 'imperial') || (e.key === 'ArrowRight' && getUnitSystem() === 'imperial'))
          ? 'metric'
          : 'imperial';
        const targetBtn = unitSwitcher.querySelector(`[data-unit-system="${nextUnit}"]`);
        if (targetBtn) targetBtn.focus();
        setUnitSystem(nextUnit);
      });
    }

    document.getElementById('form-athlete-profile').addEventListener('submit', async e => {
      e.preventDefault();
      const metric = isMetric();
      const rawHeight = Number(document.getElementById('profile-height').value);
      const rawReach = Number(document.getElementById('profile-reach').value);
      const rawRim = Number(document.getElementById('profile-rim').value);
      try {
        appState = await api('/api/settings', {
          method: 'PATCH',
          body: JSON.stringify({
            heightInches: metric ? cmToInches(rawHeight) : rawHeight,
            standingReachInches: metric ? cmToInches(rawReach) : rawReach,
            rimHeightInches: metric ? cmToInches(rawRim) : rawRim,
            targetSessionsPerWeek: Number(document.getElementById('profile-sessions').value)
          })
        });
        renderAll();
        showToast('Measurements saved');
      } catch (err) {
        showToast(err.message);
      }
    });

    // --- Basketball Schedule (Profile) ---
    document.getElementById('bball-enabled').addEventListener('change', async e => {
      const enabled = e.target.checked;
      try {
        appState = await api('/api/basketball-schedule', {
          method: 'PATCH',
          body: JSON.stringify({ enabled })
        });
        renderAll();
        showToast(enabled ? 'Basketball schedule enabled' : 'Basketball schedule paused');
      } catch (err) {
        e.target.checked = !enabled;
        showToast(err.message);
      }
    });

    document.getElementById('bball-weekday-picker').addEventListener('click', e => {
      const btn = e.target.closest('[data-bball-day]');
      if (!btn) return;
      const dow = Number(btn.dataset.bballDay);
      if (!bballDraftDays) bballDraftDays = new Set(appState?.basketballSchedule?.days || []);
      if (bballDraftDays.has(dow)) bballDraftDays.delete(dow);
      else bballDraftDays.add(dow);
      const active = bballDraftDays.has(dow);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
      updateBasketballDurationPreview();
    });

    ['bball-start-time', 'bball-end-time', 'bball-contacts'].forEach(id => {
      document.getElementById(id).addEventListener('input', updateBasketballDurationPreview);
    });

    document.getElementById('form-bball-schedule').addEventListener('submit', async e => {
      e.preventDefault();
      const startTime = document.getElementById('bball-start-time').value;
      const endTime = document.getElementById('bball-end-time').value;
      const estimatedContacts = Number(document.getElementById('bball-contacts').value);
      const days = bballDraftDays ? [...bballDraftDays] : (appState?.basketballSchedule?.days || []);

      if (parseTimeMinutes(endTime) <= parseTimeMinutes(startTime)) {
        showToast('End time must be after start time');
        return;
      }

      try {
        appState = await api('/api/basketball-schedule', {
          method: 'PATCH',
          body: JSON.stringify({
            enabled: document.getElementById('bball-enabled').checked,
            days,
            startTime,
            endTime,
            estimatedContacts
          })
        });
        renderAll();
        showToast('Basketball schedule saved');
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('btn-cancel-holiday-week').addEventListener('click', async () => {
      const dateVal = document.getElementById('bball-holiday-date').value || toLocalDateKey(new Date());
      try {
        appState = await api('/api/basketball-schedule/cancel-week', {
          method: 'POST',
          body: JSON.stringify({ date: dateVal, cancelled: true })
        });
        renderAll();
        showToast('Week cancelled for holidays');
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('bball-cancelled-list').addEventListener('click', async e => {
      const weekBtn = e.target.closest('[data-restore-week]');
      if (weekBtn) {
        try {
          appState = await api('/api/basketball-schedule/cancel-week', {
            method: 'POST',
            body: JSON.stringify({ weekStart: weekBtn.dataset.restoreWeek, cancelled: false })
          });
          renderAll();
          showToast('Week restored');
        } catch (err) {
          showToast(err.message);
        }
        return;
      }
      const dateBtn = e.target.closest('[data-restore-date]');
      if (dateBtn) {
        try {
          appState = await api('/api/basketball-schedule/cancel-date', {
            method: 'POST',
            body: JSON.stringify({ date: dateBtn.dataset.restoreDate, cancelled: false })
          });
          renderAll();
          showToast('Practice restored');
        } catch (err) {
          showToast(err.message);
        }
      }
    });

    // --- Load Calendar ---
    document.getElementById('btn-cal-prev').addEventListener('click', () => {
      calendarMonthDate = new Date(calendarMonthDate.getFullYear(), calendarMonthDate.getMonth() - 1, 1);
      renderLoadCalendar();
    });

    document.getElementById('btn-cal-next').addEventListener('click', () => {
      calendarMonthDate = new Date(calendarMonthDate.getFullYear(), calendarMonthDate.getMonth() + 1, 1);
      renderLoadCalendar();
    });

    document.getElementById('btn-cal-today').addEventListener('click', () => {
      const now = new Date();
      calendarMonthDate = new Date(now.getFullYear(), now.getMonth(), 1);
      selectedCalendarDateKey = toLocalDateKey(now);
      renderLoadCalendar();
    });

    document.getElementById('load-calendar-grid').addEventListener('click', e => {
      const cell = e.target.closest('[data-cal-date]');
      if (!cell) return;
      selectedCalendarDateKey = cell.dataset.calDate;
      const dt = parseDateKey(selectedCalendarDateKey);
      if (dt && (dt.getMonth() !== calendarMonthDate.getMonth() || dt.getFullYear() !== calendarMonthDate.getFullYear())) {
        calendarMonthDate = new Date(dt.getFullYear(), dt.getMonth(), 1);
      }
      renderLoadCalendar();
    });

    document.getElementById('load-calendar-detail').addEventListener('click', async e => {
      const toggleWarmupBtn = e.target.closest('[data-cal-toggle-warmup]');
      if (toggleWarmupBtn) {
        const date = toggleWarmupBtn.dataset.calToggleWarmup;
        const done = toggleWarmupBtn.dataset.nextDone === 'true';
        await setCourtWarmupStatus(date, done);
        return;
      }

      const toggleDateBtn = e.target.closest('[data-cal-toggle-date]');
      if (toggleDateBtn) {
        const date = toggleDateBtn.dataset.calToggleDate;
        const cancelled = toggleDateBtn.dataset.nextCancelled === 'true';
        try {
          appState = await api('/api/basketball-schedule/cancel-date', {
            method: 'POST',
            body: JSON.stringify({ date, cancelled })
          });
          renderAll();
          showToast(cancelled ? 'Practice cancelled — day free for plyo' : 'Practice restored');
        } catch (err) {
          showToast(err.message);
        }
        return;
      }

      const toggleWeekBtn = e.target.closest('[data-cal-toggle-week]');
      if (toggleWeekBtn) {
        const weekStart = toggleWeekBtn.dataset.calToggleWeek;
        const cancelled = toggleWeekBtn.dataset.nextCancelled === 'true';
        try {
          appState = await api('/api/basketball-schedule/cancel-week', {
            method: 'POST',
            body: JSON.stringify({ weekStart, cancelled })
          });
          renderAll();
          showToast(cancelled ? 'Week cancelled for holidays' : 'Week restored');
        } catch (err) {
          showToast(err.message);
        }
        return;
      }

      const editSessionBtn = e.target.closest('[data-edit-session]');
      if (editSessionBtn) {
        openEditSessionDialog(editSessionBtn.dataset.editSession);
        return;
      }

      const quickLogBtn = e.target.closest('[data-cal-quick-log]');
      if (quickLogBtn) {
        openFinishDialog(getRecommendedWorkoutId() || selectedWorkoutId);
      }
    });

    // --- Last 14 Days Volume Chart Tooltip (Hover on Desktop, Tap/Click on Mobile) ---
    const volumeChartWrap = document.getElementById('volume-chart-wrap');
    const volumeChartEl = document.getElementById('volume-chart');
    if (volumeChartWrap && volumeChartEl) {
      volumeChartEl.addEventListener('pointerover', e => {
        if (e.pointerType !== 'mouse') return;
        const col = e.target.closest('[data-chart-date]');
        if (!col) return;
        showVolumeChartTooltip(col.dataset.chartDate, { pinned: false });
      });

      volumeChartWrap.addEventListener('pointerleave', e => {
        if (e.pointerType !== 'mouse') return;
        if (volumeChartPinnedKey) {
          showVolumeChartTooltip(volumeChartPinnedKey, { pinned: true });
        } else {
          hideVolumeChartTooltip();
        }
      });

      volumeChartEl.addEventListener('click', e => {
        const col = e.target.closest('[data-chart-date]');
        if (!col) return;
        const dateKey = col.dataset.chartDate;
        if (volumeChartPinnedKey === dateKey) {
          hideVolumeChartTooltip({ clearPin: true });
        } else {
          showVolumeChartTooltip(dateKey, { pinned: true });
        }
      });

      volumeChartEl.addEventListener('focusin', e => {
        const col = e.target.closest('[data-chart-date]');
        if (!col) return;
        showVolumeChartTooltip(col.dataset.chartDate, { pinned: false });
      });

      volumeChartWrap.addEventListener('focusout', e => {
        if (e.relatedTarget && volumeChartWrap.contains(e.relatedTarget)) return;
        if (volumeChartPinnedKey) {
          showVolumeChartTooltip(volumeChartPinnedKey, { pinned: true });
        } else {
          hideVolumeChartTooltip();
        }
      });

      document.addEventListener('click', e => {
        if (!volumeChartActiveKey && !volumeChartPinnedKey) return;
        if (volumeChartWrap.contains(e.target)) return;
        hideVolumeChartTooltip({ clearPin: true });
      });

      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && (volumeChartActiveKey || volumeChartPinnedKey)) {
          hideVolumeChartTooltip({ clearPin: true });
        }
      });

      window.addEventListener('resize', () => {
        if (volumeChartActiveKey) {
          positionVolumeChartTooltip(volumeChartActiveKey);
        }
      });
    }

    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        if (!clerkInstance) return;
        logoutBtn.disabled = true;
        try {
          await clerkInstance.signOut();
        } catch (err) {
          showToast(err.message || 'Could not log out');
        } finally {
          logoutBtn.disabled = false;
        }
      });
    }

    // Storage mode picker on Auth/Welcome Gate
    const btnChooseDevice = document.getElementById('btn-choose-device-mode');
    if (btnChooseDevice) {
      btnChooseDevice.addEventListener('click', async () => {
        window.RimReachStorage?.setStorageMode('device');
        await enterDeviceMode();
      });
    }

    const btnChooseCloud = document.getElementById('btn-choose-cloud-mode');
    if (btnChooseCloud) {
      btnChooseCloud.addEventListener('click', async () => {
        window.RimReachStorage?.setStorageMode('cloud');
        const cloudPanel = document.getElementById('auth-cloud-panel');
        if (cloudPanel) cloudPanel.hidden = false;
        btnChooseCloud.classList.add('is-selected');
        btnChooseDevice?.classList.remove('is-selected');
        await connectCloudAuth();
      });
    }

    const btnAuthConnect = document.getElementById('btn-auth-connect-server');
    if (btnAuthConnect) {
      btnAuthConnect.addEventListener('click', async () => {
        const input = document.getElementById('auth-server-url');
        if (input) {
          window.RimReachStorage?.setCloudServerUrl(input.value);
        }
        window.RimReachStorage?.setStorageMode('cloud');
        await connectCloudAuth({ forceReload: true });
      });
    }

    // Storage switcher in Profile tab
    document.querySelectorAll('#storage-switcher [data-storage-mode]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const nextMode = btn.dataset.storageMode;
        const currentMode = window.RimReachStorage?.getStorageMode() || 'cloud';
        if (nextMode === currentMode) return;

        window.RimReachStorage?.setStorageMode(nextMode);
        if (nextMode === 'device') {
          if (appState) {
            window.RimReachStorage?.importIntoLocal(appState, 'merge');
          }
          await enterDeviceMode();
          showToast('Switched to On-Device storage');
        } else {
          appState = null;
          currentUserId = null;
          await connectCloudAuth();
        }
      });
    });

    const btnSaveServerUrl = document.getElementById('btn-save-server-url');
    if (btnSaveServerUrl) {
      btnSaveServerUrl.addEventListener('click', async () => {
        const input = document.getElementById('profile-server-url');
        if (!input) return;
        const nextUrl = input.value.trim();
        window.RimReachStorage?.setCloudServerUrl(nextUrl);
        try {
          const healthUrl = window.RimReachStorage.resolveApiUrl('/api/health');
          const res = await fetch(healthUrl);
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok) throw new Error('Server did not respond OK');
          showToast(`Connected (${data.storage || 'ok'})`);
          if (window.RimReachStorage?.getStorageMode() === 'cloud') {
            await connectCloudAuth({ forceReload: true });
          }
        } catch {
          showToast('Saved URL (could not reach server right now)');
        }
      });
    }

    const btnSyncToCloud = document.getElementById('btn-sync-device-to-cloud');
    if (btnSyncToCloud) {
      btnSyncToCloud.addEventListener('click', async () => {
        if (!window.RimReachStorage) return;
        btnSyncToCloud.disabled = true;
        try {
          const localData = window.RimReachStorage.readLocalRaw();
          appState = await api('/api/state/import', {
            method: 'POST',
            body: JSON.stringify({ state: localData, mode: 'merge' })
          });
          renderAll();
          showToast('Local data merged into Cloud');
        } catch (err) {
          showToast(err.message || 'Upload failed');
        } finally {
          btnSyncToCloud.disabled = false;
        }
      });
    }

    const btnCopyToDevice = document.getElementById('btn-copy-cloud-to-device');
    if (btnCopyToDevice) {
      btnCopyToDevice.addEventListener('click', () => {
        if (!appState || !window.RimReachStorage) return;
        window.RimReachStorage.importIntoLocal(appState, 'replace');
        renderStorageSettings();
        showToast('Saved backup copy to device');
      });
    }
  }

  function parseClerkFrontendApi(publishableKey) {
    if (!publishableKey || !publishableKey.startsWith('pk_')) return null;
    const parts = publishableKey.split('_');
    if (parts.length < 3) return null;
    try {
      return atob(parts[2]).replace(/\$$/, '');
    } catch {
      return null;
    }
  }

  function loadExternalScript(src, attrs = {}) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      for (const [key, value] of Object.entries(attrs)) {
        script.setAttribute(key, value);
      }
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(script);
    });
  }

  async function loadClerkScript(publishableKey) {
    const fapi = parseClerkFrontendApi(publishableKey);
    if (!fapi) throw new Error('Invalid Clerk publishable key');

    if (!window.__internal_ClerkUICtor) {
      await loadExternalScript(`https://${fapi}/npm/@clerk/ui@1/dist/ui.browser.js`);
    }
    if (!window.Clerk) {
      await loadExternalScript(`https://${fapi}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`, {
        'data-clerk-publishable-key': publishableKey
      });
    }
    return window.Clerk;
  }

  async function syncAuthUi() {
    const shell = document.querySelector('.app-shell');
    const authGate = document.getElementById('auth-gate');
    const appContent = document.getElementById('app-content');
    const profileAuthSlot = document.getElementById('profile-auth-slot');
    const profileAccountName = document.getElementById('profile-account-name');
    const profileAccountEmail = document.getElementById('profile-account-email');
    const signInMount = document.getElementById('clerk-auth-mount');

    const user = clerkInstance && clerkInstance.user;
    if (user) {
      const userChanged = currentUserId !== user.id;
      currentUserId = user.id;

      if (signInMounted && signInMount) {
        try { clerkInstance.unmountSignIn(signInMount); } catch {}
        signInMounted = false;
      }

      shell.classList.remove('is-signed-out');
      authGate.hidden = true;
      appContent.hidden = false;
      requestAnimationFrame(() => positionMobileNavPill(currentView, { immediate: true }));

      const displayName = user.fullName
        || [user.firstName, user.lastName].filter(Boolean).join(' ')
        || user.username
        || 'Athlete';
      const email = user.primaryEmailAddress?.emailAddress || '';
      if (profileAccountName) profileAccountName.textContent = displayName;
      if (profileAccountEmail) profileAccountEmail.textContent = email;

      if (!userButtonMounted && profileAuthSlot) {
        profileAuthSlot.innerHTML = '<div id="clerk-user-button"></div>';
        const userBtnEl = document.getElementById('clerk-user-button');
        clerkInstance.mountUserButton(userBtnEl);
        userButtonMounted = true;
      }

      if (userChanged || !appState) {
        liveSession = loadLiveSession();
        restEndAt = liveSession.restEndAt && liveSession.restEndAt > Date.now() ? liveSession.restEndAt : null;
        restTarget = restEndAt ? (liveSession.restTarget || null) : null;
        document.getElementById('rest-inline').hidden = !(restEndAt && restEndAt > Date.now());
        try {
          await refreshState();
        } catch (err) {
          showToast(err.message || 'Could not load training data');
        }
      }
      return;
    }

    // Signed out
    currentUserId = null;
    appState = null;

    if (userButtonMounted) {
      const userBtnEl = document.getElementById('clerk-user-button');
      if (userBtnEl) {
        try { clerkInstance.unmountUserButton(userBtnEl); } catch {}
      }
      userButtonMounted = false;
    }
    if (profileAuthSlot) profileAuthSlot.innerHTML = '';
    if (profileAccountName) profileAccountName.textContent = 'Account';
    if (profileAccountEmail) profileAccountEmail.textContent = '';

    shell.classList.add('is-signed-out');
    appContent.hidden = true;
    authGate.hidden = false;

    if (!signInMounted && signInMount) {
      signInMount.innerHTML = '';
      clerkInstance.mountSignIn(signInMount);
      signInMounted = true;
    }
  }

  async function enterDeviceMode() {
    const shell = document.querySelector('.app-shell');
    const authGate = document.getElementById('auth-gate');
    const appContent = document.getElementById('app-content');
    const profileAuthSlot = document.getElementById('profile-auth-slot');
    const profileAccountName = document.getElementById('profile-account-name');
    const profileAccountEmail = document.getElementById('profile-account-email');
    const signInMount = document.getElementById('clerk-auth-mount');

    if (signInMounted && signInMount && clerkInstance) {
      try { clerkInstance.unmountSignIn(signInMount); } catch {}
      signInMounted = false;
    }

    currentUserId = 'local_device';
    shell.classList.remove('is-signed-out');
    authGate.hidden = true;
    appContent.hidden = false;
    requestAnimationFrame(() => positionMobileNavPill(currentView, { immediate: true }));

    if (profileAuthSlot) {
      profileAuthSlot.innerHTML = '<span class="storage-mode-icon" style="inline-size:36px;block-size:36px;border-radius:10px;"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2.5"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg></span>';
    }
    if (profileAccountName) profileAccountName.textContent = 'On-Device Profile';
    if (profileAccountEmail) profileAccountEmail.textContent = 'Stored locally on this device';

    liveSession = loadLiveSession();
    restEndAt = liveSession.restEndAt && liveSession.restEndAt > Date.now() ? liveSession.restEndAt : null;
    restTarget = restEndAt ? (liveSession.restTarget || null) : null;
    document.getElementById('rest-inline').hidden = !(restEndAt && restEndAt > Date.now());

    try {
      await refreshState();
    } catch (err) {
      showToast(err.message || 'Could not load local data');
    }
  }

  let cloudListenerAttached = false;

  async function connectCloudAuth({ forceReload = false } = {}) {
    const shell = document.querySelector('.app-shell');
    const authGate = document.getElementById('auth-gate');
    const appContent = document.getElementById('app-content');
    const cloudPanel = document.getElementById('auth-cloud-panel');
    const signInMount = document.getElementById('clerk-auth-mount');
    const serverUrlInput = document.getElementById('auth-server-url');
    const serverStatus = document.getElementById('auth-server-status');

    const storage = window.RimReachStorage;
    if (serverUrlInput && storage) {
      serverUrlInput.value = storage.getCloudServerUrl() || window.location.origin;
    }

    if (cloudPanel) cloudPanel.hidden = false;
    document.getElementById('btn-choose-cloud-mode')?.classList.add('is-selected');
    document.getElementById('btn-choose-device-mode')?.classList.remove('is-selected');

    if (clerkInstance && !forceReload) {
      await syncAuthUi();
      return;
    }

    shell.classList.add('is-signed-out');
    appContent.hidden = true;
    authGate.hidden = false;

    const configUrl = storage ? storage.resolveApiUrl('/api/config') : '/api/config';
    if (serverStatus) serverStatus.textContent = 'Connecting to server…';

    let config = {};
    try {
      const configRes = await fetch(configUrl);
      config = await configRes.json().catch(() => ({}));
      if (!configRes.ok) throw new Error('Server error');
    } catch {
      if (serverStatus) serverStatus.textContent = 'Could not reach Cloud Server. Check URL or switch to On-Device.';
      if (signInMount) signInMount.innerHTML = '';
      return;
    }

    if (!config.publishableKey) {
      if (serverStatus) serverStatus.textContent = 'Clerk publishable key is not configured on the server.';
      return;
    }

    if (serverStatus) {
      serverStatus.textContent = `Connected (${config.storage === 'postgres' ? 'PostgreSQL' : 'Server'})`;
    }

    clerkInstance = await loadClerkScript(config.publishableKey);
    await clerkInstance.load({
      ui: {
        ClerkUI: window.__internal_ClerkUICtor
      }
    });

    if (!cloudListenerAttached) {
      cloudListenerAttached = true;
      let lastHandledUserId = undefined;
      const handleAuthChange = async () => {
        if (window.RimReachStorage?.getStorageMode() === 'device') return;
        const nextId = clerkInstance.user ? clerkInstance.user.id : null;
        if (nextId === lastHandledUserId) return;
        lastHandledUserId = nextId;
        await syncAuthUi();
      };
      await handleAuthChange();
      clerkInstance.addListener(() => {
        handleAuthChange();
      });
    } else {
      await syncAuthUi();
    }
  }

  async function initAuth() {
    const shell = document.querySelector('.app-shell');
    const authGate = document.getElementById('auth-gate');
    const storage = window.RimReachStorage;

    const mode = storage ? storage.getStorageMode() : 'cloud';
    if (mode === 'device') {
      await enterDeviceMode();
      return;
    }
    if (mode === 'cloud') {
      await connectCloudAuth();
      return;
    }

    // First-time launch: let the user pick Save on Device or Cloud Sync
    shell.classList.add('is-signed-out');
    authGate.hidden = false;
    const serverUrlInput = document.getElementById('auth-server-url');
    if (serverUrlInput && storage) {
      serverUrlInput.value = storage.getCloudServerUrl() || window.location.origin;
    }
  }

  const appBootStartedAt = performance.now();
  let appLoaderRafId = null;

  function sampleTrack(frames, t) {
    if (t <= frames[0][0]) return frames[0][1];
    for (let i = 0; i < frames.length - 1; i++) {
      const [t0, v0] = frames[i];
      const [t1, v1] = frames[i + 1];
      if (t <= t1) {
        const span = t1 - t0;
        const p = span > 0 ? (t - t0) / span : 0;
        // Smoothstep easing for fluid physical motion
        const e = p * p * (3 - 2 * p);
        return v0 + (v1 - v0) * e;
      }
    }
    return frames[frames.length - 1][1];
  }

  function startAppLoaderAnimation() {
    const loader = document.getElementById('app-loader');
    const ball = document.getElementById('app-loader-ball');
    const ripple = document.getElementById('app-loader-ripple');
    const shadow = document.getElementById('app-loader-shadow');
    const net = document.getElementById('app-loader-net');
    const sparks = document.getElementById('app-loader-sparks');
    const hoops = document.querySelectorAll('.app-loader-hoop-flex');

    if (!loader || !ball) return;

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cycleMs = 2300;
    const startTime = performance.now();

    const posX = [[0, 34], [0.07, 40], [0.18, 48], [0.44, 116], [0.53, 134], [0.62, 136], [0.76, 136], [0.86, 144], [0.95, 152], [1, 34]];
    const posY = [[0, 118], [0.07, 134], [0.18, 154], [0.44, 24], [0.53, 26], [0.62, 76], [0.76, 152], [0.86, 132], [0.95, 148], [1, 118]];
    const ballOp = [[0, 0], [0.07, 1], [0.76, 1], [0.86, 0.7], [0.95, 0], [1, 0]];
    const sqX = [[0, 1], [0.12, 1], [0.18, 1.26], [0.26, 0.86], [0.45, 1.03], [0.54, 1.03], [0.62, 0.86], [0.76, 1.2], [0.86, 1], [1, 1]];
    const sqY = [[0, 1], [0.12, 1], [0.18, 0.74], [0.26, 1.16], [0.45, 0.98], [0.54, 0.98], [0.62, 1.18], [0.76, 0.8], [0.86, 1], [1, 1]];
    const ripScale = [[0, 0.5], [0.16, 0.5], [0.19, 0.85], [0.40, 2.4], [1, 2.4]];
    const ripOp = [[0, 0], [0.16, 0], [0.19, 0.8], [0.40, 0], [1, 0]];
    const rimDegTrack = [[0, 0], [0.60, 0], [0.65, -10], [0.71, 5], [0.77, -2.5], [0.84, 0], [1, 0]];
    const netSx = [[0, 1], [0.60, 1], [0.66, 1.24], [0.74, 0.88], [0.82, 1.06], [0.92, 1], [1, 1]];
    const netSy = [[0, 1], [0.60, 1], [0.66, 0.88], [0.74, 1.14], [0.82, 0.96], [0.92, 1], [1, 1]];
    const netSk = [[0, 0], [0.60, 0], [0.66, -6], [0.74, 5], [0.82, -2], [0.92, 0], [1, 0]];
    const spScale = [[0, 0.4], [0.59, 0.4], [0.63, 1], [0.75, 1.45], [1, 1.45]];
    const spOp = [[0, 0], [0.59, 0], [0.63, 1], [0.75, 0], [1, 0]];

    function tick(now) {
      if (loader.hidden) {
        appLoaderRafId = null;
        return;
      }

      if (prefersReducedMotion) {
        // Gentle low-motion float when OS Reduce Motion is enabled
        const phase = ((now - startTime) % 1800) / 1800;
        const bob = Math.sin(phase * Math.PI * 2) * 4;
        ball.setAttribute('transform', `translate(136 ${(52 + bob).toFixed(2)})`);
        ball.setAttribute('opacity', '1');
        if (shadow) {
          shadow.setAttribute('transform', 'translate(136 168) scale(0.85 1) translate(0 -168)');
          shadow.setAttribute('opacity', '0.16');
        }
        appLoaderRafId = window.requestAnimationFrame(tick);
        return;
      }

      const t = ((now - startTime) % cycleMs) / cycleMs;

      const x = sampleTrack(posX, t);
      const y = sampleTrack(posY, t);
      const op = sampleTrack(ballOp, t);
      const sx = sampleTrack(sqX, t);
      const sy = sampleTrack(sqY, t);
      const rot = t * 360;

      ball.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) rotate(${rot.toFixed(1)})`);
      ball.setAttribute('opacity', op.toFixed(3));

      if (ripple) {
        const rs = sampleTrack(ripScale, t);
        const ro = sampleTrack(ripOp, t);
        ripple.setAttribute('transform', `translate(48 168) scale(${rs.toFixed(3)}) translate(-48 -168)`);
        ripple.setAttribute('opacity', ro.toFixed(3));
      }

      if (shadow) {
        const heightRatio = Math.max(0, Math.min(1, (154 - y) / 130));
        const shS = 1.15 - heightRatio * 0.7;
        const shO = (0.28 - heightRatio * 0.2) * op;
        shadow.setAttribute('transform', `translate(${x.toFixed(2)} 168) scale(${shS.toFixed(3)} 1) translate(0 -168)`);
        shadow.setAttribute('opacity', shO.toFixed(3));
      }

      const rimDeg = sampleTrack(rimDegTrack, t);
      hoops.forEach((el) => {
        el.setAttribute('transform', `rotate(${rimDeg.toFixed(2)} 170 76)`);
      });

      if (net) {
        const nsx = sampleTrack(netSx, t);
        const nsy = sampleTrack(netSy, t);
        const nsk = sampleTrack(netSk, t);
        net.setAttribute('transform', `translate(136 78) scale(${nsx.toFixed(3)} ${nsy.toFixed(3)}) skewX(${nsk.toFixed(2)}) translate(-136 -78)`);
      }

      if (sparks) {
        const sps = sampleTrack(spScale, t);
        const spo = sampleTrack(spOp, t);
        sparks.setAttribute('transform', `translate(136 74) scale(${sps.toFixed(3)}) translate(-136 -74)`);
        sparks.setAttribute('opacity', spo.toFixed(3));
      }

      appLoaderRafId = window.requestAnimationFrame(tick);
    }

    appLoaderRafId = window.requestAnimationFrame(tick);
  }

  function dismissAppLoader() {
    const loader = document.getElementById('app-loader');
    if (!loader || loader.hidden || loader.classList.contains('is-dismissed')) return;

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const minDisplayMs = prefersReducedMotion ? 0 : 1650;
    const elapsedMs = performance.now() - appBootStartedAt;
    const waitMs = Math.max(0, minDisplayMs - elapsedMs);

    window.setTimeout(() => {
      loader.classList.add('is-dismissed');
      const finish = () => {
        loader.hidden = true;
        if (appLoaderRafId !== null) {
          window.cancelAnimationFrame(appLoaderRafId);
          appLoaderRafId = null;
        }
      };
      loader.addEventListener('transitionend', finish, { once: true });
      window.setTimeout(finish, 500);
    }, waitMs);
  }

  startAppLoaderAnimation();

  document.addEventListener('DOMContentLoaded', async () => {
    initDialogFallbacks();
    initFloatingMobileNav();
    bindEvents();
    setInterval(updateTick, 250);
    try {
      await initAuth();
    } catch (err) {
      showToast(err.message || 'Server offline');
    } finally {
      dismissAppLoader();
    }
  });
})();
