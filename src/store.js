const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Pool } = require('pg');
const engine = require('../public/engine');

const DATA_DIR = path.join(__dirname, '..', 'data');
const LEGACY_DATA_FILE = path.join(DATA_DIR, 'training-data.json');
const USERS_DIR = path.join(DATA_DIR, 'users');
const LEGACY_OWNER_EMAIL = (process.env.LEGACY_OWNER_EMAIL || 'gonzalo.bartual.fernandez2@gmail.com').trim().toLowerCase();

const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
let pool = null;
let schemaReadyPromise = null;

if (DATABASE_URL) {
  pool = new Pool({
    connectionString: DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000
  });
}

function getStorageBackend() {
  return pool ? 'postgres' : 'file';
}

async function ensurePostgresSchema() {
  if (!pool) return;
  if (!schemaReadyPromise) {
    schemaReadyPromise = pool.query(`
      CREATE TABLE IF NOT EXISTS user_states (
        user_id TEXT PRIMARY KEY,
        state JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `).catch(err => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
}

function getSafeUserId(user) {
  const rawId = typeof user === 'string' ? user : user?.userId;
  const safeId = String(rawId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!safeId) {
    throw new Error('Authenticated userId is required');
  }
  return safeId;
}

function getUserDataFile(user) {
  return path.join(USERS_DIR, `${getSafeUserId(user)}.json`);
}

function isLegacyOwner(user) {
  if (!user || typeof user === 'string') return false;
  const emails = [];
  if (typeof user.email === 'string') emails.push(user.email);
  if (Array.isArray(user.emails)) emails.push(...user.emails);
  return emails.some(e => typeof e === 'string' && e.trim().toLowerCase() === LEGACY_OWNER_EMAIL);
}

function readLegacyFileIfExists(user) {
  const userFile = getUserDataFile(user);
  if (fs.existsSync(userFile)) {
    try {
      return engine.normalizeData(JSON.parse(fs.readFileSync(userFile, 'utf8')));
    } catch {}
  }
  if (isLegacyOwner(user) && fs.existsSync(LEGACY_DATA_FILE)) {
    try {
      return engine.normalizeData(JSON.parse(fs.readFileSync(LEGACY_DATA_FILE, 'utf8')));
    } catch {}
  }
  return null;
}

function writeDataFileAtomic(user, data) {
  if (!fs.existsSync(USERS_DIR)) {
    fs.mkdirSync(USERS_DIR, { recursive: true });
  }
  const userFile = getUserDataFile(user);
  const tmpFile = `${userFile}.${process.pid}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, userFile);
}

async function loadUserData(user) {
  const userId = getSafeUserId(user);

  if (pool) {
    await ensurePostgresSchema();
    const res = await pool.query('SELECT state FROM user_states WHERE user_id = $1', [userId]);
    if (res.rows.length > 0) {
      return engine.normalizeData(res.rows[0].state);
    }
    // Auto-migrate existing JSON file into PostgreSQL if present
    const seeded = readLegacyFileIfExists(user) || engine.createInitialData();
    await saveUserData(user, seeded);
    return seeded;
  }

  const existing = readLegacyFileIfExists(user);
  if (existing) {
    return existing;
  }
  const initial = engine.createInitialData();
  writeDataFileAtomic(user, initial);
  return initial;
}

async function saveUserData(user, data) {
  const userId = getSafeUserId(user);
  if (pool) {
    await ensurePostgresSchema();
    await pool.query(
      `INSERT INTO user_states (user_id, state, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (user_id)
       DO UPDATE SET state = EXCLUDED.state, updated_at = NOW()`,
      [userId, JSON.stringify(data)]
    );
    return;
  }
  writeDataFileAtomic(user, data);
}

async function getFullState(user) {
  const data = await loadUserData(user);
  return engine.buildFullState(data);
}

async function importState(user, incomingState, mode = 'merge') {
  const existing = await loadUserData(user);
  const merged = engine.mergeUserStates(existing, incomingState, mode === 'replace' ? 'replace' : 'merge');
  await saveUserData(user, merged);
  return engine.buildFullState(merged);
}

async function addSession(user, payload) {
  const data = await loadUserData(user);
  const { session } = engine.applyAddSession(data, payload);
  await saveUserData(user, data);
  return { session, state: engine.buildFullState(data) };
}

async function updateSession(user, id, patch) {
  const data = await loadUserData(user);
  const updated = engine.applyUpdateSession(data, id, patch);
  if (!updated) return null;
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function deleteSession(user, id) {
  const data = await loadUserData(user);
  const { changed } = engine.applyDeleteSession(data, id);
  if (changed) {
    await saveUserData(user, data);
  }
  return engine.buildFullState(data);
}

async function updateExercise(user, workoutId, exerciseId, patch) {
  const data = await loadUserData(user);
  const updated = engine.applyUpdateExercise(data, workoutId, exerciseId, patch);
  if (!updated) return null;
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function addExercise(user, workoutId, payload) {
  const data = await loadUserData(user);
  const updated = engine.applyAddExercise(data, workoutId, payload);
  if (!updated) return null;
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function addJumpTest(user, payload) {
  const data = await loadUserData(user);
  engine.applyAddJumpTest(data, payload);
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function deleteJumpTest(user, id) {
  const data = await loadUserData(user);
  engine.applyDeleteJumpTest(data, id);
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function updateSettings(user, patch) {
  const data = await loadUserData(user);
  engine.applyUpdateSettings(data, patch);
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function updateEquipment(user, equipmentId, patch) {
  const data = await loadUserData(user);
  const updated = engine.applyUpdateEquipment(data, equipmentId, patch);
  if (!updated) return null;
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function updateBasketballSchedule(user, patch) {
  const data = await loadUserData(user);
  engine.applyUpdateBasketballSchedule(data, patch);
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function setBasketballDateCancelled(user, dateKey, cancelled) {
  const data = await loadUserData(user);
  engine.applySetBasketballDateCancelled(data, dateKey, cancelled);
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function setBasketballWeekCancelled(user, dateOrWeekStart, cancelled) {
  const data = await loadUserData(user);
  engine.applySetBasketballWeekCancelled(data, dateOrWeekStart, cancelled);
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function setCourtWarmup(user, dateKey, done) {
  const data = await loadUserData(user);
  engine.applySetCourtWarmup(data, dateKey, done);
  await saveUserData(user, data);
  return engine.buildFullState(data);
}

async function checkDatabaseHealth() {
  if (!pool) return { backend: 'file', ok: true };
  await ensurePostgresSchema();
  await pool.query('SELECT 1');
  return { backend: 'postgres', ok: true };
}

module.exports = {
  getStorageBackend,
  checkDatabaseHealth,
  getFullState,
  importState,
  addSession,
  updateSession,
  deleteSession,
  updateExercise,
  addExercise,
  addJumpTest,
  deleteJumpTest,
  updateSettings,
  updateEquipment,
  updateBasketballSchedule,
  setBasketballDateCancelled,
  setBasketballWeekCancelled,
  setCourtWarmup
};
