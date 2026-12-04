(() => {
  'use strict';

  const REST_NOTIFICATION_ID = 7001;
  const BACKUP_FILE = 'rimreach-training-data.json';

  function getCapacitor() {
    return typeof window !== 'undefined' ? window.Capacitor || null : null;
  }

  function isNative() {
    const cap = getCapacitor();
    return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  }

  function getPlugin(name) {
    const cap = getCapacitor();
    return cap && cap.Plugins ? cap.Plugins[name] || null : null;
  }

  let notifPermissionRequested = false;

  async function ensureNotificationPermission() {
    const LocalNotifications = getPlugin('LocalNotifications');
    if (!LocalNotifications) return false;
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status && status.display === 'granted') return true;
      if (notifPermissionRequested) return false;
      notifPermissionRequested = true;
      const req = await LocalNotifications.requestPermissions();
      return Boolean(req && req.display === 'granted');
    } catch {
      return false;
    }
  }

  async function scheduleRestNotification(restEndAtMs, subtitle) {
    if (!isNative()) return;
    const LocalNotifications = getPlugin('LocalNotifications');
    if (!LocalNotifications) return;

    const granted = await ensureNotificationPermission();
    if (!granted) return;

    const fireAt = new Date(restEndAtMs);
    if (fireAt.getTime() <= Date.now() + 500) return;

    try {
      await LocalNotifications.cancel({ notifications: [{ id: REST_NOTIFICATION_ID }] });
      await LocalNotifications.schedule({
        notifications: [
          {
            id: REST_NOTIFICATION_ID,
            title: 'Rest Complete — GO!',
            body: subtitle || 'Time for your next set.',
            schedule: { at: fireAt, allowWhileIdle: true },
            sound: 'default',
            extra: { type: 'rest-complete' }
          }
        ]
      });
    } catch {}
  }

  async function cancelRestNotification() {
    if (!isNative()) return;
    const LocalNotifications = getPlugin('LocalNotifications');
    if (!LocalNotifications) return;
    try {
      await LocalNotifications.cancel({ notifications: [{ id: REST_NOTIFICATION_ID }] });
    } catch {}
  }

  async function triggerHaptic(kind = 'light') {
    if (!isNative()) return;
    const Haptics = getPlugin('Haptics');
    if (!Haptics) return;
    try {
      if (kind === 'success') {
        await Haptics.notification({ type: 'SUCCESS' });
      } else if (kind === 'warning') {
        await Haptics.notification({ type: 'WARNING' });
      } else if (kind === 'medium') {
        await Haptics.impact({ style: 'MEDIUM' });
      } else {
        await Haptics.impact({ style: 'LIGHT' });
      }
    } catch {}
  }

  let liveActivityActive = false;

  async function syncLiveActivity(payload) {
    if (!isNative()) return;
    const LiveActivity = getPlugin('RimReachLiveActivity');
    if (!LiveActivity) return;

    const isRunning = Boolean(payload?.isRunning);
    const hasRest = Boolean(payload?.restEndAtMs && payload.restEndAtMs > Date.now());

    if (!isRunning && !hasRest) {
      if (liveActivityActive) {
        await endLiveActivity();
      }
      return;
    }

    const args = {
      workoutCode: String(payload.workoutCode || 'RimReach'),
      workoutTitle: String(payload.workoutTitle || 'Workout'),
      exerciseName: String(payload.exerciseName || ''),
      isRunning,
      elapsedSeconds: Math.max(0, Math.floor((Number(payload.elapsedMs) || 0) / 1000)),
      restEndAtMs: hasRest ? Math.round(Number(payload.restEndAtMs)) : 0,
      restSubtitle: String(payload.restSubtitle || '')
    };

    try {
      if (!liveActivityActive) {
        await LiveActivity.startOrUpdate(args);
        liveActivityActive = true;
      } else {
        await LiveActivity.startOrUpdate(args);
      }
    } catch {}
  }

  async function endLiveActivity() {
    if (!isNative()) return;
    const LiveActivity = getPlugin('RimReachLiveActivity');
    if (!LiveActivity) return;
    liveActivityActive = false;
    try {
      await LiveActivity.end();
    } catch {}
  }

  async function readLocalBackup() {
    if (!isNative()) return null;
    const Filesystem = getPlugin('Filesystem');
    if (!Filesystem) return null;
    try {
      const res = await Filesystem.readFile({
        path: BACKUP_FILE,
        directory: 'DOCUMENTS',
        encoding: 'utf8'
      });
      if (res && typeof res.data === 'string' && res.data.trim()) {
        return JSON.parse(res.data);
      }
    } catch {}
    return null;
  }

  async function writeLocalBackup(data) {
    if (!isNative()) return;
    const Filesystem = getPlugin('Filesystem');
    if (!Filesystem) return;
    try {
      await Filesystem.writeFile({
        path: BACKUP_FILE,
        data: JSON.stringify(data, null, 2),
        directory: 'DOCUMENTS',
        encoding: 'utf8'
      });
    } catch {}
  }

  window.RimReachNative = {
    isNative,
    ensureNotificationPermission,
    scheduleRestNotification,
    cancelRestNotification,
    triggerHaptic,
    syncLiveActivity,
    endLiveActivity,
    readLocalBackup,
    writeLocalBackup
  };
})();
