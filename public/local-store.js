(() => {
  'use strict';

  const LOCAL_STATE_KEY = 'rimreach_device_state_v1';
  const STORAGE_MODE_KEY = 'rimreach_storage_mode_v1'; // 'device' | 'cloud'
  const SERVER_URL_KEY = 'rimreach_cloud_server_url_v1';
  const DEFAULT_NATIVE_SERVER_URL = 'http://100.109.141.57:3840';

  const engine = window.RimReachEngine;
  let hydratedFromFs = false;

  function isNative() {
    return Boolean(window.RimReachNative && window.RimReachNative.isNative());
  }

  function getStorageMode() {
    const saved = localStorage.getItem(STORAGE_MODE_KEY);
    if (saved === 'device' || saved === 'cloud') return saved;
    return null;
  }

  function setStorageMode(mode) {
    if (mode === 'device' || mode === 'cloud') {
      localStorage.setItem(STORAGE_MODE_KEY, mode);
    } else {
      localStorage.removeItem(STORAGE_MODE_KEY);
    }
  }

  function getCloudServerUrl() {
    const saved = (localStorage.getItem(SERVER_URL_KEY) || '').trim().replace(/\/+$/, '');
    if (saved) return saved;
    if (isNative()) return DEFAULT_NATIVE_SERVER_URL;
    return '';
  }

  function setCloudServerUrl(url) {
    const cleaned = String(url || '').trim().replace(/\/+$/, '');
    if (cleaned) {
      localStorage.setItem(SERVER_URL_KEY, cleaned);
    } else {
      localStorage.removeItem(SERVER_URL_KEY);
    }
  }

  function resolveApiUrl(pathname) {
    if (/^https?:\/\//i.test(pathname)) return pathname;
    const base = getCloudServerUrl();
    return base ? `${base}${pathname}` : pathname;
  }

  function hasLocalData() {
    try {
      const raw = localStorage.getItem(LOCAL_STATE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(
        (Array.isArray(parsed.sessions) && parsed.sessions.length > 0) ||
        (Array.isArray(parsed.jumpTests) && parsed.jumpTests.length > 0) ||
        (Array.isArray(parsed.courtWarmupDates) && parsed.courtWarmupDates.length > 0)
      );
    } catch {
      return false;
    }
  }

  function readLocalRaw() {
    try {
      const raw = localStorage.getItem(LOCAL_STATE_KEY);
      if (raw) {
        return engine.normalizeData(JSON.parse(raw));
      }
    } catch {}
    const initial = engine.createInitialData();
    saveLocalRaw(initial);
    return initial;
  }

  function saveLocalRaw(data) {
    try {
      localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(data));
    } catch {}
    if (window.RimReachNative) {
      window.RimReachNative.writeLocalBackup(data);
    }
  }

  async function hydrateLocalFromDeviceBackup() {
    if (hydratedFromFs) return;
    hydratedFromFs = true;
    if (!window.RimReachNative || !window.RimReachNative.isNative()) return;
    const existing = localStorage.getItem(LOCAL_STATE_KEY);
    if (existing) return;
    const backup = await window.RimReachNative.readLocalBackup();
    if (backup && typeof backup === 'object') {
      const normalized = engine.normalizeData(backup);
      localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(normalized));
    }
  }

  function importIntoLocal(incomingState, mode = 'merge') {
    const base = readLocalRaw();
    const merged = engine.mergeUserStates(base, incomingState, mode);
    saveLocalRaw(merged);
    return engine.buildFullState(merged);
  }

  async function handleLocalApi(pathname, options = {}) {
    await hydrateLocalFromDeviceBackup();
    const method = String(options.method || 'GET').toUpperCase();
    const body = options.body ? JSON.parse(options.body) : {};
    const data = readLocalRaw();

    if (method === 'GET' && pathname === '/api/state') {
      return engine.buildFullState(data);
    }

    if (method === 'POST' && pathname === '/api/sessions') {
      const { session } = engine.applyAddSession(data, body);
      saveLocalRaw(data);
      return { session, state: engine.buildFullState(data) };
    }

    if (method === 'PATCH' && pathname.startsWith('/api/sessions/')) {
      const id = decodeURIComponent(pathname.slice('/api/sessions/'.length));
      const updated = engine.applyUpdateSession(data, id, body);
      if (!updated) throw new Error('Session not found');
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    if (method === 'DELETE' && pathname.startsWith('/api/sessions/')) {
      const id = decodeURIComponent(pathname.slice('/api/sessions/'.length));
      const { changed } = engine.applyDeleteSession(data, id);
      if (changed) saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    const exUpdateMatch = pathname.match(/^\/api\/workouts\/([^/]+)\/exercises\/([^/]+)$/);
    if (method === 'PATCH' && exUpdateMatch) {
      const [, workoutId, exerciseId] = exUpdateMatch.map(decodeURIComponent);
      const updated = engine.applyUpdateExercise(data, workoutId, exerciseId, body);
      if (!updated) throw new Error('Workout or exercise not found');
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    const exAddMatch = pathname.match(/^\/api\/workouts\/([^/]+)\/exercises$/);
    if (method === 'POST' && exAddMatch) {
      const workoutId = decodeURIComponent(exAddMatch[1]);
      const updated = engine.applyAddExercise(data, workoutId, body);
      if (!updated) throw new Error('Workout not found');
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    if (method === 'POST' && pathname === '/api/jump-tests') {
      engine.applyAddJumpTest(data, body);
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    if (method === 'DELETE' && pathname.startsWith('/api/jump-tests/')) {
      const id = decodeURIComponent(pathname.slice('/api/jump-tests/'.length));
      engine.applyDeleteJumpTest(data, id);
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    if (method === 'PATCH' && pathname === '/api/settings') {
      engine.applyUpdateSettings(data, body);
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    if (method === 'PATCH' && pathname === '/api/basketball-schedule') {
      engine.applyUpdateBasketballSchedule(data, body);
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    if (method === 'POST' && pathname === '/api/basketball-schedule/cancel-date') {
      engine.applySetBasketballDateCancelled(data, body.date, Boolean(body.cancelled));
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    if (method === 'POST' && pathname === '/api/basketball-schedule/cancel-week') {
      engine.applySetBasketballWeekCancelled(data, body.weekStart || body.date, Boolean(body.cancelled));
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    if (method === 'POST' && pathname === '/api/court-warmup') {
      engine.applySetCourtWarmup(data, body.date, Boolean(body.done));
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    if (method === 'PATCH' && pathname.startsWith('/api/equipment/')) {
      const id = decodeURIComponent(pathname.slice('/api/equipment/'.length));
      const updated = engine.applyUpdateEquipment(data, id, body);
      if (!updated) throw new Error('Equipment not found');
      saveLocalRaw(data);
      return engine.buildFullState(data);
    }

    throw new Error(`Unsupported local API route: ${method} ${pathname}`);
  }

  window.RimReachStorage = {
    DEFAULT_NATIVE_SERVER_URL,
    getStorageMode,
    setStorageMode,
    getCloudServerUrl,
    setCloudServerUrl,
    resolveApiUrl,
    hasLocalData,
    readLocalRaw,
    importIntoLocal,
    hydrateLocalFromDeviceBackup,
    handleLocalApi
  };
})();
