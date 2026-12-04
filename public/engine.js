(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./program-data').DEFAULT_PROGRAM);
  } else {
    root.RimReachEngine = factory(root.RimReachProgram.DEFAULT_PROGRAM);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DEFAULT_PROGRAM) {
  'use strict';

  const VALID_MUSCLES = [
    'quads', 'glutes', 'hamstrings', 'calves', 'tibialis',
    'ankles', 'hipFlexors', 'adductors', 'core', 'lowerBack',
    'upperBack', 'shoulders', 'chest'
  ];
  const VALID_EQUIPMENT_IDS = DEFAULT_PROGRAM.equipment.map(e => e.id);
  const VALID_BAND_LEVELS = ['light', 'medium', 'heavy', 'extra-heavy'];
  const VALID_BOX_HEIGHTS = ['low', 'medium', 'high'];
  const VALID_COURT_ITEMS = ['ball', 'rim-10ft', 'rim-adjustable'];

  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME_STR_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

  function deepClone(obj) {
    if (typeof structuredClone === 'function') {
      return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
  }

  function generateUuid() {
    if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.floor(Math.random() * 16);
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function generateShortHex(len = 8) {
    let out = '';
    for (let i = 0; i < len; i++) {
      out += Math.floor(Math.random() * 16).toString(16);
    }
    return out;
  }

  function createInitialData() {
    return {
      currentPhaseId: 'phase-1',
      athleteProfile: { ...DEFAULT_PROGRAM.athleteProfile },
      basketballSchedule: deepClone(DEFAULT_PROGRAM.basketballSchedule),
      courtWarmupDates: [],
      equipment: deepClone(DEFAULT_PROGRAM.equipment),
      workouts: deepClone(DEFAULT_PROGRAM.workouts),
      sessions: [],
      jumpTests: []
    };
  }

  function sanitizeMuscles(raw, fallback = { primary: [], secondary: [] }) {
    if (!raw || typeof raw !== 'object') {
      return {
        primary: Array.isArray(fallback?.primary) ? [...fallback.primary] : [],
        secondary: Array.isArray(fallback?.secondary) ? [...fallback.secondary] : []
      };
    }
    const primary = Array.isArray(raw.primary)
      ? [...new Set(raw.primary.filter(m => VALID_MUSCLES.includes(m)))]
      : [];
    const primarySet = new Set(primary);
    const secondary = Array.isArray(raw.secondary)
      ? [...new Set(raw.secondary.filter(m => VALID_MUSCLES.includes(m) && !primarySet.has(m)))]
      : [];
    return { primary, secondary };
  }

  function sanitizeEquipmentIdList(raw, fallback = []) {
    if (!Array.isArray(raw)) {
      return Array.isArray(fallback) ? [...fallback] : [];
    }
    return [...new Set(raw.filter(id => VALID_EQUIPMENT_IDS.includes(id)))];
  }

  function backfillEfforts(workouts) {
    const defaultMap = new Map();
    for (const w of DEFAULT_PROGRAM.workouts) {
      for (const ex of w.exercises) {
        defaultMap.set(ex.id, ex);
      }
    }
    for (const w of workouts) {
      for (const ex of w.exercises || []) {
        const def = defaultMap.get(ex.id);
        if (!ex.effort) {
          ex.effort = def?.effort || 'controlled';
        }
        if (!ex.muscles || typeof ex.muscles !== 'object') {
          ex.muscles = sanitizeMuscles(def?.muscles);
        } else {
          ex.muscles = sanitizeMuscles(ex.muscles);
        }
        if (!Array.isArray(ex.requiredEquipment)) {
          ex.requiredEquipment = sanitizeEquipmentIdList(def?.requiredEquipment);
        } else {
          ex.requiredEquipment = sanitizeEquipmentIdList(ex.requiredEquipment);
        }
        if (!Array.isArray(ex.optionalLoad)) {
          ex.optionalLoad = sanitizeEquipmentIdList(def?.optionalLoad);
        } else {
          ex.optionalLoad = sanitizeEquipmentIdList(ex.optionalLoad);
        }
      }
    }
    return workouts;
  }

  function sanitizeEquipmentConfig(configType, raw, fallback) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const def = fallback && typeof fallback === 'object' ? fallback : {};

    switch (configType) {
      case 'vest': {
        const baseKg = Number(src.baseKg);
        const plateKg = Number(src.plateKg);
        const plateCount = Number(src.plateCount);
        return {
          preset: typeof src.preset === 'string' ? src.preset.trim().slice(0, 40) : (def.preset || 'custom'),
          label: typeof src.label === 'string' && src.label.trim() ? src.label.trim().slice(0, 80) : (def.label || 'Weighted Vest'),
          baseKg: Number.isFinite(baseKg) ? Math.min(100, Math.max(0, Number(baseKg.toFixed(2)))) : (def.baseKg ?? 6),
          plateKg: Number.isFinite(plateKg) ? Math.min(50, Math.max(0, Number(plateKg.toFixed(2)))) : (def.plateKg ?? 1),
          plateCount: Number.isFinite(plateCount) ? Math.min(30, Math.max(0, Math.round(plateCount))) : (def.plateCount ?? 4)
        };
      }
      case 'bands': {
        const list = Array.isArray(src.levels)
          ? [...new Set(src.levels.filter(l => VALID_BAND_LEVELS.includes(l)))]
          : (def.levels || ['heavy']);
        return { levels: list.length > 0 ? list : ['heavy'] };
      }
      case 'dumbbells': {
        const style = ['fixed', 'adjustable'].includes(src.style) ? src.style : (def.style || 'adjustable');
        const maxKg = Number(src.maxKg);
        return {
          style,
          maxKg: Number.isFinite(maxKg) ? Math.min(100, Math.max(1, Number(maxKg.toFixed(1)))) : (def.maxKg ?? 15)
        };
      }
      case 'box': {
        const list = Array.isArray(src.heights)
          ? [...new Set(src.heights.filter(h => VALID_BOX_HEIGHTS.includes(h)))]
          : (def.heights || ['low']);
        return { heights: list.length > 0 ? list : ['low'] };
      }
      case 'court': {
        const list = Array.isArray(src.items)
          ? [...new Set(src.items.filter(i => VALID_COURT_ITEMS.includes(i)))]
          : (def.items || ['ball']);
        return { items: list.length > 0 ? list : ['ball'] };
      }
      case 'bar': {
        const location = ['home', 'gym-park'].includes(src.location) ? src.location : (def.location || 'home');
        return { location };
      }
      case 'plates': {
        const maxKg = Number(src.maxKg);
        return {
          maxKg: Number.isFinite(maxKg) ? Math.min(200, Math.max(1, Number(maxKg.toFixed(1)))) : (def.maxKg ?? 10)
        };
      }
      default:
        return {};
    }
  }

  function backfillEquipment(savedEquipment) {
    const byId = new Map();
    if (Array.isArray(savedEquipment)) {
      for (const item of savedEquipment) {
        if (item && typeof item.id === 'string') {
          byId.set(item.id, item);
        }
      }
    }
    return DEFAULT_PROGRAM.equipment.map(def => {
      const existing = byId.get(def.id);
      if (!existing) return deepClone(def);
      return {
        ...deepClone(def),
        owned: Boolean(existing.owned),
        config: sanitizeEquipmentConfig(def.configType, existing.config, def.config)
      };
    });
  }

  function toLocalDateKey(dateInput) {
    const d = new Date(dateInput);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseDateKey(dateKey) {
    if (!DATE_KEY_RE.test(String(dateKey || ''))) return null;
    const [y, m, d] = String(dateKey).split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function getWeekStartKey(dateKey) {
    const dt = parseDateKey(dateKey);
    if (!dt) return null;
    const offsetToMonday = (dt.getDay() + 6) % 7;
    dt.setDate(dt.getDate() - offsetToMonday);
    return toLocalDateKey(dt);
  }

  function getWeekDateKeys(weekStartKey) {
    const start = parseDateKey(weekStartKey);
    if (!start) return [];
    const keys = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12, 0, 0, 0);
      keys.push(toLocalDateKey(d));
    }
    return keys;
  }

  function parseTimeMinutes(timeStr) {
    const m = TIME_STR_RE.exec(String(timeStr || '').trim());
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function getScheduleDurationMinutes(schedule) {
    const startMin = parseTimeMinutes(schedule?.startTime);
    const endMin = parseTimeMinutes(schedule?.endTime);
    if (startMin === null || endMin === null || endMin <= startMin) return 90;
    return Math.max(15, Math.min(300, endMin - startMin));
  }

  function sanitizeBasketballSchedule(raw) {
    const def = DEFAULT_PROGRAM.basketballSchedule;
    if (!raw || typeof raw !== 'object') {
      return deepClone(def);
    }
    const enabled = raw.enabled !== undefined ? Boolean(raw.enabled) : def.enabled;
    const label = typeof raw.label === 'string' && raw.label.trim()
      ? raw.label.trim().slice(0, 80)
      : def.label;
    const days = Array.isArray(raw.days)
      ? [...new Set(raw.days.map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b)
      : [...def.days];

    let startTime = TIME_STR_RE.test(String(raw.startTime || '')) ? String(raw.startTime) : def.startTime;
    let endTime = TIME_STR_RE.test(String(raw.endTime || '')) ? String(raw.endTime) : def.endTime;
    if (parseTimeMinutes(endTime) <= parseTimeMinutes(startTime)) {
      startTime = def.startTime;
      endTime = def.endTime;
    }

    const rawContacts = Number(raw.estimatedContacts);
    const estimatedContacts = Number.isFinite(rawContacts)
      ? Math.max(0, Math.min(300, Math.round(rawContacts)))
      : def.estimatedContacts;

    const cancelledDates = Array.isArray(raw.cancelledDates)
      ? [...new Set(raw.cancelledDates.map(String).filter(k => parseDateKey(k) !== null))].sort()
      : [];

    const cancelledWeeks = Array.isArray(raw.cancelledWeeks)
      ? [...new Set(raw.cancelledWeeks.map(k => getWeekStartKey(String(k))).filter(Boolean))].sort()
      : [];

    return {
      enabled,
      label,
      days,
      startTime,
      endTime,
      estimatedContacts,
      cancelledDates,
      cancelledWeeks
    };
  }

  function isBasketballDateCancelled(schedule, dateKey) {
    if (!schedule) return false;
    if (Array.isArray(schedule.cancelledDates) && schedule.cancelledDates.includes(dateKey)) {
      return true;
    }
    const weekStart = getWeekStartKey(dateKey);
    if (weekStart && Array.isArray(schedule.cancelledWeeks) && schedule.cancelledWeeks.includes(weekStart)) {
      return true;
    }
    return false;
  }

  function getCompletedBasketballSessionsInRange(data, startMs, endMs) {
    const schedule = sanitizeBasketballSchedule(data.basketballSchedule);
    if (!schedule.enabled || schedule.days.length === 0) return [];

    const durationMinutes = getScheduleDurationMinutes(schedule);
    const endMinOfDay = parseTimeMinutes(schedule.endTime) ?? (21 * 60 + 30);
    const endHour = Math.floor(endMinOfDay / 60);
    const endMinute = endMinOfDay % 60;

    const manualCourtDates = new Set(
      (data.sessions || [])
        .filter(s => s.workoutId === 'day-pickup')
        .map(s => toLocalDateKey(s.completedAt))
    );

    const results = [];
    const startDay = new Date(startMs);
    startDay.setHours(12, 0, 0, 0);
    startDay.setDate(startDay.getDate() - 1);

    const endDay = new Date(endMs);
    endDay.setHours(12, 0, 0, 0);
    endDay.setDate(endDay.getDate() + 1);

    for (let d = new Date(startDay); d <= endDay; d.setDate(d.getDate() + 1)) {
      if (!schedule.days.includes(d.getDay())) continue;
      const dateKey = toLocalDateKey(d);
      if (isBasketballDateCancelled(schedule, dateKey)) continue;
      if (manualCourtDates.has(dateKey)) continue;

      const sessionEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), endHour, endMinute, 0, 0);
      const sessionEndMs = sessionEnd.getTime();
      if (sessionEndMs < startMs || sessionEndMs > endMs) continue;

      results.push({
        id: `bball-${dateKey}`,
        dateKey,
        workoutId: 'basketball-practice',
        workoutCode: 'Basketball',
        workoutTitle: schedule.label,
        completedAt: sessionEnd.toISOString(),
        durationSeconds: durationMinutes * 60,
        totalContacts: schedule.estimatedContacts,
        isScheduledBasketball: true
      });
    }

    return results;
  }

  function normalizeData(parsed) {
    if (!parsed || typeof parsed !== 'object') {
      return createInitialData();
    }
    const workouts = Array.isArray(parsed.workouts) && parsed.workouts.length > 0
      ? backfillEfforts(deepClone(parsed.workouts))
      : deepClone(DEFAULT_PROGRAM.workouts);
    const equipment = backfillEquipment(parsed.equipment);
    const basketballSchedule = sanitizeBasketballSchedule(parsed.basketballSchedule);
    const courtWarmupDates = Array.isArray(parsed.courtWarmupDates)
      ? [...new Set(parsed.courtWarmupDates.map(String).filter(k => parseDateKey(k) !== null))].sort()
      : [];
    return {
      currentPhaseId: parsed.currentPhaseId || 'phase-1',
      athleteProfile: { ...DEFAULT_PROGRAM.athleteProfile, ...(parsed.athleteProfile || {}) },
      basketballSchedule,
      courtWarmupDates,
      equipment,
      workouts,
      sessions: Array.isArray(parsed.sessions) ? deepClone(parsed.sessions) : [],
      jumpTests: Array.isArray(parsed.jumpTests) ? deepClone(parsed.jumpTests) : []
    };
  }

  function computeTrainingLoad(data) {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const twentyEightDaysMs = 28 * 24 * 60 * 60 * 1000;

    const recent7 = data.sessions.filter(s => (now - new Date(s.completedAt).getTime()) <= sevenDaysMs);
    const recent28 = data.sessions.filter(s => (now - new Date(s.completedAt).getTime()) <= twentyEightDaysMs);

    const bball7 = getCompletedBasketballSessionsInRange(data, now - sevenDaysMs, now);
    const bball28 = getCompletedBasketballSessionsInRange(data, now - twentyEightDaysMs, now);

    const plyoRecent7 = recent7.filter(s => s.workoutId !== 'day-pickup');
    const pickupRecent7 = recent7.filter(s => s.workoutId === 'day-pickup');

    const plyoMinutes7 = Math.round(plyoRecent7.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60);
    const basketballMinutes7 = Math.round(
      (pickupRecent7.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) +
        bball7.reduce((sum, s) => sum + (s.durationSeconds || 0), 0)) / 60
    );
    const weeklyMinutes = plyoMinutes7 + basketballMinutes7;

    const plyoContacts7 = plyoRecent7.reduce((sum, s) => sum + (s.totalContacts || 0), 0);
    const basketballContacts7 =
      pickupRecent7.reduce((sum, s) => sum + (s.totalContacts || 0), 0) +
      bball7.reduce((sum, s) => sum + (s.totalContacts || 0), 0);
    const weeklyContacts = plyoContacts7 + basketballContacts7;

    const plyoSessions7 = plyoRecent7.length;
    const basketballSessions7 = pickupRecent7.length + bball7.length;
    const totalSessions7 = plyoSessions7 + basketballSessions7;

    const avgRpe7 = recent7.length > 0
      ? Number((recent7.reduce((sum, s) => sum + (Number.isFinite(Number(s.rpe)) ? Number(s.rpe) : 6), 0) / recent7.length).toFixed(1))
      : null;
    const avgSoreness7 = recent7.length > 0
      ? Number((recent7.reduce((sum, s) => sum + (Number.isFinite(Number(s.kneeSoreness)) ? Number(s.kneeSoreness) : 2), 0) / recent7.length).toFixed(1))
      : null;

    const todayKey = toLocalDateKey(now);
    const todayDate = parseDateKey(todayKey);

    const uniqueDayKeys = [...new Set([
      ...recent7.map(s => toLocalDateKey(s.completedAt)),
      ...bball7.map(s => s.dateKey)
    ])].sort();

    let maxConsecutiveDays = 0;
    let streak = 0;
    for (let i = 0; i < uniqueDayKeys.length; i++) {
      if (i === 0) {
        streak = 1;
      } else {
        const prev = parseDateKey(uniqueDayKeys[i - 1]).getTime();
        const curr = parseDateKey(uniqueDayKeys[i]).getTime();
        const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
        streak = diffDays === 1 ? streak + 1 : 1;
      }
      if (streak > maxConsecutiveDays) maxConsecutiveDays = streak;
    }

    const activeDayKeySet = new Set([
      ...recent28.map(s => toLocalDateKey(s.completedAt)),
      ...bball28.map(s => s.dateKey)
    ]);
    const yesterdayDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() - 1, 12, 0, 0, 0);
    const yesterdayKey = toLocalDateKey(yesterdayDate);

    let currentConsecutiveDays = 0;
    let cursorDate = null;
    if (activeDayKeySet.has(todayKey)) {
      cursorDate = new Date(todayDate);
    } else if (activeDayKeySet.has(yesterdayKey)) {
      cursorDate = new Date(yesterdayDate);
    }
    while (cursorDate && activeDayKeySet.has(toLocalDateKey(cursorDate))) {
      currentConsecutiveDays += 1;
      cursorDate.setDate(cursorDate.getDate() - 1);
    }

    const total28Minutes =
      (recent28.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) +
        bball28.reduce((sum, s) => sum + (s.durationSeconds || 0), 0)) / 60;
    const chronicWeeklyMinutes = total28Minutes > 0 ? Math.round(total28Minutes / 4) : 0;

    const profile = data.athleteProfile || DEFAULT_PROGRAM.athleteProfile;
    const scheduledBballMins7 = Math.round(bball7.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60);
    const scheduledBballContacts7 = bball7.reduce((sum, s) => sum + (s.totalContacts || 0), 0);
    const effectiveOptimalMinutesMax = profile.optimalWeeklyMinutesMax + Math.round(scheduledBballMins7 * 0.75);
    const effectiveOvertrainingMinutes = profile.overtrainingWeeklyMinutes + Math.round(scheduledBballMins7 * 0.75);
    const effectiveOptimalContactsMax = profile.optimalWeeklyContactsMax + Math.round(scheduledBballContacts7 * 0.5);
    const effectiveOvertrainingContacts = profile.overtrainingWeeklyContacts + Math.round(scheduledBballContacts7 * 0.5);

    const reasons = [];
    let status = 'optimal';
    let label = 'Optimal Training Zone';
    let recommendation = basketballSessions7 > 0
      ? 'Good balance of basketball practice and explosive plyo work. Keep 48h between hard jump days.'
      : 'Great balance of explosive stimulus and tendon recovery. Keep resting 48 hours between plyo days.';

    const overtrainingSignals = [];
    if (weeklyMinutes > effectiveOvertrainingMinutes) {
      overtrainingSignals.push(`Weekly time (${weeklyMinutes} min) exceeds ${effectiveOvertrainingMinutes} min ceiling`);
    }
    if (weeklyContacts > effectiveOvertrainingContacts) {
      overtrainingSignals.push(`High jump volume (${weeklyContacts} contacts this week)`);
    }
    if (plyoSessions7 >= 5) {
      overtrainingSignals.push(`${plyoSessions7} plyo sessions in 7 days leaves no tendon recovery window`);
    }
    if (avgSoreness7 !== null && avgSoreness7 >= 7) {
      overtrainingSignals.push(`Elevated knee/Achilles soreness (${avgSoreness7}/10)`);
    }
    if (currentConsecutiveDays >= 3) {
      overtrainingSignals.push(`${currentConsecutiveDays} consecutive jumping/court days logged`);
    }

    const cautionSignals = [];
    if (weeklyMinutes > effectiveOptimalMinutesMax && weeklyMinutes <= effectiveOvertrainingMinutes) {
      cautionSignals.push(`Weekly duration (${weeklyMinutes} min) is above the sweet spot (${effectiveOptimalMinutesMax} min)`);
    }
    if (weeklyContacts > effectiveOptimalContactsMax && weeklyContacts <= effectiveOvertrainingContacts) {
      cautionSignals.push(`Ground contacts (${weeklyContacts}) are approaching the upper limit`);
    }
    if (plyoSessions7 === 4) {
      cautionSignals.push('4 plyo sessions in 7 days — watch for CNS fatigue');
    }
    if (avgSoreness7 !== null && avgSoreness7 >= 5 && avgSoreness7 < 7) {
      cautionSignals.push(`Moderate tendon soreness (${avgSoreness7}/10)`);
    }
    if (currentConsecutiveDays === 2) {
      cautionSignals.push('Back-to-back jumping/court days detected');
    }

    if (overtrainingSignals.length > 0) {
      status = 'overtraining';
      label = 'Overtraining Risk — Deload';
      reasons.push(...overtrainingSignals);
      recommendation = 'Take 48–72 hours completely off jumping. Do light walking, hip mobility, or isometric wall sits only until knees feel fresh.';
    } else if (cautionSignals.length > 0) {
      status = 'caution';
      label = 'High Load — Monitor Knees';
      reasons.push(...cautionSignals);
      recommendation = 'You are pushing hard. Make sure your next plyo session has at least 48h rest from practice and keep session time under 45 minutes.';
    } else if (totalSessions7 === 0 || (plyoSessions7 < 2 && weeklyMinutes < profile.minWeeklyMinutes)) {
      status = 'undertraining';
      label = totalSessions7 === 0 ? 'Ready to Start Week' : 'Undertraining';
      if (totalSessions7 === 0) {
        reasons.push('No sessions logged in the last 7 days');
        recommendation = 'Kick off with Day A (40 min). Aim for 2–3 focused plyo sessions per week to spark vertical jump adaptation.';
      } else {
        reasons.push(`Only ${totalSessions7} session (${weeklyMinutes} min) logged in the last 7 days`);
        recommendation = `Aim for ${profile.minWeeklyMinutes}–${effectiveOptimalMinutesMax} min across 2–3 weekly sessions for steady vertical progress.`;
      }
    } else {
      if (basketballSessions7 > 0 && plyoSessions7 === 0) {
        reasons.push(`${basketballSessions7} basketball practice${basketballSessions7 > 1 ? 's' : ''} (${basketballMinutes7} min) logged; 0 plyo sessions`);
        recommendation = 'Basketball practice is keeping your legs active. Add 1–2 short plyo sessions on non-practice days to push vertical jump gains.';
      } else if (basketballSessions7 > 0) {
        reasons.push(`${plyoSessions7} plyo (${plyoMinutes7}m) + ${basketballSessions7} basketball (${basketballMinutes7}m) in the last 7 days`);
      } else {
        reasons.push(`${totalSessions7} sessions (${weeklyMinutes} min, ${weeklyContacts} contacts) in the last 7 days`);
      }
      if (avgSoreness7 !== null) {
        reasons.push(`Average knee/tendon soreness is low (${avgSoreness7}/10)`);
      }
    }

    const cycle = ['day-a', 'day-b', 'day-c'];
    const plyoSessions = data.sessions
      .filter(s => cycle.includes(s.workoutId))
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
    const lastPlyo = plyoSessions[0] || null;
    let nextPlyoWorkoutId = 'day-a';
    if (lastPlyo) {
      const idx = cycle.indexOf(lastPlyo.workoutId);
      nextPlyoWorkoutId = idx >= 0 ? cycle[(idx + 1) % cycle.length] : 'day-a';
    }
    const nextPlyoIdx = cycle.indexOf(nextPlyoWorkoutId);
    const completedCycleWorkoutIds = nextPlyoIdx > 0 ? cycle.slice(0, nextPlyoIdx) : [];

    const schedule = sanitizeBasketballSchedule(data.basketballSchedule);
    const isCourtDayToday = Boolean(
      schedule.enabled &&
      todayDate &&
      schedule.days.includes(todayDate.getDay()) &&
      !isBasketballDateCancelled(schedule, todayKey)
    );
    const nextWorkoutId = isCourtDayToday ? 'day-pickup' : nextPlyoWorkoutId;

    const allCompletedTimestamps = [
      ...data.sessions.map(s => new Date(s.completedAt).getTime()),
      ...bball7.map(s => new Date(s.completedAt).getTime())
    ].filter(Number.isFinite);
    const latestSessionMs = allCompletedTimestamps.length > 0 ? Math.max(...allCompletedTimestamps) : null;
    const hoursSinceLastSession = latestSessionMs !== null
      ? Math.max(0, Math.round((now - latestSessionMs) / (60 * 60 * 1000)))
      : null;

    return {
      status,
      label,
      recommendation,
      reasons,
      weeklyMinutes,
      plyoMinutes7,
      basketballMinutes7,
      weeklyContacts,
      basketballContacts7,
      totalSessions7,
      plyoSessions7,
      basketballSessions7,
      avgRpe7,
      avgSoreness7,
      maxConsecutiveDays,
      currentConsecutiveDays,
      chronicWeeklyMinutes,
      nextWorkoutId,
      nextPlyoWorkoutId,
      completedCycleWorkoutIds,
      isCourtDayToday,
      hoursSinceLastSession,
      targets: {
        minWeeklyMinutes: profile.minWeeklyMinutes,
        optimalWeeklyMinutesMax: effectiveOptimalMinutesMax,
        overtrainingWeeklyMinutes: effectiveOvertrainingMinutes,
        optimalWeeklyContactsMax: effectiveOptimalContactsMax,
        targetSessionsPerWeek: profile.targetSessionsPerWeek
      }
    };
  }

  function buildFullState(data) {
    return {
      ...data,
      phases: DEFAULT_PROGRAM.phases,
      load: computeTrainingLoad(data)
    };
  }

  function applyAddSession(data, payload) {
    const workout = data.workouts.find(w => w.id === payload.workoutId);
    const durationSeconds = Math.max(60, Math.round(Number(payload.durationSeconds) || 0));

    const exerciseLogs = Array.isArray(payload.exerciseLogs)
      ? payload.exerciseLogs.map(ex => ({
          exerciseId: String(ex.exerciseId || ''),
          name: String(ex.name || 'Exercise'),
          completedSets: Number(ex.completedSets) || 0,
          targetSets: Number(ex.targetSets) || 0,
          durationSeconds: Math.max(0, Math.round(Number(ex.durationSeconds) || 0)),
          contacts: Math.max(0, Math.round(Number(ex.contacts) || 0))
        }))
      : [];

    const totalContacts = exerciseLogs.length > 0
      ? exerciseLogs.reduce((sum, e) => sum + e.contacts, 0)
      : Math.max(0, Math.round(Number(payload.totalContacts) || 0));

    const rawRpe = Number(payload.rpe);
    const rawSoreness = Number(payload.kneeSoreness);
    const session = {
      id: generateUuid(),
      workoutId: String(payload.workoutId || 'custom'),
      workoutCode: workout ? workout.code : String(payload.workoutCode || 'Custom'),
      workoutTitle: workout ? workout.title : String(payload.workoutTitle || 'Training Session'),
      completedAt: payload.completedAt || new Date().toISOString(),
      durationSeconds,
      totalContacts,
      rpe: Math.min(10, Math.max(1, Number.isFinite(rawRpe) ? rawRpe : 7)),
      kneeSoreness: Math.min(10, Math.max(0, Number.isFinite(rawSoreness) ? rawSoreness : 2)),
      notes: String(payload.notes || '').slice(0, 500),
      exerciseLogs
    };

    data.sessions.unshift(session);
    return { data, session };
  }

  function applyUpdateSession(data, id, patch) {
    const session = data.sessions.find(s => s.id === id);
    if (!session) return null;

    if (typeof patch.workoutId === 'string' && patch.workoutId.trim()) {
      const workout = data.workouts.find(w => w.id === patch.workoutId);
      if (workout) {
        session.workoutId = workout.id;
        session.workoutCode = workout.code;
        session.workoutTitle = workout.title;
      }
    }
    if (patch.durationSeconds !== undefined) {
      const dur = Number(patch.durationSeconds);
      if (Number.isFinite(dur)) {
        session.durationSeconds = Math.max(60, Math.min(24 * 60 * 60, Math.round(dur)));
      }
    }
    if (patch.totalContacts !== undefined) {
      const contacts = Number(patch.totalContacts);
      if (Number.isFinite(contacts)) {
        session.totalContacts = Math.max(0, Math.min(2000, Math.round(contacts)));
      }
    }
    if (patch.rpe !== undefined) {
      const rpe = Number(patch.rpe);
      if (Number.isFinite(rpe)) {
        session.rpe = Math.min(10, Math.max(1, rpe));
      }
    }
    if (patch.kneeSoreness !== undefined) {
      const soreness = Number(patch.kneeSoreness);
      if (Number.isFinite(soreness)) {
        session.kneeSoreness = Math.min(10, Math.max(0, soreness));
      }
    }
    if (typeof patch.notes === 'string') {
      session.notes = patch.notes.trim().slice(0, 500);
    }
    if (typeof patch.completedAt === 'string' && patch.completedAt.trim()) {
      const dt = new Date(patch.completedAt);
      if (Number.isFinite(dt.getTime())) {
        session.completedAt = dt.toISOString();
        data.sessions.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
      }
    }
    return data;
  }

  function applyDeleteSession(data, id) {
    const before = data.sessions.length;
    data.sessions = data.sessions.filter(s => s.id !== id);
    return { data, changed: data.sessions.length !== before };
  }

  function applyUpdateExercise(data, workoutId, exerciseId, patch) {
    const workout = data.workouts.find(w => w.id === workoutId);
    if (!workout) return null;
    const exercise = workout.exercises.find(e => e.id === exerciseId);
    if (!exercise) return null;

    if (typeof patch.name === 'string' && patch.name.trim()) {
      exercise.name = patch.name.trim().slice(0, 120);
    }
    if (['soft', 'controlled', 'high', 'max'].includes(patch.effort)) {
      exercise.effort = patch.effort;
    }
    if (typeof patch.link === 'string') {
      const trimmed = patch.link.trim();
      if (!trimmed || /^https?:\/\//i.test(trimmed)) {
        exercise.link = trimmed;
      }
    }
    if (typeof patch.reps === 'string' && patch.reps.trim()) {
      exercise.reps = patch.reps.trim().slice(0, 60);
    }
    if (patch.sets !== undefined) {
      exercise.sets = Math.max(1, Math.min(12, Math.round(Number(patch.sets) || exercise.sets)));
    }
    if (patch.restSec !== undefined) {
      exercise.restSec = Math.max(0, Math.min(600, Math.round(Number(patch.restSec) || 0)));
    }
    if (typeof patch.cues === 'string') {
      exercise.cues = patch.cues.trim().slice(0, 400);
    }
    if (patch.muscles !== undefined) {
      exercise.muscles = sanitizeMuscles(patch.muscles, exercise.muscles);
    }
    if (patch.requiredEquipment !== undefined) {
      exercise.requiredEquipment = sanitizeEquipmentIdList(patch.requiredEquipment, exercise.requiredEquipment);
    }
    if (patch.optionalLoad !== undefined) {
      exercise.optionalLoad = sanitizeEquipmentIdList(patch.optionalLoad, exercise.optionalLoad);
    }
    return data;
  }

  function applyAddExercise(data, workoutId, payload) {
    const workout = data.workouts.find(w => w.id === workoutId);
    if (!workout) return null;

    const link = typeof payload.link === 'string' && /^https?:\/\//i.test(payload.link.trim())
      ? payload.link.trim()
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(String(payload.name || 'plyometrics') + ' vertical jump form')}`;

    const exercise = {
      id: `ex-${generateShortHex(8)}`,
      name: String(payload.name || 'New Exercise').trim().slice(0, 120),
      effort: ['soft', 'controlled', 'high', 'max'].includes(payload.effort) ? payload.effort : 'high',
      sets: Math.max(1, Math.min(12, Math.round(Number(payload.sets) || 3))),
      reps: String(payload.reps || '5 reps').trim().slice(0, 60),
      restSec: Math.max(0, Math.min(600, Math.round(Number(payload.restSec) || 90))),
      contacts: Math.max(0, Math.min(200, Math.round(Number(payload.contacts) || 0))),
      muscles: sanitizeMuscles(payload.muscles),
      requiredEquipment: sanitizeEquipmentIdList(payload.requiredEquipment),
      optionalLoad: sanitizeEquipmentIdList(payload.optionalLoad),
      cues: String(payload.cues || '').trim().slice(0, 400),
      link
    };

    workout.exercises.push(exercise);
    return data;
  }

  function applyAddJumpTest(data, payload) {
    const standingReachInches = Number((Number(payload.standingReachInches) || data.athleteProfile.standingReachInches || 100).toFixed(2));
    const maxTouchInches = Number(Number(payload.maxTouchInches).toFixed(2));
    if (!Number.isFinite(maxTouchInches) || maxTouchInches <= standingReachInches) {
      throw new Error('Max touch must be greater than standing reach.');
    }
    const verticalInches = Number((maxTouchInches - standingReachInches).toFixed(2));
    const test = {
      id: generateUuid(),
      date: payload.date || new Date().toISOString(),
      type: String(payload.type || 'Approach (2-foot)'),
      standingReachInches,
      maxTouchInches,
      verticalInches,
      notes: String(payload.notes || '').slice(0, 200)
    };
    data.athleteProfile.standingReachInches = standingReachInches;
    data.jumpTests.unshift(test);
    return data;
  }

  function applyDeleteJumpTest(data, id) {
    data.jumpTests = data.jumpTests.filter(t => t.id !== id);
    return data;
  }

  function applyUpdateSettings(data, patch) {
    if (typeof patch.currentPhaseId === 'string') {
      data.currentPhaseId = patch.currentPhaseId;
    }
    if (patch.unitSystem === 'metric' || patch.unitSystem === 'imperial') {
      data.athleteProfile.unitSystem = patch.unitSystem;
    }
    if (patch.standingReachInches !== undefined) {
      const val = Number(patch.standingReachInches);
      if (Number.isFinite(val) && val >= 70 && val <= 120) {
        data.athleteProfile.standingReachInches = Number(val.toFixed(2));
      }
    }
    if (patch.heightInches !== undefined) {
      const val = Number(patch.heightInches);
      if (Number.isFinite(val) && val >= 55 && val <= 90) {
        data.athleteProfile.heightInches = Number(val.toFixed(2));
      }
    }
    if (patch.rimHeightInches !== undefined) {
      const val = Number(patch.rimHeightInches);
      if (Number.isFinite(val) && val >= 96 && val <= 132) {
        data.athleteProfile.rimHeightInches = Number(val.toFixed(2));
      }
    }
    if (patch.targetSessionsPerWeek !== undefined) {
      const val = Math.round(Number(patch.targetSessionsPerWeek));
      if (Number.isFinite(val) && val >= 1 && val <= 5) {
        data.athleteProfile.targetSessionsPerWeek = val;
      }
    }
    return data;
  }

  function applyUpdateEquipment(data, equipmentId, patch) {
    const item = data.equipment.find(e => e.id === equipmentId);
    if (!item) return null;

    const def = DEFAULT_PROGRAM.equipment.find(d => d.id === equipmentId);
    if (patch.owned !== undefined) {
      item.owned = Boolean(patch.owned);
    }
    if (patch.config !== undefined) {
      item.config = sanitizeEquipmentConfig(item.configType, patch.config, def?.config);
    }
    return data;
  }

  function applyUpdateBasketballSchedule(data, patch) {
    const current = sanitizeBasketballSchedule(data.basketballSchedule);
    const next = { ...current };

    if (patch.enabled !== undefined) next.enabled = Boolean(patch.enabled);
    if (typeof patch.label === 'string' && patch.label.trim()) {
      next.label = patch.label.trim().slice(0, 80);
    }
    if (Array.isArray(patch.days)) {
      next.days = [...new Set(patch.days.map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
    }
    if (typeof patch.startTime === 'string' && TIME_STR_RE.test(patch.startTime.trim())) {
      next.startTime = patch.startTime.trim();
    }
    if (typeof patch.endTime === 'string' && TIME_STR_RE.test(patch.endTime.trim())) {
      next.endTime = patch.endTime.trim();
    }
    if (parseTimeMinutes(next.endTime) <= parseTimeMinutes(next.startTime)) {
      throw new Error('End time must be after start time.');
    }
    if (patch.estimatedContacts !== undefined) {
      const val = Number(patch.estimatedContacts);
      if (Number.isFinite(val) && val >= 0 && val <= 300) {
        next.estimatedContacts = Math.round(val);
      }
    }

    data.basketballSchedule = sanitizeBasketballSchedule(next);
    return data;
  }

  function applySetBasketballDateCancelled(data, dateKey, cancelled) {
    const dt = parseDateKey(dateKey);
    if (!dt) throw new Error('Valid date (YYYY-MM-DD) is required.');
    const normalizedDate = toLocalDateKey(dt);
    const schedule = sanitizeBasketballSchedule(data.basketballSchedule);
    const weekStart = getWeekStartKey(normalizedDate);

    if (cancelled) {
      if (!schedule.cancelledWeeks.includes(weekStart) && !schedule.cancelledDates.includes(normalizedDate)) {
        schedule.cancelledDates = [...schedule.cancelledDates, normalizedDate].sort();
      }
    } else {
      schedule.cancelledDates = schedule.cancelledDates.filter(d => d !== normalizedDate);
      if (schedule.cancelledWeeks.includes(weekStart)) {
        schedule.cancelledWeeks = schedule.cancelledWeeks.filter(w => w !== weekStart);
        const otherPracticeDates = getWeekDateKeys(weekStart).filter(k => {
          if (k === normalizedDate) return false;
          const d = parseDateKey(k);
          return d && schedule.days.includes(d.getDay());
        });
        schedule.cancelledDates = [...new Set([...schedule.cancelledDates, ...otherPracticeDates])].sort();
      }
    }

    data.basketballSchedule = schedule;
    return data;
  }

  function applySetBasketballWeekCancelled(data, dateOrWeekStart, cancelled) {
    const weekStart = getWeekStartKey(dateOrWeekStart);
    if (!weekStart) throw new Error('Valid date or week start (YYYY-MM-DD) is required.');
    const schedule = sanitizeBasketballSchedule(data.basketballSchedule);
    const weekDates = new Set(getWeekDateKeys(weekStart));

    schedule.cancelledDates = schedule.cancelledDates.filter(d => !weekDates.has(d));
    if (cancelled) {
      if (!schedule.cancelledWeeks.includes(weekStart)) {
        schedule.cancelledWeeks = [...schedule.cancelledWeeks, weekStart].sort();
      }
    } else {
      schedule.cancelledWeeks = schedule.cancelledWeeks.filter(w => w !== weekStart);
    }

    data.basketballSchedule = schedule;
    return data;
  }

  function applySetCourtWarmup(data, dateKey, done) {
    const normalizedInput = dateKey ? String(dateKey) : toLocalDateKey(Date.now());
    const dt = parseDateKey(normalizedInput);
    if (!dt) throw new Error('Valid date (YYYY-MM-DD) is required.');
    const normalizedDate = toLocalDateKey(dt);
    const current = Array.isArray(data.courtWarmupDates) ? data.courtWarmupDates : [];

    if (done) {
      if (!current.includes(normalizedDate)) {
        data.courtWarmupDates = [...current, normalizedDate].sort();
      }
    } else {
      data.courtWarmupDates = current.filter(d => d !== normalizedDate);
    }
    return data;
  }

  function mergeUserStates(baseRaw, incomingRaw, mode = 'merge') {
    const incoming = normalizeData(incomingRaw);
    if (mode === 'replace') {
      return incoming;
    }
    const base = normalizeData(baseRaw);

    const sessionMap = new Map();
    for (const s of base.sessions) sessionMap.set(s.id, s);
    for (const s of incoming.sessions) {
      if (s && s.id && !sessionMap.has(s.id)) sessionMap.set(s.id, s);
    }
    const sessions = [...sessionMap.values()].sort(
      (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
    );

    const jumpMap = new Map();
    for (const t of base.jumpTests) jumpMap.set(t.id, t);
    for (const t of incoming.jumpTests) {
      if (t && t.id && !jumpMap.has(t.id)) jumpMap.set(t.id, t);
    }
    const jumpTests = [...jumpMap.values()].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    const courtWarmupDates = [...new Set([...base.courtWarmupDates, ...incoming.courtWarmupDates])].sort();

    return normalizeData({
      currentPhaseId: incoming.currentPhaseId || base.currentPhaseId,
      athleteProfile: { ...base.athleteProfile, ...incoming.athleteProfile },
      basketballSchedule: incoming.basketballSchedule || base.basketballSchedule,
      courtWarmupDates,
      equipment: incoming.equipment || base.equipment,
      workouts: incoming.workouts || base.workouts,
      sessions,
      jumpTests
    });
  }

  return {
    createInitialData,
    normalizeData,
    computeTrainingLoad,
    buildFullState,
    applyAddSession,
    applyUpdateSession,
    applyDeleteSession,
    applyUpdateExercise,
    applyAddExercise,
    applyAddJumpTest,
    applyDeleteJumpTest,
    applyUpdateSettings,
    applyUpdateEquipment,
    applyUpdateBasketballSchedule,
    applySetBasketballDateCancelled,
    applySetBasketballWeekCancelled,
    applySetCourtWarmup,
    mergeUserStates
  };
});
