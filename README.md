# Solara Cove

A responsive resort website with a date-based booking request flow and an authenticated admin dashboard.

## Run locally

```sh
npm install
cp .env.example .env
```

Set unique values for `ADMIN_PASSWORD`, `SESSION_SECRET`, `MYSQL_PASSWORD`, and `MYSQL_ROOT_PASSWORD` in `.env`. The Codespace database uses port 3307 to avoid colliding with other MySQL services. Start it and wait for its health check:

```sh
docker compose up -d --wait mysql
```

The first start creates the `solara_cove` database and its tables from `database/schema.sql`. MySQL data is kept in a named Docker volume across restarts. Then run the API and Vite in separate terminals:

```sh
npm run server
npm run dev
```

Open the Vite URL to view the Palawan-inspired resort site. Guests can create an account or book without signing in. The separate admin dashboard is at `/admin`. The Vite development server proxies `/api` requests to `localhost:3001`. For production, build the site and run `npm start`; configure the same environment variables in the server environment.

## Booking and admin

- Guests can create an account to save contact details and view their requests, or book as a guest with no login. Either way, they provide their name, email, and phone number; requests stay pending until an admin approves or declines them.
- Admins can sign in at `/admin` to review requests, reserve dates, release their own reserved dates, publish/edit/remove journal updates, and add/edit/remove villas with their descriptions, photos, and nightly prices.
- Calendar colors: blue is available, orange is reserved by the admin, green is booked, and yellow is awaiting approval.
- Default nightly rates are ₱2,000 for Garden Hideaway, ₱5,000 for Ocean House, and ₱10,000 for The Palm Residence. Admins can update rates in the dashboard; prices and booking estimates are stored persistently. Estimated totals are displayed in Philippine pesos; there is no online payment or checkout.
- With MySQL configured, booking requests, guest accounts, salted customer and admin credential hashes, reservations, website announcements, villa details, and nightly prices are stored in the `solara_cove` database. Passwords are never stored as plaintext. The old `data/solara.json` store is imported once when the configured database is empty.
- The Codespace database can be stopped with `docker compose stop mysql` and restarted with `docker compose start mysql`. Do not run `docker compose down -v` unless you intend to delete the database volume.
- For local MySQL using `caching_sha2_password` without TLS, `MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL=true` is enabled for the loopback connection only. Use TLS for remote MySQL connections instead. When MySQL settings are absent, local development continues to use `data/solara.json`.
- Back up the MySQL database regularly. The application currently runs as a single server instance.

## Guest notifications

Notifications are sent when an admin approves or declines a booking. Configure either or both delivery channels:

- Email: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, optional `SMTP_USER`/`SMTP_PASSWORD`, `NOTIFICATION_EMAIL`, and optionally `NOTIFICATION_FROM`.
- SMS: set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER`. Guests should enter an internationally formatted phone number that Twilio can reach.

The admin dashboard shows which notification channels are configured and reports whether each notification was sent. Configure `ADMIN_PASSWORD` and a long random `SESSION_SECRET` before deployment; admin sessions are stored in an HTTP-only cookie and expire after 12 hours.
