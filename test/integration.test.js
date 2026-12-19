import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { DEFAULT_CONFIG, normalizeConfig } from '../src/config.js';
import { TRIGGERS, createMonitor } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { testConnection } from '../src/actions.js';
import { NOTION_STATUS_WIDGET, WIDGETS } from '../src/widgets.js';
import { NotionError } from '../src/notion.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ email: 'a@b.c', password: 'pw' });

const sensor = (readings) => ({ id: 'u1', name: 'Kitchen', readings });
const ALL = { leak: 0, smoke: 0, opening: 0, temperature: 21.5 };

// A client whose answers the test scripts.
function scriptedClient(...answers) {
  let i = 0;
  return { fetchSensors: async () => answers[Math.min(i++, answers.length - 1)] };
}

test('config: defaults match the manifest and the interval has a floor', () => {
  for (const field of manifest.config_schema) {
    if (field.default !== undefined) assert.equal(DEFAULT_CONFIG[field.key], field.default);
  }
  assert.equal(normalizeConfig({ poll_frequency: '10' }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
});

test('Gladys accepts the discovery payload, features carry every column', async () => {
  const gladys = createFakeGladys();
  const monitor = createMonitor({ client: scriptedClient([sensor(ALL)]) });
  await monitor.refresh(gladys, config);
  const devices = monitor.buildDiscoveredDevices(gladys);
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  const [{ features }] = devices;
  assert.equal(features.length, 4);
  for (const f of features) {
    assert.ok(f.name && Number.isFinite(f.min) && Number.isFinite(f.max) && f.min <= f.max);
    assert.equal(f.read_only, true);
    assert.equal(f.has_feedback, false);
  }
});

test('states are published and the first read fires no event', async () => {
  const gladys = createFakeGladys();
  const monitor = createMonitor({ client: scriptedClient([sensor({ ...ALL, leak: 1 })]) });
  await monitor.refresh(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read is a baseline');
  assert.equal(gladys.fake.states.length, 4);
});

test('transitions fire exactly one declared event, with declared data keys only', async () => {
  const gladys = createFakeGladys();
  const monitor = createMonitor({
    client: scriptedClient(
      [sensor(ALL)],
      [sensor({ ...ALL, leak: 1, smoke: 1, opening: 1 })],
      [sensor({ ...ALL, leak: 1, smoke: 1, opening: 1 })],
      [sensor({ ...ALL, leak: 0, smoke: 1, opening: 0 })],
    ),
  });
  for (let i = 0; i < 4; i += 1) await monitor.refresh(gladys, config, { force: true });
  const keys = gladys.fake.sceneEvents.map((e) => e.key);
  assert.deepEqual(keys, [
    TRIGGERS.LEAK_DETECTED,
    TRIGGERS.SMOKE_DETECTED,
    TRIGGERS.OPENING_CHANGED,
    TRIGGERS.OPENING_CHANGED,
  ]);
  assert.equal(gladys.fake.sceneEvents[2].data.state, 'open');
  assert.equal(gladys.fake.sceneEvents[3].data.state, 'closed');
  for (const event of gladys.fake.sceneEvents) {
    const decl = manifest.scene_triggers.find((t) => t.key === event.key);
    const declared = [...decl.fields, ...decl.variables].map((f) => f.key);
    for (const key of Object.keys(event.data)) assert.ok(declared.includes(key), key);
  }
});

test('a poll that is not due does not read the cloud again', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const gladys = createFakeGladys();
  let reads = 0;
  const monitor = createMonitor({
    client: {
      fetchSensors: async () => {
        reads += 1;
        return [sensor(ALL)];
      },
    },
  });
  await monitor.refresh(gladys, config);
  t.mock.timers.tick(60_000);
  await monitor.refresh(gladys, config);
  assert.equal(reads, 1);
  t.mock.timers.tick(250_000);
  await monitor.refresh(gladys, config);
  assert.equal(reads, 2);
});

test('refresh without credentials is an auth error', async () => {
  const monitor = createMonitor({ client: scriptedClient([]) });
  await assert.rejects(monitor.refresh(createFakeGladys(), normalizeConfig()), /required/);
});

test('refresh_sensors reads now and returns the declared outputs', async () => {
  const gladys = createFakeGladys();
  const monitor = createMonitor({ client: scriptedClient([sensor({ ...ALL, leak: 1 })]) });
  const outputs = await SCENE_ACTIONS.refresh_sensors(gladys, { fields: {}, config, monitor });
  assert.deepEqual(outputs, { sensor_count: 1, alert_count: 1 });
  const declared = manifest.scene_actions
    .find((a) => a.key === 'refresh_sensors')
    .outputs.map((o) => o.key);
  for (const key of Object.keys(outputs)) assert.ok(declared.includes(key));
});

test('the widget content is valid, live tiles point at published features, refresh works', async () => {
  const gladys = createFakeGladys();
  const monitor = createMonitor({ client: scriptedClient([sensor({ ...ALL, leak: 1 })]) });
  const widget = WIDGETS[NOTION_STATUS_WIDGET];

  const empty = await widget.get(gladys, { settings: {}, config, monitor });
  assert.deepEqual(validateWidgetContent(empty), []);

  const message = await widget.action(gladys, { actionKey: 'refresh', config, monitor });
  assert.ok(message.en && message.fr && message.de && message.es);
  const content = await widget.get(gladys, { settings: {}, config, monitor });
  assert.deepEqual(validateWidgetContent(content), []);
  const published = new Set(
    monitor.buildDiscoveredDevices(gladys).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = content.components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 1);
  assert.ok(published.has(tiles[0].device_feature));
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', config, monitor }), /Unknown/);
});

test('testConnection counts the sensors and explains a refused login', async () => {
  const ok = await testConnection(config, scriptedClient([sensor(ALL), sensor(ALL)]));
  assert.match(ok.en, /2 sensor/);
  const refusing = {
    fetchSensors: async () => {
      throw new NotionError('auth', 'no');
    },
  };
  assert.match((await testConnection(config, refusing)).fr, /refusé/);
  assert.match((await testConnection(normalizeConfig())).en, /first/);
});
