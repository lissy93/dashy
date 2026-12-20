/**
 * Swaps env var placeholders (e.g. DASHY_API_KEY) for their values,
 * so secrets can be kept out of conf.yml and the browser
 */

const PLACEHOLDER_RE = /\b(?:DASHY_|VITE_APP_|VUE_APP_)\w+/g;
const warnedPlaceholders = new Set();

const resolvePlaceholder = (name) => {
  const value = process.env[name];
  if (value !== undefined) return value;
  if (!warnedPlaceholders.has(name)) {
    warnedPlaceholders.add(name);
    console.warn(`[env-placeholders] Env-var placeholder '${name}' is referenced but not set`);
  }
  return name;
};

/* If reference to env var is present, substitute for env var value if set */
const substituteEnv = (val) => {
  if (typeof val === 'string') return val.replace(PLACEHOLDER_RE, resolvePlaceholder);
  if (Array.isArray(val)) return val.map(substituteEnv);
  if (val && typeof val === 'object') {
    const out = {};
    Object.keys(val).forEach((k) => { out[k] = substituteEnv(val[k]); });
    return out;
  }
  return val;
};

module.exports = { substituteEnv };
