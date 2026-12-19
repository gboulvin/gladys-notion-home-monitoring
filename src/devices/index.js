// -----------------------------------------------------------------------------
// Devices: one Gladys device per Notion sensor.
//
// The sensors come from the Notion cloud, so the list of devices is dynamic:
// the monitor reads them, builds the discovery payload, publishes the states
// and fires the scene triggers when a reading changes.
//
// External ids: `gladys.externalIds('notion-sensor', <Notion uuid>)`. The uuid
// is the one Notion gives the sensor, never its name (users rename sensors).
// Feature keys (`leak`, `opening`, `smoke`, `temperature`) are forever too.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { hasCredentials } from '../config.js';
import { KIND, NotionError, createNotionClient } from '../notion.js';

const logger = createLogger({ name: 'devices' });

export const DEVICE_TYPE = 'notion-sensor';

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
export const TRIGGERS = {
  LEAK_DETECTED: 'leak_detected',
  SMOKE_DETECTED: 'smoke_detected',
  OPENING_CHANGED: 'opening_changed',
};
export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

// Binary features: 1 means the alert is on (leak, smoke alarm, open).
const FEATURES = {
  [KIND.LEAK]: {
    name: 'Leak',
    category: DEVICE_FEATURE_CATEGORIES.LEAK_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
    min: 0,
    max: 1,
  },
  [KIND.OPENING]: {
    name: 'Open',
    category: DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
    min: 0,
    max: 1,
  },
  [KIND.SMOKE]: {
    name: 'Smoke',
    category: DEVICE_FEATURE_CATEGORIES.SMOKE_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
    min: 0,
    max: 1,
  },
  [KIND.TEMPERATURE]: {
    name: 'Temperature',
    category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.CELSIUS,
    min: -40,
    max: 100,
  },
};

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

export function featureExternalId(gladys, sensorId, kind) {
  return gladys.externalIds(DEVICE_TYPE, sensorId).feature(kind);
}

export function buildDevice(gladys, sensor) {
  const ids = gladys.externalIds(DEVICE_TYPE, sensor.id);
  return {
    name: sensor.name,
    external_id: ids.device,
    // Polled once a minute by Gladys; the user's interval is applied by the
    // monitor, which skips the reads in between.
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: Object.keys(sensor.readings).map((kind) => ({
      ...FEATURES[kind],
      external_id: ids.feature(kind),
      read_only: true,
      has_feedback: false,
      keep_history: true,
    })),
  };
}

// Scene event for a reading that changed, or null. Exactly one event per
// transition: the core admits 300 events a minute per integration.
function triggerFor(kind, state) {
  if (kind === KIND.LEAK && state === 1) {
    return { key: TRIGGERS.LEAK_DETECTED, extra: {} };
  }
  if (kind === KIND.SMOKE && state === 1) {
    return { key: TRIGGERS.SMOKE_DETECTED, extra: {} };
  }
  if (kind === KIND.OPENING) {
    return { key: TRIGGERS.OPENING_CHANGED, extra: { state: state === 1 ? 'open' : 'closed' } };
  }
  return null;
}

/**
 * Create the monitor: the state shared by discovery, polling, scene actions
 * and the widget. `onSynced` runs after every successful read.
 */
export function createMonitor({ client = createNotionClient(), onSynced } = {}) {
  let sensors = [];
  let lastSync = null;
  let lastError = null;
  let inFlight = null;
  // `${sensorId}:${kind}` -> last state, to fire events on transitions only.
  const previous = new Map();

  async function publish(gladys, list) {
    const states = [];
    const events = [];
    for (const sensor of list) {
      for (const [kind, state] of Object.entries(sensor.readings)) {
        if (state === null) {
          continue;
        }
        const key = `${sensor.id}:${kind}`;
        states.push({
          device_feature_external_id: featureExternalId(gladys, sensor.id, kind),
          state,
        });
        const before = previous.get(key);
        previous.set(key, state);
        // The first read is a baseline, not a change.
        const trigger = before !== undefined && before !== state ? triggerFor(kind, state) : null;
        if (trigger) {
          events.push({
            key: trigger.key,
            data: {
              device: gladys.externalIds(DEVICE_TYPE, sensor.id).device,
              name: sensor.name,
              ...trigger.extra,
            },
          });
        }
      }
    }
    for (let i = 0; i < states.length; i += 100) {
      await gladys.publishStates(states.slice(i, i + 100));
    }
    for (const event of events) {
      try {
        await gladys.publishSceneEvent(event.key, event.data);
      } catch (err) {
        logger.error(`Scene event ${event.key} failed`, err);
      }
    }
  }

  return {
    /**
     * Read the Notion cloud, publish the states, fire the triggers. Skipped
     * when the last read is recent, unless `force`. Concurrent calls share one
     * request.
     */
    async refresh(gladys, config, { force = false } = {}) {
      if (!hasCredentials(config)) {
        throw new NotionError('auth', 'Email and password are required');
      }
      const due =
        lastSync === null ||
        Date.now() - lastSync >= config.poll_frequency * 1000 - POLL_TOLERANCE_MS;
      if (!force && !due) {
        return sensors;
      }
      if (inFlight) {
        return inFlight;
      }
      inFlight = (async () => {
        try {
          const fresh = await client.fetchSensors(config);
          sensors = fresh;
          lastSync = Date.now();
          lastError = null;
          await publish(gladys, fresh);
          onSynced?.();
          return fresh;
        } catch (err) {
          lastError = err;
          throw err;
        } finally {
          inFlight = null;
        }
      })();
      return inFlight;
    },

    buildDiscoveredDevices(gladys) {
      return sensors.map((sensor) => buildDevice(gladys, sensor));
    },

    /** Forget the session (credentials changed). */
    reset() {
      client.forget?.();
      lastSync = null;
    },

    /** Counters for the widget and the scene action outputs. */
    summary() {
      const readings = sensors.flatMap((sensor) => Object.entries(sensor.readings));
      const count = (kind) => readings.filter(([k, state]) => k === kind && state === 1).length;
      return {
        sensors: sensors.length,
        leaks: count(KIND.LEAK),
        smoke: count(KIND.SMOKE),
        open: count(KIND.OPENING),
        lastSync,
        error: lastError?.code ?? null,
      };
    },

    /** The temperature features, for the live tiles of the widget. */
    temperatureFeatures(gladys) {
      return sensors
        .filter((sensor) => KIND.TEMPERATURE in sensor.readings)
        .map((sensor) => ({
          name: sensor.name,
          externalId: featureExternalId(gladys, sensor.id, KIND.TEMPERATURE),
        }));
    },
  };
}
