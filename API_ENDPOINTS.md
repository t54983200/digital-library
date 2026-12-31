# Libra API Reference

Base URL (local development): `http://localhost:5000`
The same API is served by the production/single-port setup on `http://localhost:5000`.

All requests and responses use JSON (`Content-Type: application/json`).
Protected routes require an `Authorization: Bearer <JWT>` header. Public routes are marked below.

There are 24 endpoints:

| # | Method | Path | Auth | Purpose |
| --- | --- | --- | --- | --- |
| 1 | GET | `/health` | No | Check service and database health |
| 2 | POST | `/auth/register` | No | Create a user account and return a token |
| 3 | POST | `/auth/login` | No | Log in and return a token |
| 4 | POST | `/auth/logout` | No | Endpoint for client-side logout (returns 204) |
| 5 | GET | `/auth/me` | Yes | Get the current user's profile |
| 6 | GET | `/books/catalog` | No | Browse/search the local MongoDB catalog |
| 7 | GET | `/books/search` | No | Search Google Books with a local catalog fallback |
| 8 | GET | `/books/:id` | No | Get a book by Mongo id or Google Books volume id |
| 9 | GET | `/cart` | Yes | Get the current user's cart and totals |
| 10 | POST | `/cart/items` | Yes | Add a book or increment its quantity |
| 11 | PATCH | `/cart/items/:bookId` | Yes | Set a cart item quantity (0 removes it) |
| 12 | DELETE | `/cart/items/:bookId` | Yes | Remove one book from the cart |
| 13 | DELETE | `/cart` | Yes | Clear the entire cart |
| 14 | POST | `/cart/checkout` | Yes | Create an order from the cart and clear it |
| 15 | GET | `/bookings/mine` | Yes | List the current user's bookings |
| 16 | POST | `/bookings` | Yes | Borrow a copy (create a booking) |
| 17 | POST | `/bookings/:id/return` | Yes | Return a borrowed book |
| 18 | DELETE | `/bookings/:id` | Yes | Cancel an active booking |
| 19 | GET | `/orders/mine` | Yes | List the current user's orders |
| 20 | GET | `/orders/:id` | Yes | Get one of the current user's orders |
| 21 | GET | `/account/profile` | Yes | Get profile plus account counts |
| 22 | PATCH | `/account/profile` | Yes | Update the account display name |
| 23 | POST | `/account/password` | Yes | Change password and receive a fresh token |
| 24 | DELETE | `/account` | Yes | Delete the account and related data |

## Common conventions

### Authentication

- `POST /auth/register` and `POST /auth/login` return:
  ```json
  { "user": { "id": "...", "name": "...", "email": "...", "role": "user", "memberSince": "..." }, "token": "JWT" }
  ```
- Send the token on protected requests:
  ```http
  Authorization: Bearer <token>
  ```
- Tokens expire according to `JWT_EXPIRES_IN` (default `7d`). Changing the password increments the token version and returns a fresh token; older tokens are rejected.
- A missing, malformed, expired, or unknown-user token returns `401`.
- `POST /auth/logout` does not require a valid token. It returns `204 No Content`; the client is expected to delete the token locally.

### Error format

Errors return a JSON object with a `message` field:

```json
{ "message": "The requested resource was not found." }
```

Common status codes:

| Status | Meaning |
| --- | --- |
| 400 | Validation error or invalid input |
| 401 | Missing/invalid/expired authentication |
| 404 | Resource not found (or not owned by the user) |
| 409 | Conflict, such as duplicate email or unavailable copies |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |

### Rate limits

Rate limiting is per IP address and path, stored in memory per server process:

- `POST /auth/register`: 20 requests per hour per IP.
- `POST /auth/login`: 12 requests per 15 minutes per IP.

Exceeding a limit returns `429`. Restarting the server clears the counters. In a multi-instance deployment, use a shared store or a gateway-level limiter.

### Pagination and listing

- `GET /books/search` accepts `page` (1-based) and `maxResults` (1–40, default 24). It returns `nextStartIndex` for Google results; the local fallback sets `nextStartIndex` to `null`.
- `GET /books/catalog` accepts `limit` (1–50, default 12); it is a bounded listing/search, not cursor pagination.
- Cart, bookings, orders, and account counts return the current user's full records (appropriate for a small single-user library scope).

### IDs and book availability

- Book `id` is the MongoDB ObjectId. Book `googleBookId` is the Google Books volume id.
- `GET /books/:id` accepts either form. It checks MongoDB first, then tries Google Books by volume id.
- `availableCopies = max(0, totalCopies - loansOut)`.
- Borrowing increments `loansOut` atomically when a copy is available; returning or cancelling decrements it.
- Cart/order totals use the prices at the time of the request. Seeded demo prices are USD.

