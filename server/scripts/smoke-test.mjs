const base = 'http://127.0.0.1:5000';
const stamp = Date.now();
const results = [];

function check(name, condition, detail = '') {
  const ok = Boolean(condition);
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  -- ${detail}` : ''}`);
}

async function req(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

function findBook(catalog, titlePart) {
  return catalog.results.find((book) => book.title.toLowerCase().includes(titlePart.toLowerCase()));
}

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const email = `smoke-${stamp}@example.com`;
const password = 'Password123!';
const newPassword = 'NewPassword456!';
const checkoutKey = `checkout-${stamp}-${Math.random().toString(36).slice(2)}`;

try {
  let r = await req('/health');
  check('health endpoint', r.status === 200 && r.data.status === 'ok', JSON.stringify(r.data));

  r = await req('/auth/register', {
    method: 'POST',
    body: { name: 'Smoke Test User', email, password },
  });
  check('register creates account', r.status === 201 && r.data.token && r.data.user.email === email, JSON.stringify(r.data)?.slice(0, 160));
  const token = r.data?.token;
  check('register returns token', Boolean(token));

  r = await req('/auth/register', {
    method: 'POST',
    body: { name: 'Another User', email, password },
  });
  check('duplicate email rejected', r.status === 409, `status ${r.status}`);

  r = await req('/auth/register', {
    method: 'POST',
    body: { name: 'Short Password', email: `short-${stamp}@example.com`, password: 'short' },
  });
  check('short password rejected', r.status === 400, `status ${r.status}`);

  r = await req('/auth/login', { method: 'POST', body: { email, password: 'WrongPassword1!' } });
  check('wrong password rejected', r.status === 401, `status ${r.status}`);

  r = await req('/auth/login', { method: 'POST', body: { email, password } });
  check('login works', r.status === 200 && r.data.token, `status ${r.status}`);
  const loginToken = r.data?.token || token;

  r = await req('/auth/me', { token: loginToken });
  check('auth /me returns profile', r.status === 200 && r.data.user.email === email, `status ${r.status}`);

  r = await req('/cart');
  check('unauthenticated cart rejected', r.status === 401, `status ${r.status}`);

  r = await req('/books/catalog?q=gatsby&limit=10', { token: loginToken });
  const gatsby = findBook(r.data, 'great gatsby');
  check('catalog search finds seeded book', r.status === 200 && gatsby, r.data?.results?.[0]?.title);
  check('seed book has copies and price', gatsby && gatsby.totalCopies === 2 && gatsby.priceAmount > 0,
    gatsby && `total ${gatsby.totalCopies}, price ${gatsby.priceAmount}`);
  const unitPrice = gatsby?.priceAmount || 0;

  r = await req('/books/search?q=gatsby&maxResults=5');
  check('public search returns results', r.status === 200 && r.data.results.length > 0,
    `source=${r.data?.source} count=${r.data?.results?.length} warning=${Boolean(r.data?.warning)}`);
  check('search result has availability', r.data?.results?.[0] && typeof r.data.results[0].availableCopies === 'number');

  r = await req('/cart/items', { method: 'POST', token: loginToken, body: { bookId: gatsby.id, quantity: 2 } });
  check('add to cart', r.status === 200 && r.data.itemCount === 2 && r.data.subtotal === round2(unitPrice * 2),
    `count=${r.data?.itemCount} subtotal=${r.data?.subtotal}`);

  r = await req('/cart/items', { method: 'POST', token: loginToken, body: { bookId: gatsby.id, quantity: 1 } });
  check('add to cart increments quantity', r.data?.items?.[0]?.quantity === 3 && r.data.subtotal === round2(unitPrice * 3),
    `qty=${r.data?.items?.[0]?.quantity} subtotal=${r.data?.subtotal}`);

  r = await req(`/cart/items/${gatsby.id}`, { method: 'PATCH', token: loginToken, body: { quantity: 1 } });
  check('cart quantity update', r.status === 200 && r.data.items[0].quantity === 1 && r.data.subtotal === round2(unitPrice),
    `qty=${r.data?.items?.[0]?.quantity}`);

  r = await req('/cart/items', { method: 'POST', token: loginToken, body: { bookId: 'not-an-id', quantity: 1 } });
  check('invalid book id rejected', r.status === 400, `status ${r.status}`);

  r = await req('/cart/checkout', { method: 'POST', token: loginToken, body: { idempotencyKey: checkoutKey } });
  check('checkout creates order', r.status === 201 && r.data.order.total === round2(unitPrice) && r.data.order.items.length === 1 && r.data.idempotent === false,
    `order=${r.data?.order?.orderNumber} total=${r.data?.order?.total}`);
  const orderId = r.data?.order?.id;
  const orderNumber = r.data?.order?.orderNumber;

  r = await req('/cart/checkout', { method: 'POST', token: loginToken, body: { idempotencyKey: checkoutKey } });
  check('same checkout key returns the original order', r.status === 200 && r.data.order?.id === orderId && r.data.idempotent === true,
    `status=${r.status} idempotent=${r.data?.idempotent}`);

  r = await req('/cart', { token: loginToken });
  check('cart emptied after checkout', r.data.itemCount === 0 && r.data.total === 0,
    `count=${r.data?.itemCount} total=${r.data?.total} items=${r.data?.items?.length}`);

  r = await req('/cart/checkout', { method: 'POST', token: loginToken, body: { idempotencyKey: `empty-${stamp}` } });
  check('checkout empty cart rejected', r.status === 400, `status ${r.status}`);

  r = await req('/cart/items', { method: 'POST', token: loginToken, body: { bookId: gatsby.id, quantity: 1 } });
  check('re-add item for concurrent checkout test', r.status === 200 && r.data.itemCount === 1, `count=${r.data?.itemCount}`);

  const raceKeyA = `race-${stamp}-a`;
  const raceKeyB = `race-${stamp}-b`;
  const [raceA, raceB] = await Promise.all([
    req('/cart/checkout', { method: 'POST', token: loginToken, body: { idempotencyKey: raceKeyA } }),
    req('/cart/checkout', { method: 'POST', token: loginToken, body: { idempotencyKey: raceKeyB } }),
  ]);
  check('concurrent checkouts create only one order',
    [raceA, raceB].filter((result) => result.status === 201).length === 1,
    `statuses=${raceA.status}/${raceB.status}`);

  r = await req('/orders/mine', { token: loginToken });
  check('concurrent checkout did not duplicate order', r.data.orders.length === 2,
    `orders=${r.data?.orders?.length}`);

  r = await req('/cart/items', { method: 'POST', token: loginToken, body: { bookId: gatsby.id, quantity: 1 } });
  r = await req('/cart/items', { method: 'POST', token: loginToken, body: { bookId: gatsby.id, quantity: 1 } });
  r = await req('/cart/checkout', { method: 'POST', token: loginToken, body: { idempotencyKey: checkoutKey } });
  check('reused key with changed cart rejected', r.status === 409, `status ${r.status}`);

  r = await req('/orders/mine', { token: loginToken });
  check('order history includes order', r.status === 200 && r.data.orders.length === 2 && r.data.orders.some((order) => order.orderNumber === orderNumber),
    `orders=${r.data?.orders?.length}`);

  r = await req('/orders/mine', { token: 'invalid-token' });
  check('invalid token rejected', r.status === 401, `status ${r.status}`);

  r = await req('/books/catalog?q=1984&limit=10', { token: loginToken });
  const book1984 = findBook(r.data, '1984');
  check('catalog finds 1984', Boolean(book1984), book1984?.title);

  r = await req('/bookings', { method: 'POST', token: loginToken, body: { bookId: book1984.id, note: 'Smoke test loan' } });
  check('create booking', r.status === 201 && r.data.booking.status === 'active',
    `status=${r.data?.booking?.status} daysLeft=${r.data?.booking?.daysLeft}`);
  const bookingId = r.data?.booking?.id;
  check('booking due date is 14 days out', r.data?.booking?.daysLeft >= 13 && r.data?.booking?.daysLeft <= 14,
    `daysLeft=${r.data?.booking?.daysLeft}`);
  check('booking increments loans out', r.data?.book?.loansOut === 1 && r.data?.book?.availableCopies === 1,
    `loansOut=${r.data?.book?.loansOut}`);

  r = await req('/bookings/mine', { token: loginToken });
  check('bookings list includes booking', r.status === 200 && r.data.bookings.length === 1 && r.data.bookings[0].id === bookingId,
    `bookings=${r.data?.bookings?.length}`);

  r = await req('/bookings', { method: 'POST', token: loginToken, body: { bookId: book1984.id } });
  check('second copy can be booked', r.status === 201, `status ${r.status}`);

  r = await req('/bookings', { method: 'POST', token: loginToken, body: { bookId: book1984.id } });
  check('third booking blocked when unavailable', r.status === 409, `status ${r.status} ${r.data?.message}`);

  r = await req(`/bookings/${bookingId}/return`, { method: 'POST', token: loginToken });
  check('return booking', r.status === 200 && r.data.booking.status === 'returned',
    `status=${r.data?.booking?.status}`);

  r = await req(`/bookings/${r.data?.booking?.id || bookingId}/return`, { method: 'POST', token: loginToken });
  check('returning non-active booking rejected', r.status === 409, `status ${r.status}`);

  r = await req('/bookings/mine', { token: loginToken });
  const activeCount = r.data?.bookings?.filter((b) => b.status === 'active').length;
  check('one active booking remains (second copy)', activeCount === 1, `active=${activeCount}`);

  // Cancel the remaining booking to restore the seeded copy count.
  const remaining = r.data?.bookings?.find((b) => b.status === 'active');
  if (remaining) {
    r = await req(`/bookings/${remaining.id}`, { method: 'DELETE', token: loginToken });
    check('cancel booking', r.status === 200 && r.data.booking.status === 'cancelled',
      `status=${r.data?.booking?.status}`);
  }

  r = await req(`/books/${book1984.id}`, { token: loginToken });
  check('returned copies restore availability', r.data.book.availableCopies === 2 && r.data.book.loansOut === 0,
    `available=${r.data?.book?.availableCopies} loansOut=${r.data?.book?.loansOut}`);

  r = await req('/account/profile', { token: loginToken });
  check('account profile with summary', r.status === 200 && r.data.user.email === email && r.data.summary,
    `summary=${JSON.stringify(r.data?.summary)}`);

  r = await req('/account/profile', { method: 'PATCH', token: loginToken, body: { name: 'Updated Smoke User' } });
  check('update profile name', r.status === 200 && r.data.user.name === 'Updated Smoke User',
    `name=${r.data?.user?.name}`);

  r = await req('/account/password', {
    method: 'POST',
    token: loginToken,
    body: { currentPassword: password, newPassword },
  });
  check('change password returns fresh token', r.status === 200 && Boolean(r.data.token) && /updated/i.test(r.data.message || ''),
    `message=${r.data?.message}`);
  const updatedToken = r.data?.token;

  r = await req('/auth/login', { method: 'POST', body: { email, password } });
  check('old password rejected after change', r.status === 401, `status ${r.status}`);

  r = await req('/auth/login', { method: 'POST', body: { email, password: newPassword } });
  check('new password works', r.status === 200 && r.data.token, `status ${r.status}`);
  const finalToken = r.data?.token || updatedToken;

  r = await req('/account/password', {
    method: 'POST',
    token: finalToken,
    body: { currentPassword: 'Password123!', newPassword: 'Whatever123!' },
  });
  check('old current password rejected after change', r.status === 401, `status ${r.status}`);

  // Account deletion flow with a separate user.
  const deleteEmail = `delete-${stamp}@example.com`;
  r = await req('/auth/register', {
    method: 'POST',
    body: { name: 'Delete Me', email: deleteEmail, password },
  });
  const deleteToken = r.data?.token;
  check('register deletion test user', r.status === 201 && Boolean(deleteToken));

  r = await req('/account', { method: 'DELETE', token: deleteToken, body: { password: 'WrongPassword1!' } });
  check('delete account with wrong password rejected', r.status === 401, `status ${r.status}`);

  r = await req('/account', { method: 'DELETE', token: deleteToken, body: {} });
  check('delete account without password rejected', r.status === 400, `status ${r.status}`);

  r = await req('/account', { method: 'DELETE', token: deleteToken, body: { password } });
  check('delete account succeeds', r.status === 200, `status ${r.status} ${r.data?.message}`);

  r = await req('/auth/me', { token: deleteToken });
  check('deleted account token rejected', r.status === 401, `status ${r.status}`);

  r = await req('/orders/mine', { token: finalToken });
  check('main user data intact after other account deletion', r.status === 200 && r.data.orders.length === 2);

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log('Failures:');
    failed.forEach((failure) => console.log(` - ${failure.name}: ${failure.detail}`));
    process.exitCode = 1;
  }
} catch (error) {
  console.error('Smoke test crashed:', error);
  process.exitCode = 1;
}