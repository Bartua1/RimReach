const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DEFAULT_PROGRAM } = require('./program');

const DATA_DIR = path.join(__dirname, '..', 'data');
const LEGACY_DATA_FILE = path.join(DATA_DIR, 'training-data.json');
const USERS_DIR = path.join(DATA_DIR, 'users');
const LEGACY_OWNER_EMAIL = (process.env.LEGACY_OWNER_EMAIL || 'gonzalo.bartual.fernandez2@gmail.com').trim().toLowerCase();

function getUserDataFile(user) {
  const rawId = typeof user === 'string' ? user : user?.userId;
  const safeId = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!safeId) {
    throw new Error('Authenticated userId is required');
  }
  return path.join(USERS_DIR, `${safeId}.json`);
}

function isLegacyOwner(user) {
  if (!user || typeof user === 'string') return false;
  const emails = [];
  if (typeof user.email === 'string') emails.push(user.email);
  if (Array.isArray(user.emails)) emails.push(...user.emails);
  return emails.some(e => typeof e === 'string' && e.trim().toLowerCase() === LEGACY_OWNER_EMAIL);
}

function createInitialData() {
  return {
    currentPhaseId: 'phase-1',
    athleteProfile: { ...DEFAULT_PROGRAM.athleteProfile },
    equipment: structuredClone(DEFAULT_PROGRAM.equipment),
    workouts: structuredClone(DEFAULT_PROGRAM.workouts),
    sessions: [],
    jumpTests: []
  };
}

function ensureDataFile(user) {
  if (!fs.existsSync(USERS_DIR)) {
    fs.mkdirSync(USERS_DIR, { recursive: true });
  }
  const userFile = getUserDataFile(user);
  if (!fs.existsSync(userFile)) {
    if (isLegacyOwner(user) && fs.existsSync(LEGACY_DATA_FILE)) {
      fs.copyFileSync(LEGACY_DATA_FILE, userFile);
      return readData(user);
    }
    const initial = createInitialData();
    writeDataAtomic(user, initial);
    return initial;
  }
  return readData(user);
}

function backfillEfforts(workouts) {
  const defaultMap = new Map();
  for (const w of DEFAULT_PROGRAM.workouts) {
    for (const ex of w.exercises) {
      defaultMap.set(ex.id, ex.effort || 'controlled');
    }
  }
  for (const w of workouts) {
    for (const ex of w.exercises || []) {
      if (!ex.effort) {
        ex.effort = defaultMap.get(ex.id) || 'controlled';
      }
    }
  }
  return workouts;
}

const VALID_EQUIPMENT_CATEGORIES = ['load', 'band', 'surface', 'court', 'other'];

function sanitizeEquipmentConfig(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const baseKg = Number(raw.baseKg);
  const plateKg = Number(raw.plateKg);
  const plateCount = Number(raw.plateCount);
  if (!Number.isFinite(baseKg) || baseKg < 0) return null;
  return {
    label: typeof raw.label === 'string' ? raw.label.trim().slice(0, 80) : '',
    baseKg: Math.min(100, Math.max(0, Number(baseKg.toFixed(2)))),
    plateKg: Number.isFinite(plateKg) ? Math.min(50, Math.max(0, Number(plateKg.toFixed(2)))) : 0,
    plateCount: Number.isFinite(plateCount) ? Math.min(30, Math.max(0, Math.round(plateCount))) : 0
  };
}

function backfillEquipment(savedEquipment) {
  if (!Array.isArray(savedEquipment) || savedEquipment.length === 0) {
    return structuredClone(DEFAULT_PROGRAM.equipment);
  }
  const byId = new Map();
  for (const item of savedEquipment) {
    if (item && typeof item.id === 'string') {
      byId.set(item.id, item);
    }
  }
  const merged = [];
  for (const def of DEFAULT_PROGRAM.equipment) {
    const existing = byId.get(def.id);
    if (existing) {
      merged.push({
        ...structuredClone(def),
        ...existing,
        id: def.id,
        custom: false,
        owned: Boolean(existing.owned),
        config: existing.config !== undefined ? sanitizeEquipmentConfig(existing.config) : structuredClone(def.config)
      });
      byId.delete(def.id);
    } else {
      merged.push(structuredClone(def));
    }
  }
  for (const extra of byId.values()) {
    merged.push({
      id: String(extra.id),
      name: String(extra.name || 'Equipment').trim().slice(0, 80),
      category: VALID_EQUIPMENT_CATEGORIES.includes(extra.category) ? extra.category : 'other',
      owned: Boolean(extra.owned),
      custom: true,
      config: sanitizeEquipmentConfig(extra.config),
      notes: String(extra.notes || '').trim().slice(0, 200)
    });
  }
  return merged;
}