### Currency and checkout

- The bundled catalog and seed prices use USD.
- Checkout snapshots book titles, authors, covers, unit prices, and quantities into the order, so later catalog changes do not alter existing orders.
- Checkout is a demo: no payment is collected. Orders are created with status `confirmed` and zero shipping fee.
- The order uses the first line item's currency for the order total. If you integrate multi-currency catalogs, normalize currencies before checkout in production.

## Endpoints

### Health

#### GET /health

Checks whether the API and MongoDB connection are ready.

- Auth: none
- Success `200`:
  ```json
  { "status": "ok", "database": "digital_library", "uptimeSeconds": 123 }
  ```
- If MongoDB is not connected, returns `503` with `status: "degraded"`.

---

### Authentication

All routes in this group are mounted under `/auth`.

#### POST /auth/register

Creates a new user account.

- Auth: none
- Request body:
  ```json
  {
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "password": "Password123!"
  }
  ```
- Validation: `name` 2–80 characters after trimming; `email` must be a valid address (stored lowercased); `password` must be 8–72 bytes.
- Responses:
  - `201` — `{ user, token }`
  - `400` — invalid/missing fields
  - `409` — email already registered
  - `429` — registration rate limit exceeded

#### POST /auth/login

Authenticates with email and password.

- Auth: none
- Request body:
  ```json
  { "email": "ada@example.com", "password": "Password123!" }
  ```
- Note: the same password length/byte validation is applied, so a password shorter than 8 characters returns `400` rather than `401`.
- Responses:
  - `200` — `{ user, token }`
  - `400` — invalid/missing fields
  - `401` — invalid email or password
  - `429` — login rate limit exceeded

#### POST /auth/logout

Session logout endpoint. Because JWTs are stateless, this returns success and the client removes the token; the token remains technically valid until expiry unless the password/account changes (which rotate the token version).

- Auth: none (the client sends the token if available)
- Success: `204 No Content` with an empty body

#### GET /auth/me

Returns the authenticated user's public profile.

- Auth: yes
- Success `200`: `{ user }`
- Errors: `401` for missing/invalid/expired/revoked session

---

### Catalog and book details

All routes in this group are public.

#### GET /books/catalog

Browse or search the local MongoDB catalog. This is also the fallback used when Google Books is unavailable.

- Auth: none
- Query parameters:
  - `q` — optional text to match against title, authors, ISBN, or description
  - `limit` — 1–50, default 12
- Success `200`:
  ```json
  {
    "results": ["Book"],
    "totalItems": 12,
    "source": "local"
  }
  ```
- `totalItems` is the number of results returned after the limit.
- With no `q`, returns books sorted by title.

#### GET /books/search

Search Google Books, upsert matching books into MongoDB, and return availability. If Google fails (quota, HTTP error, network, or timeout), it falls back to the local catalog and returns HTTP 200 with a warning rather than failing the request.

- Auth: none
- Query parameters:
  - `q` — required search term (title, author, ISBN, keyword)
  - `page` — 1-based page, default 1
  - `maxResults` — 1–40, default 24
- Success `200` (Google):
  ```json
  {
    "results": ["Book"],
    "totalItems": 1234,
    "nextStartIndex": 24,
    "source": "google",
    "query": "dune"
  }
  ```
- Success `200` (local fallback):
  ```json
  {
    "results": ["Book"],
    "totalItems": 3,
    "nextStartIndex": null,
    "source": "local",
    "query": "dune",
    "warning": "Google Books is rate-limited right now, so showing matches from the local catalog."
  }
  ```
- Errors: `400` when `q` is missing/empty.

#### GET /books/:id

Returns one book. `:id` can be a MongoDB ObjectId or a Google Books volume id.

- Auth: none
- Success `200`: `{ "book": "Book" }`
- Errors: `404` if the id is not local and Google Books does not return it.

---

### Cart

All routes in this group are mounted under `/cart` and require authentication.

#### GET /cart

Returns the current user's cart with populated book data and totals.

- Auth: yes
- Success `200`:
  ```json
  {
    "items": [
      {
        "id": "cart-item-id",
        "bookId": "book-id",
        "quantity": 2,
        "addedAt": "2026-12-30T13:00:00.000Z",
        "book": "Book",
        "lineTotal": 19.98
      }
    ],
    "itemCount": 2,
    "subtotal": 19.98,
    "shippingFee": 0,
    "total": 19.98,
    "currency": "USD"
  }
  ```

#### POST /cart/items

Adds a book to the cart. If the book is already present, the quantity is incremented (capped at 10).

- Auth: yes
- Request body:
  ```json
  { "bookId": "book-id", "quantity": 1 }
  ```
  `quantity` defaults to 1 and must be an integer 1–10.
