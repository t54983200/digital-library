export function safeReturnPath(value, fallback = '/') {
  if (typeof value !== 'string') return fallback;

  const candidate = value.trim();
  if (!candidate || candidate.length > 512) return fallback;
  if (!candidate.startsWith('/')) return fallback;
  if (candidate.startsWith('//') || candidate.startsWith('/\\')) return fallback;
  if (/[\\\u0000-\u001F\u007F]/.test(candidate)) return fallback;

  const [path] = candidate.split(/[?#]/);
  if (path.startsWith('//') || path.startsWith('/\\')) return fallback;
  if (/%5c|%255c/i.test(path)) return fallback;
  if (/%(2f){2}/i.test(path)) return fallback;

  return candidate;
}