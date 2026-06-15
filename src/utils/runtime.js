export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function normalizeCollegeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function compactWhitespace(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}
