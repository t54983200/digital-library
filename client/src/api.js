const API_BASE = import.meta.env.VITE_API_URL || '';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';

  const token = localStorage.getItem('token');
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('token');
      unauthorizedHandler?.();
    }
    throw new Error(data?.message || `Request failed (${response.status})`);
  }

  return data;
}

export const api = {
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: { email, password }, auth: false }),

  register: (name, email, password) =>
    request('/auth/register', { method: 'POST', body: { name, email, password }, auth: false }),

  me: () => request('/auth/me'),

  logout: () => request('/auth/logout', { method: 'POST', auth: false }),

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

  checkout: () => request('/cart/checkout', { method: 'POST' }),

  getBookings: () => request('/bookings/mine'),

  createBooking: (bookId, note = '') =>
    request('/bookings', { method: 'POST', body: { bookId, note } }),

  returnBooking: (bookingId) => request(`/bookings/${bookingId}/return`, { method: 'POST' }),

  cancelBooking: (bookingId) => request(`/bookings/${bookingId}`, { method: 'DELETE' }),

  getOrders: () => request('/orders/mine'),
};