- Success `200` — the full updated cart (same shape as `GET /cart`)
- Errors: `400` invalid book id/quantity, `404` book not found, `401` unauthenticated

#### PATCH /cart/items/:bookId

Sets the quantity of one cart item. Sending `quantity: 0` removes the item.

- Auth: yes
- Path parameter: `bookId` — MongoDB book id
- Request body:
  ```json
  { "quantity": 2 }
  ```
  Valid range is 0–10.
- Success `200` — the full updated cart
- Errors: `400` invalid id/quantity, `404` item is not in the cart, `401` unauthenticated

#### DELETE /cart/items/:bookId

Removes one book from the cart.

- Auth: yes
- Path parameter: `bookId`
- Success `200` — the full updated cart
- Errors: `400` invalid book id, `401` unauthenticated

#### DELETE /cart

Clears the entire cart.

- Auth: yes
- Success `200` — an empty cart object with zero totals

#### POST /cart/checkout

Creates an order from the current cart and clears the cart. It snapshots book data into the order.

- Auth: yes
- Request body: none
- Success `201`:
  ```json
  {
    "order": "Order",
    "cart": "empty cart"
  }
  ```
- Errors: `400` if the cart is empty, `401` unauthenticated

---

### Bookings

All routes in this group are mounted under `/bookings` and require authentication.

A booking is a 14-day loan by default (`LOAN_DAYS` environment variable).

#### GET /bookings/mine

Returns the current user's bookings, newest first, with book details and computed overdue/days-left fields.

- Auth: yes
- Success `200`:
  ```json
  {
    "bookings": [
      {
        "id": "booking-id",
        "bookId": "book-id",
        "title": "Dune",
        "authors": ["Frank Herbert"],
        "coverImageUrl": "...",
        "status": "active",
        "requestDate": "...",
        "dueDate": "...",
        "returnedAt": null,
        "note": "",
        "isOverdue": false,
        "daysLeft": 14,
        "book": "Book"
      }
    ]
  }
  ```

#### POST /bookings

Borrows a copy of a book. Creates an active booking and increments the book's `loansOut` if a copy is available.

- Auth: yes
- Request body:
  ```json
  {
    "bookId": "book-id",
    "note": "Optional pickup/reading note"
  }
  ```
  `note` is optional and limited to 300 characters.
- Success `201`:
  ```json
  {
    "booking": "Booking",
    "book": "Book"
  }
  ```
- Errors:
  - `400` invalid book id or note
  - `404` book not found
  - `409` all copies are currently on loan
  - `401` unauthenticated

#### POST /bookings/:id/return

Marks an active booking as returned, sets `returnedAt`, and decrements the book's `loansOut`.

- Auth: yes
- Path parameter: `id` — booking id
- Success `200`: `{ "booking": "Booking" }`
- Errors: `400` invalid booking id, `404` booking not found/not owned by the user, `409` booking is not active, `401` unauthenticated

#### DELETE /bookings/:id

Cancels an active booking and decrements the book's `loansOut`.

- Auth: yes
- Path parameter: `id` — booking id
- Success `200`: `{ "booking": "Booking" }` with status `cancelled`
- Errors: `400` invalid booking id, `404` booking not found/not owned by the user, `409` booking is not active, `401` unauthenticated

---

### Orders

All routes in this group are mounted under `/orders` and require authentication.

#### GET /orders/mine

Returns the current user's orders, newest first.

- Auth: yes
- Success `200`: `{ "orders": ["Order"] }`

#### GET /orders/:id

Returns one order belonging to the current user.

- Auth: yes
- Path parameter: `id` — order id
- Success `200`: `{ "order": "Order" }`
- Errors: `400` invalid order id, `404` order not found/not owned by the user, `401` unauthenticated

---

### Account

All routes in this group are mounted under `/account` and require authentication.

#### GET /account/profile

Returns the current user's public profile and account counts.

- Auth: yes
- Success `200`:
  ```json
  {
    "user": "User",
    "summary": {
      "activeBookings": 1,
      "orders": 2,
      "cartItems": 3
    }
  }
  ```

#### PATCH /account/profile

Updates the account display name.

- Auth: yes
- Request body:
  ```json
  { "name": "Ada Lovelace" }
  ```
  Name must be 2–80 characters after trimming.
- Success `200`: `{ "user": "User" }`
- Errors: `400` invalid name, `401` unauthenticated

#### POST /account/password

Changes the password. On success, increments the token version and returns a fresh token so the current session stays logged in.

- Auth: yes
- Request body:
  ```json
  {
    "currentPassword": "OldPassword123!",
    "newPassword": "NewPassword456!"
  }
  ```
  New password must be 8–72 bytes and must differ from the current password.
- Success `200`:
  ```json
  {
    "message": "Password updated successfully.",
    "token": "new-JWT",
    "user": "User"
  }
  ```
