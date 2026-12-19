// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest `key`.
// Registered in index.js with `gladys.onSceneAction`. Scene TRIGGERS are fired
// by the monitor (src/devices/index.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read the Notion cloud now. Resolves the declared outputs (scalars only);
  // throwing fails this action only.
  async refresh_sensors(gladys, { monitor, config }) {
    logger.info('Scene action refresh_sensors');
    await monitor.refresh(gladys, config, { force: true });
    const summary = monitor.summary();
    return {
      sensor_count: summary.sensors,
      alert_count: summary.leaks + summary.smoke,
    };
  },
};
