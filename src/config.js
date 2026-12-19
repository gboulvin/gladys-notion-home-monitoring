// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest (`gladys.getConfig()`, `onConfigUpdated`).
// -----------------------------------------------------------------------------

// Must stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  // Seconds between two reads of the Notion cloud. Gladys polls once a minute:
  // slower intervals are applied by skipping the reads in between.
  poll_frequency: 300,
};

export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: String(raw.email ?? '').trim(),
    password: String(raw.password ?? ''),
    // A form can send a string; never poll faster than the manifest minimum.
    poll_frequency: Number.isFinite(frequency) ? Math.max(60, frequency) : 300,
  };
}

export function hasCredentials(config) {
  return Boolean(config.email && config.password);
}
