# Libra — Digital Library

A full-stack digital library application with a React front end, a Node.js/Express API and MongoDB. It includes authentication, book search, reservations/bookings, a shopping cart, orders and account management. Book metadata can be pulled from the Google Books API, with a bundled local catalog fallback when Google is unavailable or rate-limited.

## Features

- **Login and accounts** — registration, login, logout, protected routes, bcrypt password hashing, JWT sessions, password-change token rotation, and account deletion with password confirmation. Deleting an account removes the user's cart, bookings and orders.
- **Book search and details** — Google Books search with pagination and detail lookup, upserted into MongoDB so results can be carted or borrowed. A local catalog search is used automatically when Google returns a quota/network error.
- **Booking system** — borrow a copy for 14 days (configurable), atomic copy-count checks, active/returned/cancelled statuses, due dates, overdue flags, return and cancel actions.
- **Shopping cart and checkout** — add/update/remove items, quantity limits, subtotals, and checkout that snapshots an order and clears the cart. Checkout is a demo: no payment is collected.
- **Account management** — profile name, account summary, password change, and a guarded delete-account flow.
- **Responsive UI** — accessible forms and focus states, loading skeletons, empty/error states, guest redirects back to the intended page, and a warm library-style theme.

## Tech stack

- Front end: React 18, React Router 6, Vite 6, plain CSS
- Back end: Node.js 22, Express 4, Mongoose 8, bcryptjs, jsonwebtoken
- Database: MongoDB (local or Atlas)
- Catalog: Google Books API (`https://www.googleapis.com/books/v1/volumes`)

## Requirements

- Node.js 18+ (tested with Node 22)
- MongoDB 6/7/8 running on `127.0.0.1:27017`, or a MongoDB URI
- Optional: a Google Books API key (see below)

## Run it locally

### 1. Start MongoDB

For example, with a local `mongod`:

```bash
mongod --dbpath /path/to/data --port 27017 --bind_ip 127.0.0.1
```

Or use MongoDB Atlas and set `MONGODB_URI` in the server `.env`.

### 2. Backend

```bash
cd server
npm install
cp .env.example .env
# edit .env: set a long JWT_SECRET, and optionally GOOGLE_BOOKS_API_KEY
npm run seed
npm start
```

The API listens on `http://localhost:5000`. Health check:

```bash
curl http://localhost:5000/health
```

`npm run seed` inserts/updates 14 sample books with 2 copies each and sample prices. It is idempotent for catalog fields but does not reset loans. For a clean catalog, drop the `digital_library` database and run `npm run seed` again.

### 3. Front end (development)

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies the API routes to the backend on port 5000.

### Production-style single service

Build the client once, then start the API server; it serves the built app and the API from one port:

```bash
cd client && npm run build
cd ../server
npm start
```

Open `http://localhost:5000`. This requires `client/dist` to exist (the server serves it when present). In development, use the Vite dev server instead.

## Environment variables

