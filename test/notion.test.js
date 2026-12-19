import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KIND,
  NotionError,
  createNotionClient,
  parseSensors,
  parseTaskState,
} from '../src/notion.js';

const task = (sensor_id, task_type, status) => ({ sensor_id, task_type, status });
const insight = (to_state) => ({ insights: { primary: { to_state } } });

test('parseTaskState reads binary alerts and temperatures', () => {
  assert.equal(parseTaskState(KIND.LEAK, task('a', 'leak', insight('leak'))), 1);
  assert.equal(parseTaskState(KIND.LEAK, task('a', 'leak', insight('no_leak'))), 0);
  assert.equal(parseTaskState(KIND.SMOKE, task('a', 'smoke', insight('alarm'))), 1);
  assert.equal(parseTaskState(KIND.SMOKE, task('a', 'smoke', insight('no_alarm'))), 0);
  assert.equal(parseTaskState(KIND.OPENING, task('a', 'door', insight('open'))), 1);
  assert.equal(parseTaskState(KIND.OPENING, task('a', 'door', insight('closed'))), 0);
  assert.equal(parseTaskState(KIND.TEMPERATURE, task('a', 'temperature', { value: 21.46 })), 21.5);
});

test('parseTaskState returns null for an unknown or missing state', () => {
  assert.equal(parseTaskState(KIND.LEAK, task('a', 'leak', insight('weird'))), null);
  assert.equal(parseTaskState(KIND.LEAK, task('a', 'leak', {})), null);
  assert.equal(parseTaskState(KIND.TEMPERATURE, task('a', 'temperature', { value: null })), null);
});

test('parseSensors groups the tasks by sensor and drops unsupported sensors', () => {
  const sensors = parseSensors(
    {
      sensors: [
        { id: 1, uuid: 'u1', name: 'Kitchen' },
        { id: 2, uuid: 'u2', name: 'Other' },
      ],
    },
    {
      tasks: [
        task('u1', 'leak', insight('no_leak')),
        task('u1', 'temperature', { value: 20 }),
        task('u2', 'missing', {}),
      ],
    },
  );
  assert.deepEqual(sensors, [
    { id: 'u1', name: 'Kitchen', readings: { leak: 0, temperature: 20 } },
  ]);
});

function fakeFetch(routes) {
  const calls = [];
  const impl = async (url, init) => {
    const path = url.replace('https://api.getnotion.com/api', '');
    calls.push({ path, init });
    const route = routes[path];
    const res = typeof route === 'function' ? route(calls) : route;
    return {
      ok: res.status === undefined || res.status < 400,
      status: res.status ?? 200,
      json: async () => res.body,
    };
  };
  return { impl, calls };
}

const SIGN_IN = { body: { users: { uuid: 'key', authentication_token: 'tok' } } };

test('the client signs in once, then reads sensors and tasks', async () => {
  const { impl, calls } = fakeFetch({
    '/users/sign_in': SIGN_IN,
    '/sensors': { body: { sensors: [{ uuid: 'u1', name: 'Door' }] } },
    '/tasks': { body: { tasks: [task('u1', 'door', insight('open'))] } },
  });
  const client = createNotionClient({ fetchImpl: impl });
  const creds = { email: 'a@b.c', password: 'pw' };
  assert.equal((await client.fetchSensors(creds))[0].readings.opening, 1);
  await client.fetchSensors(creds);
  assert.equal(calls.filter((c) => c.path === '/users/sign_in').length, 1);
  assert.match(calls.find((c) => c.path === '/sensors').init.headers.Authorization, /tok/);
});

test('a refused sign-in is an auth error', async () => {
  const { impl } = fakeFetch({ '/users/sign_in': { status: 401, body: {} } });
  const client = createNotionClient({ fetchImpl: impl });
  await assert.rejects(
    client.fetchSensors({ email: 'a@b.c', password: 'bad' }),
    (err) => err instanceof NotionError && err.code === 'auth',
  );
});

test('an expired token triggers one new sign-in', async () => {
  let sensorCalls = 0;
  const { impl, calls } = fakeFetch({
    '/users/sign_in': SIGN_IN,
    '/sensors': () => (++sensorCalls === 1 ? { status: 401, body: {} } : { body: { sensors: [] } }),
    '/tasks': { body: { tasks: [] } },
  });
  const client = createNotionClient({ fetchImpl: impl });
  assert.deepEqual(await client.fetchSensors({ email: 'a@b.c', password: 'pw' }), []);
  assert.equal(calls.filter((c) => c.path === '/users/sign_in').length, 2);
});

test('a network failure is reported as such', async () => {
  const client = createNotionClient({
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  await assert.rejects(
    client.fetchSensors({ email: 'a@b.c', password: 'pw' }),
    (err) => err.code === 'network',
  );
});
