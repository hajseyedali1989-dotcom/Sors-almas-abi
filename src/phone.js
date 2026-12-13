export function normalizeIranianPhone(value) {
  const raw = String(value ?? '').replace(/[\s()-]/g, '');
  const normalized = raw.startsWith('+98') ? '0' + raw.slice(3)
    : raw.startsWith('0098') ? '0' + raw.slice(4) : raw;
  return /^09\d{9}$/.test(normalized) ? normalized : null;
}
