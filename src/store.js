const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DEFAULT_PROGRAM } = require('./program');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'training-data.json');

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const initial = {
      currentPhaseId: 'phase-1',
      athleteProfile: { ...DEFAULT_PROGRAM.athleteProfile },
      workouts: structuredClone(DEFAULT_PROGRAM.workouts),
      sessions: [],
      jumpTests: []
    };
    writeDataAtomic(initial);
    return initial;
  }
  return readData();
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

function readData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const workouts = Array.isArray(parsed.workouts) && parsed.workouts.length > 0
      ? backfillEfforts(parsed.workouts)
      : structuredClone(DEFAULT_PROGRAM.workouts);
    return {
      currentPhaseId: parsed.currentPhaseId || 'phase-1',
      athleteProfile: { ...DEFAULT_PROGRAM.athleteProfile, ...(parsed.athleteProfile || {}) },
      workouts,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      jumpTests: Array.isArray(parsed.jumpTests) ? parsed.jumpTests : []
    };
  } catch {
    return ensureDataFile();
  }
}

function writeDataAtomic(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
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

function getFullState() {
  const data = ensureDataFile();
  return {
    ...data,
    phases: DEFAULT_PROGRAM.phases,
    load: computeTrainingLoad(data)
  };
}

function addSession(payload) {
  const data = ensureDataFile();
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
  writeDataAtomic(data);
  return { session, state: getFullState() };
}

function deleteSession(id) {
  const data = ensureDataFile();
  const before = data.sessions.length;
  data.sessions = data.sessions.filter(s => s.id !== id);
  if (data.sessions.length !== before) {
    writeDataAtomic(data);
  }
  return getFullState();
}

function updateExercise(workoutId, exerciseId, patch) {
  const data = ensureDataFile();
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

  writeDataAtomic(data);
  return getFullState();
}

function addExercise(workoutId, payload) {
  const data = ensureDataFile();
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
  writeDataAtomic(data);
  return getFullState();
}

function addJumpTest(payload) {
  const data = ensureDataFile();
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
  writeDataAtomic(data);
  return getFullState();
}

function deleteJumpTest(id) {
  const data = ensureDataFile();
  data.jumpTests = data.jumpTests.filter(t => t.id !== id);
  writeDataAtomic(data);
  return getFullState();
}

function updateSettings(patch) {
  const data = ensureDataFile();
  if (typeof patch.currentPhaseId === 'string') {
    data.currentPhaseId = patch.currentPhaseId;
  }
  if (patch.standingReachInches !== undefined) {
    const val = Number(patch.standingReachInches);
    if (Number.isFinite(val) && val >= 70 && val <= 120) {
      data.athleteProfile.standingReachInches = val;
    }
  }
  writeDataAtomic(data);
  return getFullState();
}

module.exports = {
  getFullState,
  addSession,
  deleteSession,
  updateExercise,
  addExercise,
  addJumpTest,
  deleteJumpTest,
  updateSettings
};
