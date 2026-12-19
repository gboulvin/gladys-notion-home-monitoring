// Manifest `actions` (buttons of the Configuration screen).

import { hasCredentials } from './config.js';
import { NotionError, createNotionClient } from './notion.js';

const text = (en, fr, de, es) => ({ en, fr, de, es });

/**
 * `test_connection`: sign in with the saved credentials and count the sensors.
 * The resolved message is displayed under the button.
 */
export async function testConnection(config, client = createNotionClient()) {
  if (!hasCredentials(config)) {
    return text(
      'Save your Notion email and password first.',
      "Enregistrez d'abord votre email et mot de passe Notion.",
      'Speichern Sie zuerst Ihre Notion-E-Mail und Ihr Passwort.',
      'Guarde primero su correo y contraseña de Notion.',
    );
  }
  try {
    const sensors = await client.fetchSensors(config);
    const n = sensors.length;
    return text(
      `Notion OK: ${n} sensor(s) found.`,
      `Notion OK : ${n} capteur(s) trouvé(s).`,
      `Notion OK: ${n} Sensor(en) gefunden.`,
      `Notion OK: ${n} sensor(es) encontrado(s).`,
    );
  } catch (err) {
    if (err instanceof NotionError && err.code === 'auth') {
      return text(
        'Notion refused the email or password.',
        "Notion a refusé l'email ou le mot de passe.",
        'Notion hat E-Mail oder Passwort abgelehnt.',
        'Notion rechazó el correo o la contraseña.',
      );
    }
    throw err;
  }
}
