const DEFAULT_TTL_MS = 5 * 60 * 1000;
const entries = new Map();

function get(key) {
  const entry = entries.get(key);
  if (!entry) {
    return undefined;
  }
  if (entry.expiresAt <= Date.now()) {
    entries.delete(key);
    return undefined;
  }
  return entry.value;
}

function set(key, value, ttlMs) {
  entries.set(key, {
    value,
    expiresAt: Date.now() + (ttlMs || DEFAULT_TTL_MS),
  });
}

module.exports = { get, set };