function readData(user) {
  const userFile = getUserDataFile(user);
  try {
    const raw = fs.readFileSync(userFile, 'utf8');
    const parsed = JSON.parse(raw);
    const workouts = Array.isArray(parsed.workouts) && parsed.workouts.length > 0
      ? backfillEfforts(parsed.workouts)
      : structuredClone(DEFAULT_PROGRAM.workouts);
    const equipment = backfillEquipment(parsed.equipment);
    return {
      currentPhaseId: parsed.currentPhaseId || 'phase-1',
      athleteProfile: { ...DEFAULT_PROGRAM.athleteProfile, ...(parsed.athleteProfile || {}) },
      equipment,
      workouts,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      jumpTests: Array.isArray(parsed.jumpTests) ? parsed.jumpTests : []
    };
  } catch {
    const initial = createInitialData();
    writeDataAtomic(user, initial);
    return initial;
  }
}

function writeDataAtomic(user, data) {
  if (!fs.existsSync(USERS_DIR)) {
    fs.mkdirSync(USERS_DIR, { recursive: true });
  }
  const userFile = getUserDataFile(user);
  const tmpFile = `${userFile}.${process.pid}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, userFile);
}

function computeTrainingLoad(data) {
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const twentyEightDaysMs = 28 * 24 * 60 * 60 * 1000;

  const recent7 = data.sessions.filter(s => (now - new Date(s.completedAt).getTime()) <= sevenDaysMs);
  const recent28 = data.sessions.filter(s => (now - new Date(s.completedAt).getTime()) <= twentyEightDaysMs);

  const weeklyMinutes = Math.round(recent7.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60);
  const weeklyContacts = recent7.reduce((sum, s) => sum + (s.totalContacts || 0), 0);
  const plyoSessions7 = recent7.filter(s => s.workoutId !== 'day-pickup').length;
  const totalSessions7 = recent7.length;

  const avgRpe7 = recent7.length > 0
    ? Number((recent7.reduce((sum, s) => sum + (s.rpe || 6), 0) / recent7.length).toFixed(1))
    : null;
  const avgSoreness7 = recent7.length > 0
    ? Number((recent7.reduce((sum, s) => sum + (s.kneeSoreness || 2), 0) / recent7.length).toFixed(1))
    : null;

  // Check consecutive days with plyo/jumping in the last 7 days
  const uniqueDayKeys = [...new Set(
    recent7.map(s => new Date(s.completedAt).toISOString().slice(0, 10))
  )].sort();

  let maxConsecutiveDays = 0;
  let streak = 0;
  for (let i = 0; i < uniqueDayKeys.length; i++) {
    if (i === 0) {
      streak = 1;
    } else {
      const prev = new Date(uniqueDayKeys[i - 1]).getTime();
      const curr = new Date(uniqueDayKeys[i]).getTime();
      const diffDays = Math.round((curr - prev) / (24 * 60 * 60 * 1000));
      streak = diffDays === 1 ? streak + 1 : 1;
    }
    if (streak > maxConsecutiveDays) maxConsecutiveDays = streak;
  }

  // Acute:Chronic workload ratio (7-day minutes vs 28-day weekly average)
  const chronicWeeklyMinutes = recent28.length > 0
    ? Math.round((recent28.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60) / 4)
    : 0;

  const profile = data.athleteProfile || DEFAULT_PROGRAM.athleteProfile;
  const reasons = [];
  let status = 'optimal';
  let label = 'Optimal Training Zone';
  let recommendation = 'Great balance of explosive stimulus and tendon recovery. Keep resting 48 hours between plyo days.';

  const overtrainingSignals = [];
  if (weeklyMinutes > profile.overtrainingWeeklyMinutes) {
    overtrainingSignals.push(`Weekly time (${weeklyMinutes} min) exceeds ${profile.overtrainingWeeklyMinutes} min ceiling`);
  }
  if (weeklyContacts > profile.overtrainingWeeklyContacts) {
    overtrainingSignals.push(`High jump volume (${weeklyContacts} contacts this week)`);
  }
  if (plyoSessions7 >= 5) {
    overtrainingSignals.push(`${plyoSessions7} plyo sessions in 7 days leaves no tendon recovery window`);
  }
  if (avgSoreness7 !== null && avgSoreness7 >= 7) {
    overtrainingSignals.push(`Elevated knee/Achilles soreness (${avgSoreness7}/10)`);
  }
  if (maxConsecutiveDays >= 3) {
    overtrainingSignals.push(`${maxConsecutiveDays} consecutive jumping days logged`);
  }

  const cautionSignals = [];
  if (weeklyMinutes > profile.optimalWeeklyMinutesMax && weeklyMinutes <= profile.overtrainingWeeklyMinutes) {
    cautionSignals.push(`Weekly duration (${weeklyMinutes} min) is above the sweet spot (${profile.optimalWeeklyMinutesMax} min)`);
  }
  if (weeklyContacts > profile.optimalWeeklyContactsMax && weeklyContacts <= profile.overtrainingWeeklyContacts) {
    cautionSignals.push(`Ground contacts (${weeklyContacts}) are approaching the upper limit`);
  }
  if (plyoSessions7 === 4) {
    cautionSignals.push('4 plyo sessions in 7 days — watch for CNS fatigue');
  }
  if (avgSoreness7 !== null && avgSoreness7 >= 5 && avgSoreness7 < 7) {
    cautionSignals.push(`Moderate tendon soreness (${avgSoreness7}/10)`);
  }
  if (maxConsecutiveDays === 2) {
    cautionSignals.push('Back-to-back jumping days detected');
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
    recommendation = 'You are pushing hard. Make sure your next session has at least 48h rest beforehand and keep session time under 45 minutes.';
  } else if (totalSessions7 === 0 || (plyoSessions7 < 2 && weeklyMinutes < profile.minWeeklyMinutes)) {
    status = 'undertraining';
    label = totalSessions7 === 0 ? 'Ready to Start Week' : 'Undertraining';
    if (totalSessions7 === 0) {
      reasons.push('No sessions logged in the last 7 days');
      recommendation = 'Kick off with Day A (40 min). Aim for 2–3 focused plyo sessions per week to spark vertical jump adaptation.';
    } else {
      reasons.push(`Only ${totalSessions7} session (${weeklyMinutes} min) logged in the last 7 days`);
      recommendation = `Aim for ${profile.minWeeklyMinutes}–${profile.optimalWeeklyMinutesMax} min across 2–3 weekly sessions for steady vertical progress.`;
    }
  } else {
    reasons.push(`${totalSessions7} sessions (${weeklyMinutes} min, ${weeklyContacts} contacts) in the last 7 days`);
    if (avgSoreness7 !== null) {
      reasons.push(`Average knee/tendon soreness is low (${avgSoreness7}/10)`);
    }
  }

  // Suggest next workout based on most recent plyo session
  const lastPlyo = data.sessions.find(s => s.workoutId !== 'day-pickup');
  const cycle = ['day-a', 'day-b', 'day-c'];
  let nextWorkoutId = 'day-a';
  if (lastPlyo) {
    const idx = cycle.indexOf(lastPlyo.workoutId);
    nextWorkoutId = idx >= 0 ? cycle[(idx + 1) % cycle.length] : 'day-a';
  }

  const hoursSinceLastSession = data.sessions.length > 0
    ? Math.round((now - new Date(data.sessions[0].completedAt).getTime()) / (60 * 60 * 1000))
    : null;

  return {
    status,
    label,
    recommendation,
    reasons,
    weeklyMinutes,
    weeklyContacts,
    totalSessions7,
    plyoSessions7,
    avgRpe7,
    avgSoreness7,
    maxConsecutiveDays,
    chronicWeeklyMinutes,
    nextWorkoutId,
    hoursSinceLastSession,
    targets: {
      minWeeklyMinutes: profile.minWeeklyMinutes,
      optimalWeeklyMinutesMax: profile.optimalWeeklyMinutesMax,
      overtrainingWeeklyMinutes: profile.overtrainingWeeklyMinutes,
      optimalWeeklyContactsMax: profile.optimalWeeklyContactsMax,
      targetSessionsPerWeek: profile.targetSessionsPerWeek
    }
  };
}

function getFullState(user) {
  const data = ensureDataFile(user);
  return {
    ...data,
    phases: DEFAULT_PROGRAM.phases,
    load: computeTrainingLoad(data)
  };
}

function addSession(user, payload) {
  const data = ensureDataFile(user);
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

  const session = {
    id: crypto.randomUUID(),
    workoutId: String(payload.workoutId || 'custom'),
    workoutCode: workout ? workout.code : String(payload.workoutCode || 'Custom'),
    workoutTitle: workout ? workout.title : String(payload.workoutTitle || 'Training Session'),
    completedAt: payload.completedAt || new Date().toISOString(),
    durationSeconds,
    totalContacts,
    rpe: Math.min(10, Math.max(1, Number(payload.rpe) || 7)),
    kneeSoreness: Math.min(10, Math.max(0, Number(payload.kneeSoreness) || 2)),
    notes: String(payload.notes || '').slice(0, 500),
    exerciseLogs
  };

  data.sessions.unshift(session);
  writeDataAtomic(user, data);
  return { session, state: getFullState(user) };
}

function deleteSession(user, id) {
  const data = ensureDataFile(user);
  const before = data.sessions.length;
  data.sessions = data.sessions.filter(s => s.id !== id);
  if (data.sessions.length !== before) {
    writeDataAtomic(user, data);
  }
  return getFullState(user);
}

function updateExercise(user, workoutId, exerciseId, patch) {
  const data = ensureDataFile(user);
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

  writeDataAtomic(user, data);
  return getFullState(user);
}

function addExercise(user, workoutId, payload) {
  const data = ensureDataFile(user);
  const workout = data.workouts.find(w => w.id === workoutId);
  if (!workout) return null;

  const link = typeof payload.link === 'string' && /^https?:\/\//i.test(payload.link.trim())
    ? payload.link.trim()
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(String(payload.name || 'plyometrics') + ' vertical jump form')}`;

  const exercise = {
    id: `ex-${crypto.randomBytes(4).toString('hex')}`,
    name: String(payload.name || 'New Exercise').trim().slice(0, 120),
    effort: ['soft', 'controlled', 'high', 'max'].includes(payload.effort) ? payload.effort : 'high',
    sets: Math.max(1, Math.min(12, Math.round(Number(payload.sets) || 3))),
    reps: String(payload.reps || '5 reps').trim().slice(0, 60),
    restSec: Math.max(0, Math.min(600, Math.round(Number(payload.restSec) || 90))),
    contacts: Math.max(0, Math.min(200, Math.round(Number(payload.contacts) || 0))),
    cues: String(payload.cues || '').trim().slice(0, 400),
    link
  };

  workout.exercises.push(exercise);
  writeDataAtomic(user, data);
  return getFullState(user);
}

