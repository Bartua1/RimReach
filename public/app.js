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

  const EQUIPMENT_CATEGORY_LABELS = {
    load: 'Load',
    band: 'Band',
    surface: 'Surface',
    court: 'Court',
    other: 'Other'
  };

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
    close: '<svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
  };

  let appState = null;
  let selectedWorkoutId = 'day-a';
  const expandedCues = new Set();

  const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WEEKDAY_MON_FIRST = [1, 2, 3, 4, 5, 6, 0];
  let calendarMonthDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let selectedCalendarDateKey = null;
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
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (clerkInstance && clerkInstance.session) {
      const token = await clerkInstance.session.getToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
    const res = await fetch(url, {
      ...options,
      headers
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  async function refreshState() {
    appState = await api('/api/state');
    if (getSessionElapsedMs() === 0 && !liveSession.running && appState.load?.nextWorkoutId) {
      selectedWorkoutId = appState.load.nextWorkoutId;
      liveSession.workoutId = selectedWorkoutId;
    } else if (liveSession.workoutId) {
      selectedWorkoutId = liveSession.workoutId;
    }
    renderAll();
  }

  // --- Timers ---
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
    } else {
      liveSession.workoutId = selectedWorkoutId;
      liveSession.running = true;
      liveSession.startedAt = Date.now();
      if (liveSession.activeExerciseId) {
        liveSession.activeExerciseStartedAt = Date.now();
      }
      saveLiveSession();
      renderTimerStrip();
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
  }

  function resetLiveTimer() {
    liveSession = createBlankLiveSession(selectedWorkoutId);
    saveLiveSession();
    stopRestTimer();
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
    document.getElementById('rest-inline').hidden = false;
    document.querySelectorAll('[data-rest]').forEach(btn => {
      btn.classList.toggle('is-active', Number(btn.dataset.rest) === seconds);
    });
    if (!target) {
      document.querySelectorAll('[data-set-rest-pill]').forEach(el => el.remove());
    }
    updateTick();
  }

  function stopRestTimer() {
    restEndAt = null;
    restTarget = null;
    liveSession.restEndAt = null;
    liveSession.restTarget = null;
    saveLiveSession();
    document.getElementById('rest-inline').hidden = true;
    document.querySelectorAll('[data-rest]').forEach(btn => btn.classList.remove('is-active'));
    document.querySelectorAll('[data-set-rest-pill]').forEach(el => el.remove());
  }

  function updateTick() {
    const elapsedSec = Math.floor(getSessionElapsedMs() / 1000);
    const clockEl = document.getElementById('session-clock');
    if (clockEl) clockEl.textContent = formatDuration(elapsedSec);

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
    renderHeaderLoad();
    renderTimerStrip();
    renderTrainView();
    renderLoadView();
    renderPlanView();
    renderJumpView();
    renderProfileView();
  }

  function renderHeaderLoad() {
    const { load } = appState;
    const shortLabels = {
      optimal: 'Optimal',
      caution: 'Caution',
      overtraining: 'Deload',
      undertraining: load.totalSessions7 === 0 ? 'Fresh' : 'Low Load'
    };
    document.getElementById('header-load-slot').innerHTML = `
      <span class="status-pill status-${escapeHtml(load.status)}">
        <span class="status-dot" aria-hidden="true"></span>
        ${escapeHtml(shortLabels[load.status] || load.label)}
      </span>
    `;
  }

  function renderTimerStrip() {
    const strip = document.getElementById('timer-strip');
    const toggleBtn = document.getElementById('btn-toggle-timer');
    const finishBtn = document.getElementById('btn-finish-session');
    const resetBtn = document.getElementById('btn-reset-timer');

    const elapsedSec = Math.floor(getSessionElapsedMs() / 1000);
    document.getElementById('session-clock').textContent = formatDuration(elapsedSec);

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

    const hasProgress = elapsedSec > 0 || Object.values(liveSession.completedSets).some(arr => arr.length > 0);
    finishBtn.hidden = !hasProgress;
    resetBtn.hidden = !hasProgress;
  }

  function renderTrainView() {
    const { workouts, load } = appState;

    const selector = document.getElementById('workout-selector');
    selector.innerHTML = workouts.map(w => {
      const isSelected = w.id === selectedWorkoutId;
      const isNext = w.id === load.nextWorkoutId;
      return `<button type="button" class="seg-btn ${isSelected ? 'is-selected' : ''}" data-select-workout="${escapeHtml(w.id)}" aria-pressed="${isSelected}">
        <span>${escapeHtml(w.code)}</span>
        ${isNext ? '<span class="next-dot" title="Next up" aria-label="Next up"></span>' : ''}
      </button>`;
    }).join('');

    const workout = workouts.find(w => w.id === selectedWorkoutId) || workouts[0];
    const totalSets = workout.exercises.reduce((sum, e) => sum + (e.sets || 1), 0);
    const doneSets = workout.exercises.reduce((sum, e) => sum + ((liveSession.completedSets[e.id] || []).length), 0);

    document.getElementById('main-heading').textContent = workout.title;
    document.getElementById('session-meta').textContent = `${workout.targetMinutes}m · ${doneSets}/${totalSets} sets`;

    renderExerciseList();
  }

  function renderExerciseList() {
    const workout = appState.workouts.find(w => w.id === selectedWorkoutId) || appState.workouts[0];
    const list = document.getElementById('exercise-list');

    list.innerHTML = workout.exercises.map(ex => {
      const doneArr = liveSession.completedSets[ex.id] || [];
      const isComplete = doneArr.length >= ex.sets;
      const isTiming = liveSession.running && liveSession.activeExerciseId === ex.id;
      const exElapsedSec = Math.floor(getExerciseElapsedMs(ex.id) / 1000);
      const effort = EFFORT_META[ex.effort] || EFFORT_META.controlled;
      const cueOpen = expandedCues.has(ex.id);

      const setButtons = Array.from({ length: ex.sets }, (_, idx) => {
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

      return `<li class="exercise-row ${isComplete ? 'is-complete' : ''} ${isTiming ? 'is-timing' : ''}">
        <div class="ex-top">
          <div class="ex-main">
            <div class="ex-title-line">
              <span class="exercise-name">${escapeHtml(ex.name)}</span>
              <span class="effort-pill ${effort.cls}">${ex.effort === 'max' ? ICONS.flame : ''}${effort.label}</span>
            </div>
            <div class="ex-specs">
              ${ex.sets} × ${escapeHtml(ex.reps)}${ex.restSec > 0 ? ` · ${ex.restSec}s rest` : ''}
            </div>
          </div>

          <div class="ex-actions">
            ${exElapsedSec > 0 || isTiming ? `<span class="ex-timer-pill" data-ex-timer="${escapeHtml(ex.id)}">${formatDuration(exElapsedSec)}</span>` : ''}
            <button type="button" class="icon-btn ${isTiming ? 'is-active' : ''}" data-time-exercise="${escapeHtml(ex.id)}" aria-label="${isTiming ? 'Stop timing' : 'Time'} ${escapeHtml(ex.name)}" title="Time exercise">
              ${ICONS.timer}
            </button>
            ${ex.link ? `<a class="icon-btn icon-btn-yt" href="${escapeHtml(ex.link)}" target="_blank" rel="noopener noreferrer" aria-label="Watch YouTube video for ${escapeHtml(ex.name)}" title="Form video">${ICONS.youtube}</a>` : ''}
            ${ex.cues ? `<button type="button" class="icon-btn ${cueOpen ? 'is-active' : ''}" data-toggle-cue="${escapeHtml(ex.id)}" aria-expanded="${cueOpen}" aria-label="Form cue for ${escapeHtml(ex.name)}" title="Form cue">${ICONS.info}</button>` : ''}
            <button type="button" class="icon-btn" data-edit-exercise="${escapeHtml(ex.id)}" aria-label="Edit ${escapeHtml(ex.name)}" title="Edit">
              ${ICONS.edit}
            </button>
          </div>
        </div>

        ${ex.cues ? `<p class="ex-cue" ${cueOpen ? '' : 'hidden'}>${escapeHtml(ex.cues)}</p>` : ''}

        <div class="set-checks" role="group" aria-label="Sets for ${escapeHtml(ex.name)}">
          ${setButtons}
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
      const totalMins = plyoMins + bballMins;
      const parts = [];
      if (plyoMins > 0) parts.push(`Plyo ${plyoMins}m`);
      if (bballMins > 0) parts.push(`Basketball ${bballMins}m`);
      dayTotals.push({
        label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        dateTitle: `${formatDateShort(d.toISOString())}: ${totalMins} min${parts.length ? ` (${parts.join(', ')})` : ''}`,
        plyoMins,
        bballMins,
        totalMins
      });
    }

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
      return `<div class="bar-col" title="${escapeHtml(d.dateTitle)}">
        ${d.totalMins > 0 ? `<span class="bar-val">${d.totalMins}</span>` : ''}
        ${barInner}
        <span class="bar-day">${escapeHtml(d.label)}</span>
      </div>`;
    }).join('');

    const histEl = document.getElementById('session-history-list');
    if (sessions.length === 0) {
      histEl.innerHTML = `<p class="empty-state">No sessions logged yet.</p>`;
    } else {
      histEl.innerHTML = `<ul class="history-list">
        ${sessions.slice(0, 20).map(s => {
          const mins = Math.max(1, Math.round((s.durationSeconds || 0) / 60));
          return `<li class="history-item">
            <div class="history-main">
              <span class="history-title">${escapeHtml(s.workoutCode)} · ${mins}m</span>
              <span class="history-meta">${escapeHtml(formatDateShort(s.completedAt))} · ${s.totalContacts || 0} contacts · RPE ${s.rpe} · Knees ${s.kneeSoreness}/10</span>
            </div>
            <button type="button" class="icon-btn" data-delete-session="${escapeHtml(s.id)}" aria-label="Delete session">${ICONS.trash}</button>
          </li>`;
        }).join('')}
      </ul>`;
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

    for (const s of daySessions) {
      const mins = Math.max(1, Math.round((s.durationSeconds || 0) / 60));
      const isCourt = s.workoutId === 'day-pickup';
      itemsHtml.push(`<div class="cal-detail-row">
        <div class="cal-detail-info">
          <span class="cal-detail-title">
            <span class="cal-badge ${isCourt ? 'cal-badge-bball' : 'cal-badge-plyo'}">${escapeHtml(s.workoutCode)}</span>
            ${escapeHtml(s.workoutTitle)} · ${mins}m
          </span>
          <span class="cal-detail-meta">${s.totalContacts || 0} contacts · RPE ${s.rpe} · Knees ${s.kneeSoreness}/10</span>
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
        <span class="stat-val">${bestTest ? `${bestTest.verticalInches}"` : '—'}</span>
        <span class="stat-lbl">Best Vert</span>
      </div>
      <div class="stat-cell">
        <span class="stat-val">${standingReach}"</span>
        <span class="stat-lbl">Reach</span>
      </div>
      <div class="stat-cell">
        <span class="stat-val">${bestTest ? (toRim === 0 ? 'Rim!' : `${toRim}"`) : '—'}</span>
        <span class="stat-lbl">To Rim</span>
      </div>
      <div class="stat-cell">
        <span class="stat-val">${bestTest ? (toDunk === 0 ? 'Dunk!' : `${toDunk}"`) : '—'}</span>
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
          <span>Reach ${standingReach}"</span>
          <span>Rim 120"</span>
          <span>Dunk 126"</span>
        </div>
      </div>
    `;

    const hist = document.getElementById('jump-history-list');
    if (jumpTests.length === 0) {
      hist.innerHTML = `<p class="empty-state">No jump tests logged yet.</p>`;
    } else {
      hist.innerHTML = `<ul class="history-list">
        ${jumpTests.map(t => `<li class="history-item">
          <div class="history-main">
            <span class="history-title">${t.verticalInches}" (${Math.round(t.verticalInches * 2.54)} cm) · ${escapeHtml(t.type)}</span>
            <span class="history-meta">${escapeHtml(formatDateShort(t.date))} · Touch ${t.maxTouchInches}"</span>
          </div>
          <button type="button" class="icon-btn" data-delete-jump="${escapeHtml(t.id)}" aria-label="Delete jump test">${ICONS.trash}</button>
        </li>`).join('')}
      </ul>`;
    }
  }

  function renderProfileView() {
    const equipment = Array.isArray(appState.equipment) ? appState.equipment : [];
    const ownedCount = equipment.filter(e => e.owned).length;
    const summaryEl = document.getElementById('equipment-summary');
    if (summaryEl) {
      summaryEl.textContent = `${ownedCount}/${equipment.length} owned`;
    }

    const listEl = document.getElementById('equipment-list');
    if (listEl) {
      if (equipment.length === 0) {
        listEl.innerHTML = `<li class="equipment-row"><p class="empty-state">No equipment configured yet.</p></li>`;
      } else {
        listEl.innerHTML = equipment.map(item => {
          const catLabel = EQUIPMENT_CATEGORY_LABELS[item.category] || 'Other';
          const steps = computeWeightSteps(item.config);
          const weightsHtml = steps.length > 0
            ? `<div class="equipment-weights" aria-label="Available weights">
                ${steps.map(kg => `<span class="weight-chip">${kg} kg</span>`).join('')}
              </div>`
            : '';
          const modelBadge = item.config?.label
            ? `<span class="equipment-badge ${item.owned ? 'is-owned' : ''}">${escapeHtml(item.config.label)}</span>`
            : '';
          return `<li class="equipment-row ${item.owned ? 'is-owned' : 'is-unowned'}">
            <div class="equipment-main">
              <div class="equipment-title-line">
                <span class="equipment-name">${escapeHtml(item.name)}</span>
                ${modelBadge}
                <span class="equipment-badge">${escapeHtml(catLabel)}</span>
              </div>
              ${item.notes ? `<p class="equipment-notes">${escapeHtml(item.notes)}</p>` : ''}
              ${weightsHtml}
            </div>
            <div class="equipment-controls">
              <button type="button" class="icon-btn" data-edit-equipment="${escapeHtml(item.id)}" aria-label="Edit ${escapeHtml(item.name)}" title="Edit">
                ${ICONS.edit}
              </button>
              ${item.custom ? `<button type="button" class="icon-btn" data-delete-equipment="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.name)}" title="Delete">${ICONS.trash}</button>` : ''}
              <label class="switch" title="${item.owned ? 'Owned' : 'Not owned'}">
                <input type="checkbox" role="switch" data-toggle-equipment="${escapeHtml(item.id)}" ${item.owned ? 'checked' : ''} aria-label="Have ${escapeHtml(item.name)}">
              </label>
            </div>
          </li>`;
        }).join('');
      }
    }

    const profile = appState.athleteProfile || {};
    const heightIn = profile.heightInches || 76;
    const reachIn = profile.standingReachInches || 100;
    const rimIn = profile.rimHeightInches || 120;
    const targetSessions = profile.targetSessionsPerWeek || 3;

    const heightInput = document.getElementById('profile-height');
    if (heightInput && document.activeElement !== heightInput) heightInput.value = heightIn;
    const reachInput = document.getElementById('profile-reach');
    if (reachInput && document.activeElement !== reachInput) reachInput.value = reachIn;
    const rimInput = document.getElementById('profile-rim');
    if (rimInput && document.activeElement !== rimInput) rimInput.value = rimIn;
    const sessionsInput = document.getElementById('profile-sessions');
    if (sessionsInput && document.activeElement !== sessionsInput) sessionsInput.value = targetSessions;

    const previewEl = document.getElementById('profile-cm-preview');
    if (previewEl) {
      previewEl.textContent = `${Math.round(heightIn * 2.54)} cm · Reach ${Math.round(reachIn * 2.54)} cm`;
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

    document.getElementById('dialog-edit-exercise').showModal();
  }

  function updateEquipmentWeightsPreview() {
    const hasWeights = document.getElementById('eq-has-weights').checked;
    const fieldsBox = document.getElementById('eq-weight-fields');
    fieldsBox.hidden = !hasWeights;
    if (!hasWeights) return;

    const baseKg = Number(document.getElementById('eq-base-kg').value);
    const plateKg = Number(document.getElementById('eq-plate-kg').value);
    const plateCount = Number(document.getElementById('eq-plate-count').value);
    const steps = computeWeightSteps({ baseKg, plateKg, plateCount });
    const previewEl = document.getElementById('eq-weights-preview');
    previewEl.textContent = steps.length > 0
      ? `Steps: ${steps.map(kg => `${kg} kg`).join(' · ')}`
      : '';
  }

  function openEquipmentDialog(equipmentId = null) {
    const dialog = document.getElementById('dialog-equipment');
    const titleEl = document.getElementById('eq-dialog-title');
    const submitBtn = document.getElementById('eq-submit-btn');
    const item = equipmentId
      ? (appState.equipment || []).find(e => e.id === equipmentId)
      : null;

    document.getElementById('eq-id').value = item ? item.id : '';
    document.getElementById('eq-name').value = item ? item.name : '';
    document.getElementById('eq-category').value = item ? (item.category || 'other') : 'load';
    document.getElementById('eq-notes').value = item ? (item.notes || '') : '';

    const hasWeights = Boolean(item && item.config);
    document.getElementById('eq-has-weights').checked = hasWeights;
    document.getElementById('eq-config-label').value = item?.config?.label || '';
    document.getElementById('eq-base-kg').value = item?.config?.baseKg ?? 6;
    document.getElementById('eq-plate-kg').value = item?.config?.plateKg ?? 1;
    document.getElementById('eq-plate-count').value = item?.config?.plateCount ?? 4;

    titleEl.textContent = item ? 'Edit Equipment' : 'Add Equipment';
    submitBtn.textContent = item ? 'Save' : 'Add';

    updateEquipmentWeightsPreview();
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

    document.querySelectorAll('[data-rest]').forEach(btn => {
      btn.addEventListener('click', () => startRestTimer(Number(btn.dataset.rest)));
    });
    document.getElementById('btn-stop-rest').addEventListener('click', stopRestTimer);

    const restGoOverlay = document.getElementById('rest-go-overlay');
    if (restGoOverlay) {
      restGoOverlay.addEventListener('click', dismissRestGoOverlay);
    }
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && restGoOverlay && !restGoOverlay.hidden) {
        dismissRestGoOverlay();
      }
    });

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
      document.getElementById('dialog-add-exercise').showModal();
    });

    document.getElementById('btn-open-jump-dialog').addEventListener('click', () => {
      document.getElementById('jump-reach').value = appState.athleteProfile.standingReachInches || 100;
      document.getElementById('jump-touch').value = '';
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
      const rpe = Number(document.getElementById('finish-rpe').value) || 7;
      const kneeSoreness = Number(document.getElementById('finish-soreness').value) || 2;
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
        liveSession = createBlankLiveSession(appState.load.nextWorkoutId || 'day-a');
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
            cues: document.getElementById('edit-ex-cues').value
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
            cues: document.getElementById('add-ex-cues').value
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

      try {
        appState = await api('/api/jump-tests', {
          method: 'POST',
          body: JSON.stringify({
            type: document.getElementById('jump-type').value,
            standingReachInches: Number(document.getElementById('jump-reach').value),
            maxTouchInches: Number(document.getElementById('jump-touch').value),
            notes: document.getElementById('jump-notes').value
          })
        });
        renderJumpView();
        showToast('Saved');
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('session-history-list').addEventListener('click', async e => {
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

    document.getElementById('eq-has-weights').addEventListener('change', updateEquipmentWeightsPreview);
    ['eq-base-kg', 'eq-plate-kg', 'eq-plate-count'].forEach(id => {
      document.getElementById(id).addEventListener('input', updateEquipmentWeightsPreview);
    });

    document.getElementById('equipment-list').addEventListener('change', async e => {
      const toggle = e.target.closest('[data-toggle-equipment]');
      if (!toggle) return;
      const id = toggle.dataset.toggleEquipment;
      const owned = toggle.checked;
      try {
        appState = await api(`/api/equipment/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ owned })
        });
        renderProfileView();
      } catch (err) {
        toggle.checked = !owned;
        showToast(err.message);
      }
    });

    document.getElementById('equipment-list').addEventListener('click', async e => {
      const editBtn = e.target.closest('[data-edit-equipment]');
      if (editBtn) {
        openEquipmentDialog(editBtn.dataset.editEquipment);
        return;
      }
      const delBtn = e.target.closest('[data-delete-equipment]');
      if (delBtn) {
        try {
          appState = await api(`/api/equipment/${encodeURIComponent(delBtn.dataset.deleteEquipment)}`, {
            method: 'DELETE'
          });
          renderProfileView();
          showToast('Removed');
        } catch (err) {
          showToast(err.message);
        }
      }
    });

    const eqDialog = document.getElementById('dialog-equipment');
    eqDialog.addEventListener('close', async () => {
      const action = eqDialog.returnValue;
      eqDialog.returnValue = '';
      if (action !== 'save') return;

      const id = document.getElementById('eq-id').value;
      const hasWeights = document.getElementById('eq-has-weights').checked;
      const payload = {
        name: document.getElementById('eq-name').value.trim(),
        category: document.getElementById('eq-category').value,
        notes: document.getElementById('eq-notes').value.trim(),
        config: hasWeights
          ? {
              label: document.getElementById('eq-config-label').value.trim(),
              baseKg: Number(document.getElementById('eq-base-kg').value),
              plateKg: Number(document.getElementById('eq-plate-kg').value),
              plateCount: Number(document.getElementById('eq-plate-count').value)
            }
          : null
      };

      try {
        if (id) {
          appState = await api(`/api/equipment/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify(payload)
          });
          showToast('Saved');
        } else {
          appState = await api('/api/equipment', {
            method: 'POST',
            body: JSON.stringify({ ...payload, owned: true })
          });
          showToast('Equipment added');
        }
        renderProfileView();
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById('form-athlete-profile').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        appState = await api('/api/settings', {
          method: 'PATCH',
          body: JSON.stringify({
            heightInches: Number(document.getElementById('profile-height').value),
            standingReachInches: Number(document.getElementById('profile-reach').value),
            rimHeightInches: Number(document.getElementById('profile-rim').value),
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

      const quickLogBtn = e.target.closest('[data-cal-quick-log]');
      if (quickLogBtn) {
        openFinishDialog(appState?.load?.nextWorkoutId || selectedWorkoutId);
      }
    });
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
    const headerAuthSlot = document.getElementById('header-auth-slot');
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

      if (!userButtonMounted) {
        headerAuthSlot.innerHTML = '<div id="clerk-user-button"></div>';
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

    shell.classList.add('is-signed-out');
    appContent.hidden = true;
    authGate.hidden = false;

    headerAuthSlot.innerHTML = `
      <button type="button" class="btn btn-ghost auth-btn" id="btn-header-signin">Sign in</button>
      <button type="button" class="btn btn-primary auth-btn" id="btn-header-signup">Sign up</button>
    `;
    document.getElementById('btn-header-signin').addEventListener('click', () => {
      clerkInstance.openSignIn();
    });
    document.getElementById('btn-header-signup').addEventListener('click', () => {
      clerkInstance.openSignUp();
    });

    if (!signInMounted && signInMount) {
      signInMount.innerHTML = '';
      clerkInstance.mountSignIn(signInMount);
      signInMounted = true;
    }
  }

  async function initAuth() {
    const shell = document.querySelector('.app-shell');
    const authGate = document.getElementById('auth-gate');
    const signInMount = document.getElementById('clerk-auth-mount');

    shell.classList.add('is-signed-out');

    const configRes = await fetch('/api/config');
    const config = await configRes.json().catch(() => ({}));
    if (!config.publishableKey) {
      authGate.hidden = false;
      signInMount.innerHTML = '<p class="meta-inline">Clerk publishable key is not configured on the server.</p>';
      return;
    }

    clerkInstance = await loadClerkScript(config.publishableKey);
    await clerkInstance.load({
      ui: {
        ClerkUI: window.__internal_ClerkUICtor
      }
    });

    let lastHandledUserId = undefined;
    const handleAuthChange = async () => {
      const nextId = clerkInstance.user ? clerkInstance.user.id : null;
      if (nextId === lastHandledUserId) return;
      lastHandledUserId = nextId;
      await syncAuthUi();
    };

    await handleAuthChange();
    clerkInstance.addListener(() => {
      handleAuthChange();
    });
  }

  const appBootStartedAt = performance.now();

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
      };
      loader.addEventListener('transitionend', finish, { once: true });
      window.setTimeout(finish, 500);
    }, waitMs);
  }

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
