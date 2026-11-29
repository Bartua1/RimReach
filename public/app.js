(() => {
  'use strict';

  const STORAGE_KEY = 'rimreach_active_session_v1';

  const EFFORT_META = {
    soft: { label: 'Soft', cls: 'effort-soft' },
    controlled: { label: 'Controlled', cls: 'effort-controlled' },
    high: { label: 'High', cls: 'effort-high' },
    max: { label: 'Max Effort', cls: 'effort-max' }
  };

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

  let liveSession = loadLiveSession();
  let restEndAt = liveSession.restEndAt && liveSession.restEndAt > Date.now() ? liveSession.restEndAt : null;
  let restTarget = restEndAt ? (liveSession.restTarget || null) : null;
  let restAudioCtx = null;

  function loadLiveSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(liveSession));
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
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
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

  function startRestTimer(seconds, target = null) {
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
        stopRestTimer();
        playRestBeep();
        showToast('Rest done — go!');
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
    const { load, sessions } = appState;
    const banner = document.getElementById('load-banner');
    banner.className = `load-banner status-${load.status}`;
    banner.innerHTML = `
      <h2>${escapeHtml(load.label)}</h2>
      <p>${escapeHtml(load.recommendation)}</p>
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

    const chartEl = document.getElementById('volume-chart');
    const dayTotals = [];
    const today = new Date();
    today.setHours(12, 0, 0, 0);

    for (let i = 13; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400000);
      const key = toLocalDateKey(d);
      const mins = Math.round(
        sessions
          .filter(s => toLocalDateKey(s.completedAt) === key)
          .reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60
      );
      dayTotals.push({
        label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        dateTitle: `${formatDateShort(d.toISOString())}: ${mins} min`,
        mins
      });
    }

    const maxMins = Math.max(60, ...dayTotals.map(d => d.mins));
    chartEl.innerHTML = dayTotals.map(d => {
      const barPx = d.mins > 0 ? Math.max(10, Math.round((d.mins / maxMins) * 76)) : 4;
      const cls = d.mins > 65 ? 'is-long' : d.mins > 0 ? 'has-work' : '';
      return `<div class="bar-col" title="${escapeHtml(d.dateTitle)}">
        ${d.mins > 0 ? `<span class="bar-val">${d.mins}</span>` : ''}
        <div class="bar-fill ${cls}" style="block-size:${barPx}px"></div>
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

  function switchView(view) {
    document.querySelectorAll('[data-panel]').forEach(panel => {
      panel.hidden = panel.dataset.panel !== view;
    });
    document.querySelectorAll('[data-view]').forEach(btn => {
      const active = btn.dataset.view === view;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    const titles = { train: 'Train | RimReach', load: 'Load | RimReach', plan: 'Plan | RimReach', jump: 'Jump | RimReach' };
    document.title = titles[view] || 'RimReach';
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

  function bindEvents() {
    document.querySelectorAll('[data-view]').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('btn-toggle-timer').addEventListener('click', toggleSessionTimer);
    document.getElementById('btn-reset-timer').addEventListener('click', resetLiveTimer);
    document.getElementById('btn-finish-session').addEventListener('click', () => openFinishDialog(selectedWorkoutId));
    document.getElementById('btn-quick-log-pickup').addEventListener('click', () => openFinishDialog('day-pickup'));

    document.querySelectorAll('[data-rest]').forEach(btn => {
      btn.addEventListener('click', () => startRestTimer(Number(btn.dataset.rest)));
    });
    document.getElementById('btn-stop-rest').addEventListener('click', stopRestTimer);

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
  }

  document.addEventListener('DOMContentLoaded', async () => {
    initDialogFallbacks();
    bindEvents();
    if (restEndAt && restEndAt > Date.now()) {
      document.getElementById('rest-inline').hidden = false;
      updateTick();
    }
    setInterval(updateTick, 250);
    try {
      await refreshState();
    } catch {
      showToast('Server offline');
    }
  });
})();