function addJumpTest(user, payload) {
  const data = ensureDataFile(user);
  const standingReachInches = Number(payload.standingReachInches) || data.athleteProfile.standingReachInches || 100;
  const maxTouchInches = Number(payload.maxTouchInches);
  if (!Number.isFinite(maxTouchInches) || maxTouchInches <= standingReachInches) {
    throw new Error('Max touch must be greater than standing reach.');
  }
  const verticalInches = Number((maxTouchInches - standingReachInches).toFixed(1));
  const test = {
    id: crypto.randomUUID(),
    date: payload.date || new Date().toISOString(),
    type: String(payload.type || 'Approach (2-foot)'),
    standingReachInches,
    maxTouchInches,
    verticalInches,
    notes: String(payload.notes || '').slice(0, 200)
  };
  data.athleteProfile.standingReachInches = standingReachInches;
  data.jumpTests.unshift(test);
  writeDataAtomic(user, data);
  return getFullState(user);
}

function deleteJumpTest(user, id) {
  const data = ensureDataFile(user);
  data.jumpTests = data.jumpTests.filter(t => t.id !== id);
  writeDataAtomic(user, data);
  return getFullState(user);
}

function updateSettings(user, patch) {
  const data = ensureDataFile(user);
  if (typeof patch.currentPhaseId === 'string') {
    data.currentPhaseId = patch.currentPhaseId;
  }
  if (patch.standingReachInches !== undefined) {
    const val = Number(patch.standingReachInches);
    if (Number.isFinite(val) && val >= 70 && val <= 120) {
      data.athleteProfile.standingReachInches = val;
    }
  }
  if (patch.heightInches !== undefined) {
    const val = Number(patch.heightInches);
    if (Number.isFinite(val) && val >= 55 && val <= 90) {
      data.athleteProfile.heightInches = val;
    }
  }
  if (patch.rimHeightInches !== undefined) {
    const val = Number(patch.rimHeightInches);
    if (Number.isFinite(val) && val >= 96 && val <= 132) {
      data.athleteProfile.rimHeightInches = val;
    }
  }
  if (patch.targetSessionsPerWeek !== undefined) {
    const val = Math.round(Number(patch.targetSessionsPerWeek));
    if (Number.isFinite(val) && val >= 1 && val <= 5) {
      data.athleteProfile.targetSessionsPerWeek = val;
    }
  }
  writeDataAtomic(user, data);
  return getFullState(user);
}

