const GOOGLE_IMAGE_HOSTS = ['books.google.com', 'googleusercontent.com', 'gstatic.com'];
const GOOGLE_LINK_HOSTS = ['books.google.com'];

function hostAllowed(hostname, allowedHosts) {
  const host = hostname.toLowerCase();
  return allowedHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export function safeHttpUrl(value, { allowedHosts = null, allowHttp = false, allowRelative = false } = {}) {
  if (typeof value !== 'string') return null;

  const raw = value.trim();
  if (!raw || raw.length > 2048) return null;

  if (allowRelative && raw.startsWith('/') && !raw.startsWith('//')) return raw;

  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  const protocol = url.protocol;
  if (protocol !== 'https:' && (!allowHttp || protocol !== 'http:')) return null;
  if (url.username || url.password) return null;

  if (allowedHosts && !hostAllowed(url.hostname, allowedHosts)) return null;

  return url.toString();
}

export function safeImageUrl(value) {
  return safeHttpUrl(value, {
    allowedHosts: GOOGLE_IMAGE_HOSTS,
    allowHttp: false,
    allowRelative: true,
  });
}

export function safePreviewUrl(value) {
  return safeHttpUrl(value, {
    allowedHosts: GOOGLE_LINK_HOSTS,
    allowHttp: false,
    allowRelative: false,
  });
}