Server (`server/.env`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | API/serving port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/digital_library` | MongoDB connection string |
| `JWT_SECRET` | required | Long random secret; no default |
| `JWT_EXPIRES_IN` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_DAYS` | `30` | Refresh token lifetime |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `GOOGLE_BOOKS_API_KEY` | empty | Optional Google Books API key |
| `GOOGLE_BOOKS_TIMEOUT_MS` | `8000` | Google request timeout |
| `LOAN_DAYS` | `14` | Booking loan period |

The client uses relative API paths in development (Vite proxy). For a separately hosted client, set `VITE_API_URL` to the API origin (for example `http://localhost:5000`) before building; do not include an API prefix.

## Google Books notes

The app calls Google Books for `/books/search` and `/books/:id`, normalizes the response (title, authors, description, cover, ISBN, price, preview link, etc.), and upserts matches into MongoDB. Search results also include copy availability from the local catalog.

Google Books unauthenticated requests are quota-limited. In this environment the API returned HTTP 429, so the app automatically fell back to the bundled catalog and the UI displayed a notice. To use live Google results, set `GOOGLE_BOOKS_API_KEY` in `server/.env` (create a key in Google Cloud and enable the Books API). If Google remains unavailable, searches still return local catalog matches with a warning instead of failing.

The seeded prices are demo values so the cart/checkout flow is usable. When Google returns a price for a book, it replaces the seeded value for that book.

## API overview

All routes are JSON. Session routes accept `Authorization: Bearer *** on access-token routes; `/auth/refresh` and `/auth/logout` use the HttpOnly refresh cookie. Public catalog/search routes are unauthenticated.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Service/database health |
| POST | `/auth/register` | Register `{name,email,password}`; returns `{user,token}` |
| POST | `/auth/login` | Login `{email,password}`; returns `{user,token}` |
| POST | `/auth/refresh` | Rotate the refresh cookie and return a new `{user,token}` |
| POST | `/auth/logout` | Revoke the refresh token and clear the cookie (204) |
| GET | `/auth/me` | Current user |
| GET | `/books/search?q=&page=&maxResults=` | Google Books search, local fallback; returns `results`, `totalItems`, `nextStartIndex`, `source` |
| GET | `/books/catalog?q=&limit=` | Local catalog search/browse |
| GET | `/books/:id` | Book by Mongo id or Google volume id |
| GET | `/cart` | Current cart with line totals and summary |
| POST | `/cart/items` | Add/book increment `{bookId,quantity}` |
| PATCH | `/cart/items/:bookId` | Set quantity (0 removes) |
| DELETE | `/cart/items/:bookId` | Remove one item |
| DELETE | `/cart` | Clear cart |
| POST | `/cart/checkout` | Create an order with `{idempotencyKey}`; replaying the key returns the original order (200) |
| GET | `/bookings/mine` | My bookings with availability/overdue data |
| POST | `/bookings` | Borrow a book `{bookId,note?}` |
| POST | `/bookings/:id/return` | Return an active booking |
| DELETE | `/bookings/:id` | Cancel an active booking |
| GET | `/orders/mine` | My orders |
| GET | `/orders/:id` | One of my orders |
| GET | `/account/profile` | Profile plus counts |
| PATCH | `/account/profile` | Update `{name}` |
| POST | `/account/password` | Change password; returns a fresh token |
| DELETE | `/account` | Delete account with `{password}` |

Example:

```bash
curl -s -X POST http://localhost:5000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com","password":"Password123!"}'
```

Use the returned token as `Authorization: Bearer <token>` on protected requests.

For a full endpoint-by-endpoint reference with request/response shapes and examples, see [API_ENDPOINTS.md](API_ENDPOINTS.md).

## Tests

The server includes a smoke test covering registration/validation, login failure, catalog/search, cart add/update/checkout, idempotent checkout replay, concurrent checkout, order history, booking limits/return/cancel, availability restoration, refresh/logout revocation, profile/password changes, and account deletion.

```bash
# from server/, with the API running and a seeded database
npm run test:smoke
```

`npm run test:google` checks Google response normalization and upsert behavior with a mocked response, using a temporary catalog entry that is cleaned up afterward.

The smoke test creates temporary users and restores the copies it borrows. The seed data is expected to be present. In this environment the Google endpoint was quota-limited, so the search assertions accept the local fallback.

## Project layout

```
digital-library/
├── client/
│   ├── src/
│   │   ├── components/      Layout/nav, BookCard, ProtectedRoute, SafeImg, Spinner
│   │   ├── context/         AuthContext (in-memory access token + refresh cookie)
│   │   ├── pages/           Auth, Home, Search, Book detail, Cart, Bookings, Orders, Account, NotFound
│   │   ├── api.js           Fetch client with refresh/401 handling
│   │   ├── utils/           Formatting, redirect allowlist, URL allowlists
│   │   ├── styles.css
│   │   └── App.jsx
│   └── vite.config.js       Dev proxy API routes → localhost:5000
└── server/
    ├── scripts/smoke-test.mjs
    └── src/
        ├── server.js
        ├── config.js
        ├── middleware/      auth, rate limiting, errors
        ├── models/          User, Book, Booking, CartItem, Order, RefreshToken, CheckoutLock
        ├── routes/          auth, books, cart, bookings, orders, account
        ├── services/        Google Books normalization/upsert/local search
        └── utils/           serialization, validation, token signing, session helpers
```

## Security and production notes

- Passwords are hashed with bcrypt (cost 12). Access tokens are short-lived (default 15m) and kept in memory; refresh tokens are opaque, stored in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie scoped to `/auth`, hashed at rest, rotated on every refresh, and revoked on logout, password change, or account deletion.
- Helmet sets a restrictive CSP (self-hosted scripts/styles, Google book image hosts), HSTS in production, and other security headers. The app is served over HTTPS in production.
- Checkout requires an `idempotencyKey`. Orders store the key and a cart fingerprint under a per-user unique index, and a per-user lock serializes concurrent checkouts. On a MongoDB replica set the order insert and cart clear run in a transaction; on a standalone server the idempotent path still prevents duplicate orders and returns the original order for a retry.
- Set a strong `JWT_SECRET` (no default, fail closed), use a private MongoDB with credentials, and keep dependencies patched (`npm ci` and `npm audit`). The demo checkout has no payment processing; integrate a payment provider and webhooks before accepting real payments.
- The in-memory rate limiter is per API process; use a shared store (Redis) or a gateway limiter when running multiple instances.
- Seed data includes sample prices; do not treat them as live retail prices.

## Troubleshooting

- **MongoDB connection error** — start MongoDB or correct `MONGODB_URI`.
- **Google results show a local-catalog notice** — the API key/quota or network is unavailable; the app falls back to local data. Add a `GOOGLE_BOOKS_API_KEY` or try later.
- **Port already in use** — change `PORT` and the Vite proxy target (or use the built app on the API port).
- **Client cannot reach the API** — confirm the backend is running on port 5000; in production set `VITE_API_URL` and rebuild the client.