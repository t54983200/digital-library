const API_BASE = import.meta.env.VITE_API_URL || '';

let accessToken = null;
let unauthorizedHandler = null;
let refreshPromise = null;

// Migrate away from the previous localStorage-token build.
if (typeof localStorage !== 'undefined') {
  localStorage.removeItem('token');
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function setAccessToken(token) {
  accessToken = typeof token === 'string' && token ? token : null;
}

async function parseJson(response) {
  return response.json().catch(() => null);
}

async function refreshSession() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = await parseJson(response);

    if (!response.ok) {
      setAccessToken(null);
      throw new Error(data?.message || 'Session expired. Please log in again.');
    }

    setAccessToken(data.token);
    return data;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

async function request(
  path,
  { method = 'GET', body, auth = true, retry = true, credentials = 'same-origin', extraHeaders = {} } = {}
) {
  const headers = { ...extraHeaders };
  if (body) headers['Content-Type'] = 'application/json';

  const token = auth ? accessToken : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials,
  });

  if (response.status === 401 && auth && retry && !path.startsWith('/auth/refresh')) {
    try {
      await refreshSession();
      return request(path, { method, body, auth, retry: false, credentials, extraHeaders });
    } catch (error) {
      setAccessToken(null);
      unauthorizedHandler?.();
      throw error;
    }
  }

  const data = await parseJson(response);

  if (!response.ok) {
    if (response.status === 401) {
      setAccessToken(null);
      unauthorizedHandler?.();
    }
    throw new Error(data?.message || `Request failed (${response.status})`);
  }

  return data;
}

export const api = {
  login: async (email, password) => {
    const data = await request('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
      credentials: 'include',
    });
    setAccessToken(data.token);
    return data;
  },

  register: async (name, email, password) => {
    const data = await request('/auth/register', {
      method: 'POST',
      body: { name, email, password },
      auth: false,
      credentials: 'include',
    });
    setAccessToken(data.token);
    return data;
  },

  refresh: () => refreshSession(),

  me: () => request('/auth/me'),

  logout: async () => {
    await request('/auth/logout', { method: 'POST', auth: false, credentials: 'include' });
    setAccessToken(null);
  },

  accountSummary: () => request('/account/profile'),

  updateProfile: (name) => request('/account/profile', { method: 'PATCH', body: { name } }),

  changePassword: (currentPassword, newPassword) =>
    request('/account/password', { method: 'POST', body: { currentPassword, newPassword } }),

  deleteAccount: (password) => request('/account', { method: 'DELETE', body: { password } }),

  searchBooks: (q, page = 1, maxResults = 24) =>
    request(`/books/search?q=${encodeURIComponent(q)}&page=${page}&maxResults=${maxResults}`, {
      auth: false,
    }),

  catalogBooks: (q = '', limit = 12) =>
    request(`/books/catalog?q=${encodeURIComponent(q)}&limit=${limit}`, { auth: false }),

  getBook: (id) => request(`/books/${encodeURIComponent(id)}`, { auth: false }),

  getCart: () => request('/cart'),

  addToCart: (bookId, quantity = 1) =>
    request('/cart/items', { method: 'POST', body: { bookId, quantity } }),

  updateCartItem: (bookId, quantity) =>
    request(`/cart/items/${bookId}`, { method: 'PATCH', body: { quantity } }),

  removeFromCart: (bookId) => request(`/cart/items/${bookId}`, { method: 'DELETE' }),

  clearCart: () => request('/cart', { method: 'DELETE' }),

  checkout: (idempotencyKey) => request('/cart/checkout', {
    method: 'POST',
    body: { idempotencyKey },
    extraHeaders: { 'Idempotency-Key': idempotencyKey },
  }),

  getBookings: () => request('/bookings/mine'),

  createBooking: (bookId, note = '') =>
    request('/bookings', { method: 'POST', body: { bookId, note } }),

  returnBooking: (bookingId) => request(`/bookings/${bookingId}/return`, { method: 'POST' }),

  cancelBooking: (bookingId) => request(`/bookings/${bookingId}`, { method: 'DELETE' }),

  getOrders: () => request('/orders/mine'),
};