function addEquipment(user, payload) {
  const data = ensureDataFile(user);
  const name = String(payload.name || '').trim().slice(0, 80);
  if (!name) {
    throw new Error('Equipment name is required');
  }
  const item = {
    id: `eq-${crypto.randomBytes(4).toString('hex')}`,
    name,
    category: VALID_EQUIPMENT_CATEGORIES.includes(payload.category) ? payload.category : 'other',
    owned: payload.owned !== undefined ? Boolean(payload.owned) : true,
    custom: true,
    config: sanitizeEquipmentConfig(payload.config),
    notes: String(payload.notes || '').trim().slice(0, 200)
  };
  data.equipment.push(item);
  writeDataAtomic(user, data);
  return getFullState(user);
}

function updateEquipment(user, equipmentId, patch) {
  const data = ensureDataFile(user);
  const item = data.equipment.find(e => e.id === equipmentId);
  if (!item) return null;

  if (patch.owned !== undefined) {
    item.owned = Boolean(patch.owned);
  }
  if (typeof patch.name === 'string' && patch.name.trim()) {
    item.name = patch.name.trim().slice(0, 80);
  }
  if (VALID_EQUIPMENT_CATEGORIES.includes(patch.category)) {
    item.category = patch.category;
  }
  if (typeof patch.notes === 'string') {
    item.notes = patch.notes.trim().slice(0, 200);
  }
  if (patch.config !== undefined) {
    item.config = patch.config === null ? null : sanitizeEquipmentConfig(patch.config);
  }

  writeDataAtomic(user, data);
  return getFullState(user);
}

function deleteEquipment(user, equipmentId) {
  const data = ensureDataFile(user);
  const target = data.equipment.find(e => e.id === equipmentId);
  if (!target) return null;
  if (!target.custom) {
    throw new Error('Built-in equipment cannot be deleted; toggle it off instead.');
  }
  data.equipment = data.equipment.filter(e => e.id !== equipmentId);
  writeDataAtomic(user, data);
  return getFullState(user);
}

module.exports = {
  getFullState,
  addSession,
  deleteSession,
  updateExercise,
  addExercise,
  addJumpTest,
  deleteJumpTest,
  updateSettings,
  addEquipment,
  updateEquipment,
  deleteEquipment
};
