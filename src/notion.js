// -----------------------------------------------------------------------------
// Notion cloud client (https://getnotion.com).
//
// Notion has no public documentation: the calls below are those of the
// unofficial API the Home Assistant integration (aionotion) relies on. Only
// this file knows the wire format, so a change on Notion's side stays here.
//
// `fetch` is injectable: the tests never touch the network.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'notion' });

export const API_URL = 'https://api.getnotion.com/api';

// What a Notion sensor can measure, once translated to Gladys features.
export const KIND = {
  LEAK: 'leak',
  OPENING: 'opening',
  SMOKE: 'smoke',
  TEMPERATURE: 'temperature',
};

// Notion `task_type` -> feature kind. Every opening-like task (door, window,
// garage door, safe...) is an opening sensor for Gladys.
const TASK_KINDS = {
  leak: KIND.LEAK,
  smoke: KIND.SMOKE,
  temperature: KIND.TEMPERATURE,
  door: KIND.OPENING,
  window: KIND.OPENING,
  window_hinged: KIND.OPENING,
  window_hinged_horizontal: KIND.OPENING,
  window_hinged_vertical: KIND.OPENING,
  garage_door: KIND.OPENING,
  hinge: KIND.OPENING,
  slider: KIND.OPENING,
  safe: KIND.OPENING,
  missing: null,
};

/** Error carrying a machine-readable `code` ('auth' | 'network' | 'api'). */
export class NotionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'NotionError';
    this.code = code;
  }
}

/**
 * Translate one Notion task into a feature state, or `null` when unreadable.
 * Binary kinds are 1 when the alert is on (leak, smoke alarm, open).
 */
export function parseTaskState(kind, task) {
  const status = task?.status ?? {};
  if (kind === KIND.TEMPERATURE) {
    const celsius = Number(status.value);
    return status.value !== null && status.value !== undefined && Number.isFinite(celsius)
      ? Math.round(celsius * 10) / 10
      : null;
  }
  const token = String(status.insights?.primary?.to_state ?? status.value ?? '').toLowerCase();
  if (!token) {
    return null;
  }
  if (kind === KIND.LEAK) {
    return token === 'leak' ? 1 : token === 'no_leak' ? 0 : null;
  }
  if (kind === KIND.SMOKE) {
    return token === 'alarm' ? 1 : token === 'no_alarm' ? 0 : null;
  }
  return token === 'open' ? 1 : token === 'closed' ? 0 : null;
}

/**
 * Merge the `sensors` and `tasks` payloads into
 * `[{ id, name, hardwareId, readings: { [kind]: state } }]`. Sensors without
 * any supported task are dropped. The id is the stable Notion uuid, never the
 * name.
 */
export function parseSensors(sensorsPayload, tasksPayload) {
  const tasks = tasksPayload?.tasks ?? [];
  const sensors = [];
  for (const sensor of sensorsPayload?.sensors ?? []) {
    const id = sensor.uuid ?? (sensor.id === undefined ? undefined : String(sensor.id));
    if (!id) {
      continue;
    }
    const readings = {};
    for (const task of tasks) {
      if (task.sensor_id !== sensor.uuid && task.sensor_id !== sensor.id) {
        continue;
      }
      const kind = TASK_KINDS[task.task_type];
      if (kind) {
        readings[kind] = parseTaskState(kind, task);
      }
    }
    if (Object.keys(readings).length > 0) {
      sensors.push({ id, name: sensor.name || `Notion ${id.slice(0, 8)}`, readings });
    }
  }
  return sensors;
}

export function createNotionClient({ fetchImpl = globalThis.fetch } = {}) {
  let session = null; // { key, token, email }

  async function request(path, { method = 'GET', body, auth } = {}) {
    const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    if (auth) {
      headers.Authorization = `Token token=${auth.token}`;
      headers['X-User-Key'] = auth.key;
    }
    let response;
    try {
      response = await fetchImpl(`${API_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(20_000),
      });
    } catch (err) {
      throw new NotionError('network', `Notion is unreachable: ${err.message}`);
    }
    if (response.status === 401 || response.status === 403) {
      throw new NotionError('auth', 'Notion refused the credentials');
    }
    if (!response.ok) {
      throw new NotionError('api', `Notion answered HTTP ${response.status}`);
    }
    return response.json();
  }

  async function signIn(email, password) {
    // Never log the password nor the token.
    logger.info('Signing in to Notion');
    const payload = await request('/users/sign_in', {
      method: 'POST',
      body: { sessions: { email, password } },
    });
    const user = payload?.users;
    if (!user?.authentication_token || !user?.uuid) {
      throw new NotionError('auth', 'Notion sent no session');
    }
    session = { key: user.uuid, token: user.authentication_token, email };
    return session;
  }

  return {
    signIn,
    forget() {
      session = null;
    },
    /** Read every sensor with its current readings. Signs in when needed. */
    async fetchSensors({ email, password }) {
      if (!email || !password) {
        throw new NotionError('auth', 'Email and password are required');
      }
      if (!session || session.email !== email) {
        await signIn(email, password);
      }
      try {
        return parseSensors(
          await request('/sensors', { auth: session }),
          await request('/tasks', { auth: session }),
        );
      } catch (err) {
        if (err.code !== 'auth') {
          throw err;
        }
        // The token expired: sign in once more, then read again.
        await signIn(email, password);
        return parseSensors(
          await request('/sensors', { auth: session }),
          await request('/tasks', { auth: session }),
        );
      }
    },
  };
}