- Errors: `400` invalid/missing fields or reused password, `401` current password incorrect or session invalid, `401` unauthenticated

#### DELETE /account

Deletes the account and the user's cart, bookings, and orders. Requires the current password.

- Auth: yes
- Request body:
  ```json
  { "password": "CurrentPassword123!" }
  ```
- Success `200`:
  ```json
  { "message": "Account and all related data deleted." }
  ```
- Errors: `400` missing password, `401` incorrect password or invalid session, `401` unauthenticated

---

## Common data shapes

### User

```json
{
  "id": "mongo-object-id",
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "role": "user",
  "memberSince": "2026-12-30T13:00:00.000Z"
}
```

### Book

```json
{
  "id": "mongo-object-id",
  "googleBookId": "google-volume-id",
  "title": "Dune",
  "authors": ["Frank Herbert"],
  "description": "Description text",
  "categories": ["Science Fiction"],
  "publisher": "Ace",
  "publishedDate": "1965",
  "pageCount": 688,
  "coverImageUrl": "https://...",
  "previewLink": "https://...",
  "infoLink": "https://...",
  "isbn": "9780441013593",
  "language": "en",
  "priceAmount": 14.99,
  "priceCurrency": "USD",
  "priceAvailable": true,
  "saleAvailability": "InStock",
  "averageRating": 4.5,
  "ratingsCount": 1200,
  "totalCopies": 2,
  "loansOut": 0,
  "availableCopies": 2,
  "source": "seed"
}
```

`availableCopies` is computed as `max(0, totalCopies - loansOut)`.

### Booking

```json
{
  "id": "booking-id",
  "bookId": "book-id",
  "title": "Dune",
  "authors": ["Frank Herbert"],
  "coverImageUrl": "https://...",
  "status": "active",
  "requestDate": "2026-12-30T13:00:00.000Z",
  "dueDate": "2027-01-13T13:00:00.000Z",
  "returnedAt": null,
  "note": "",
  "isOverdue": false,
  "daysLeft": 14,
  "book": "Book"
}
```

### Cart item and cart summary

Cart item:

```json
{
  "id": "cart-item-id",
  "bookId": "book-id",
  "quantity": 2,
  "addedAt": "2026-12-30T13:00:00.000Z",
  "book": "Book",
  "lineTotal": 29.98
}
```

Cart summary includes `items`, `itemCount`, `subtotal`, `shippingFee`, `total`, and `currency`.

### Order

```json
{
  "id": "order-id",
  "orderNumber": "ORD-MYA5HTF2-ACE21E",
  "status": "confirmed",
  "subtotal": 19.98,
  "shippingFee": 0,
  "total": 19.98,
  "currency": "USD",
  "placedAt": "2026-12-30T13:00:00.000Z",
  "items": [
    {
      "id": null,
      "bookId": "book-id",
      "title": "The Great Gatsby",
      "authors": ["F. Scott Fitzgerald"],
      "coverImageUrl": "",
      "unitPrice": 9.99,
      "currency": "USD",
      "quantity": 2,
      "lineTotal": 19.98
    }
  ]
}
```

## Minimal example flow

```bash
BASE=http://localhost:5000

# 1. Register (save the token)
REGISTER=$(curl -s -X POST "$BASE/auth/register" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com","password":"Password123!"}')

TOKEN=$(echo "$REGISTER" | node -pe "JSON.parse(require('fs').readFileSync(0)).token")

# 2. Search (public; falls back to the local catalog if needed)
curl -s "$BASE/books/search?q=dune"

# 3. Add a book to the cart (use an id from the search result)
curl -s -X POST "$BASE/cart/items" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"bookId":"BOOK_ID","quantity":1}'

# 4. Checkout
curl -s -X POST "$BASE/cart/checkout" \
  -H "Authorization: Bearer $TOKEN"

# 5. Borrow a copy
curl -s -X POST "$BASE/bookings" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"bookId":"BOOK_ID"}'

# 6. Return it (use the booking id from step 5)
curl -s -X POST "$BASE/bookings/BOOKING_ID/return" \
  -H "Authorization: Bearer $TOKEN"
```

## Implementation notes

- Google Books failures on `/books/search` are non-fatal: the API returns local catalog results with `source: "local"` and a `warning`.
- `/books/:id` tries MongoDB first, then Google Books by volume id.
- Borrow/return/cancel operations keep `loansOut` consistent; borrowing an unavailable book returns `409`.
- Cart and booking/order endpoints scope every query to `req.user._id`, so a user cannot access another user's cart, bookings, orders, or account data through these routes.
- Account deletion removes the user's cart, bookings, and orders in addition to the user document.
- The checkout flow has no payment integration; it is an order-creation/demo flow.