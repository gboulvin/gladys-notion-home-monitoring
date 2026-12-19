// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration. SDK wiring only: handlers
// are registered BEFORE connect(); the logic lives in src/.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { hasCredentials, normalizeConfig } from './src/config.js';
import { createMonitor } from './src/devices/index.js';
import { testConnection } from './src/actions.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

let config = normalizeConfig();
const monitor = createMonitor({ onSynced: () => refreshWidgets(gladys) });

const STATUS_MESSAGES = {
  auth: {
    en: 'Notion refused the email or password.',
    fr: "Notion a refusé l'email ou le mot de passe.",
    de: 'Notion hat E-Mail oder Passwort abgelehnt.',
    es: 'Notion rechazó el correo o la contraseña.',
  },
  other: {
    en: 'The Notion cloud is unreachable.',
    fr: 'Le cloud Notion est injoignable.',
    de: 'Die Notion-Cloud ist nicht erreichbar.',
    es: 'La nube de Notion no está accesible.',
  },
  missing: {
    en: 'Enter your Notion email and password.',
    fr: 'Saisissez votre email et mot de passe Notion.',
    de: 'Geben Sie Ihre Notion-E-Mail und Ihr Passwort ein.',
    es: 'Introduzca su correo y contraseña de Notion.',
  },
};

// Read the cloud, publish the devices, report the connection status.
async function sync({ force = false } = {}) {
  if (!hasCredentials(config)) {
    await gladys.setConnectionStatus(false, STATUS_MESSAGES.missing);
    refreshWidgets(gladys);
    return;
  }
  try {
    await monitor.refresh(gladys, config, { force });
    await gladys.publishDiscoveredDevices(monitor.buildDiscoveredDevices(gladys));
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error(`Notion sync failed (${err.code ?? 'error'}): ${err.message}`);
    await gladys.setConnectionStatus(
      false,
      err.code === 'auth' ? STATUS_MESSAGES.auth : STATUS_MESSAGES.other,
    );
    refreshWidgets(gladys);
  }
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> reading the Notion cloud');
  await sync({ force: true });
});

// Sensors are read-only: there is no command to run.
gladys.onSetValue(async (device, feature) => {
  throw new Error(`${feature.external_id} is read-only`);
});

// One read serves every device: the monitor skips polls that are not due.
gladys.onPoll(async () => {
  if (hasCredentials(config)) {
    await monitor.refresh(gladys, config);
  }
});

gladys.onAction('test_connection', () => testConnection(config));

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, monitor }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, monitor }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config, monitor }),
    );
  }
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  monitor.reset();
  await sync({ force: true });
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await sync({ force: true });
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Notion Home Monitoring integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
