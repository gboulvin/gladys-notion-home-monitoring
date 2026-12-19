// -----------------------------------------------------------------------------
// Dashboard widget `notion_status` (manifest `widgets`).
//
// Declarative content rendered by the Gladys core: alert counters computed by
// the monitor, live temperature tiles bound to the device features, and a
// button that reads the Notion cloud right away.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'widgets' });

export const NOTION_STATUS_WIDGET = 'notion_status';
const ACTIONS = { REFRESH: 'refresh' };
const MAX_TEMPERATURE_TILES = 4;

const L = {
  sensors: { en: 'Sensors', fr: 'Capteurs', de: 'Sensoren', es: 'Sensores' },
  leaks: { en: 'Leaks', fr: 'Fuites', de: 'Lecks', es: 'Fugas' },
  smoke: { en: 'Smoke alarms', fr: 'Alarmes fumée', de: 'Rauchalarme', es: 'Alarmas de humo' },
  open: { en: 'Open', fr: 'Ouverts', de: 'Offen', es: 'Abiertos' },
  connection: { en: 'Notion cloud', fr: 'Cloud Notion', de: 'Notion-Cloud', es: 'Nube de Notion' },
  ok: { en: 'Connected', fr: 'Connecté', de: 'Verbunden', es: 'Conectado' },
  authError: {
    en: 'Check email and password',
    fr: "Vérifiez l'email et le mot de passe",
    de: 'E-Mail und Passwort prüfen',
    es: 'Revise correo y contraseña',
  },
  error: { en: 'Unreachable', fr: 'Injoignable', de: 'Nicht erreichbar', es: 'Inaccesible' },
  waiting: { en: 'Waiting', fr: 'En attente', de: 'Wartet', es: 'En espera' },
  refresh: {
    en: 'Refresh now',
    fr: 'Rafraîchir maintenant',
    de: 'Jetzt aktualisieren',
    es: 'Actualizar ahora',
  },
  refreshed: {
    en: 'Sensors refreshed.',
    fr: 'Capteurs rafraîchis.',
    de: 'Sensoren aktualisiert.',
    es: 'Sensores actualizados.',
  },
};

function connectionItem(summary) {
  if (summary.error === 'auth') {
    return { value: L.authError, color: WIDGET_COLORS.DANGER };
  }
  if (summary.error) {
    return { value: L.error, color: WIDGET_COLORS.WARNING };
  }
  return summary.lastSync
    ? { value: L.ok, color: WIDGET_COLORS.SUCCESS }
    : { value: L.waiting, color: WIDGET_COLORS.NEUTRAL };
}

const alertColor = (count, color) => (count > 0 ? color : WIDGET_COLORS.SUCCESS);

export const WIDGETS = {
  [NOTION_STATUS_WIDGET]: {
    async get(gladys, { monitor }) {
      logger.debug(`onWidgetGet <- ${NOTION_STATUS_WIDGET}`);
      const summary = monitor.summary();
      const temperatures = monitor
        .temperatureFeatures(gladys)
        .slice(0, MAX_TEMPERATURE_TILES)
        .map(({ name, externalId }) => ({
          type: 'value',
          label: name,
          icon: 'thermometer',
          device_feature: externalId,
        }));
      return {
        // index.js nudges the widget after every read: the TTL is a safety net.
        ttl_seconds: 300,
        components: [
          {
            type: 'status',
            items: [
              { label: L.connection, icon: 'cloud', ...connectionItem(summary) },
              {
                label: L.sensors,
                icon: 'cpu',
                value: String(summary.sensors),
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: L.leaks,
                icon: 'droplet',
                value: String(summary.leaks),
                color: alertColor(summary.leaks, WIDGET_COLORS.DANGER),
              },
              {
                label: L.smoke,
                icon: 'alert-triangle',
                value: String(summary.smoke),
                color: alertColor(summary.smoke, WIDGET_COLORS.DANGER),
              },
              {
                label: L.open,
                icon: 'door-open',
                value: String(summary.open),
                color: alertColor(summary.open, WIDGET_COLORS.WARNING),
              },
            ],
          },
          ...temperatures,
          {
            type: 'button',
            label: L.refresh,
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(gladys, { actionKey, monitor, config }) {
      logger.info(`onWidgetAction <- ${NOTION_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await monitor.refresh(gladys, config, { force: true });
        return L.refreshed;
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
