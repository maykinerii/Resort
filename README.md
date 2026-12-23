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

For local development, run `npm run server` and `npm run dev` in separate terminals. Open the Vite URL to view the Palawan-inspired resort site. Guests can create an account or book without signing in. The separate admin dashboard is at `/admin`. The Vite development server proxies `/api` requests and uploaded images to the API server at `localhost:3001`. For production, build the site and run `npm start`; configure the same environment variables in the server environment.

## Vercel deployment

Use Vercel's Vite preset, the repository root, `npm run build`, and `dist` as the output directory. Vercel serves the Vite frontend and routes `/api/*` through `vercel.json` to the shared `api/index.js` Express handler. Initialize a reachable external MySQL database with `database/schema.sql`, then set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`, `ADMIN_PASSWORD`, and a stable, long random `SESSION_SECRET` in the Vercel project environment. API requests return a JSON 503 response when persistent MySQL or the stable session secret is missing; Vercel's function filesystem is not a persistent data store.

Villa photo uploads currently require local disk storage and are disabled on Vercel until an external object-storage service is connected. The API also rewrites its complete data snapshot per transaction and is designed for a single server instance; use a persistent single-instance backend or refactor writes for serverless concurrency before relying on high-traffic Vercel functions.

## Booking and admin

- Guests can create an account to save contact details and view their requests, or book as a guest with no login. Check-in is fixed at 1:00 PM and check-out by 11:00 AM; guests select dates only. A booking occupies the nights from check-in through the night before check-out, so another check-in can start on the checkout date from 1:00 PM when no other stay blocks it. Signed-in guest names appear in the navbar with their role, and guests can update their name, email, and phone number from their account. Either way, booking requests stay pending until an admin approves or declines them.
- Guest and admin sign in through the same role-selecting screen in the guest account dialog or at `/admin`. A verified admin sign-in opens the dashboard directly; the dashboard link for an already signed-in admin opens in a new tab. Their credentials, server endpoints, and sessions remain separate, and signing out of the admin dashboard returns to the resort home page.
- Admin access uses one shared password-only account, displayed as “Resort Admin (Admin)”; it does not have individual profile details.
- The resort navbar shows signed-in identities and roles. Admins can review requests (the Pending filter is selected by default), see approved booking estimates and per-villa summaries in a pie chart, and manage availability in one calendar form that switches between blocking dates and creating an approved direct booking. Admins can also change the villa or dates for pending/approved bookings using the selected villa’s availability calendar, or cancel them; cancelled bookings remain in the admin history but release their dates. The booking being edited is excluded from that availability view, since its old dates will be released if the edit is saved. Guests must contact the resort for booking changes. All date changes are checked against other bookings and reservations. Admins can release date blocks, publish/edit/remove journal updates, and add/edit/remove villas. Journal updates support up to 10 uploaded JPG, PNG, or WebP photos (5 MB each), with a selectable card thumbnail and a photo gallery in the update details. Villas support up to 10 JPG, PNG, or WebP photos (5 MB each); admins can select the card thumbnail, and guests can browse the gallery in villa details. Villa name and nightly rate are required; the description and badge are optional.
- Admins can add, edit, and delete bank/e-wallet payment methods with QR images and account details. Configure at least one method before guest booking can be submitted. Guests transfer the full displayed booking estimate, then submit the transaction reference and a JPG, PNG, or WebP payment-proof screenshot (up to 5 MB). Proof images are kept outside the public uploads folder and are viewable only by admins. The resort verifies the transfer while reviewing the request; this is manual QR payment, not a payment-gateway integration.
- Select a villa or journal post on the resort site to open its details. Admins can add optional details to each journal update. Missing or unavailable photos use a bundled local fallback image.
- Guests can save favorite stays on their device and filter the villa collection to saved stays.
- Calendar colors: blue is available, orange is reserved by the admin, green is booked, and yellow is awaiting approval.
- Default nightly rates are ₱2,000 for Garden Hideaway, ₱5,000 for Ocean House, and ₱10,000 for The Palm Residence. Admins can update rates in the dashboard; prices, booking estimates, payment methods, and submitted payment references are stored persistently. Totals are displayed in Philippine pesos.
- With MySQL configured, booking requests, submitted payment references, payment methods, guest accounts, salted customer and admin credential hashes, reservations, website announcements, villa details, nightly prices, booking remarks, and in-app notifications are stored in the `solara_cove` database. Passwords are never stored as plaintext. The old `data/solara.json` store is imported once when the configured database is empty.
- The Codespace database can be stopped with `docker compose stop mysql` and restarted with `docker compose start mysql`. Do not run `docker compose down -v` unless you intend to delete the database volume.
- For local MySQL using `caching_sha2_password` without TLS, `MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL=true` is enabled for the loopback connection only. Use TLS for remote MySQL connections instead. When MySQL settings are absent, local development continues to use `data/solara.json`.
- Back up the MySQL database regularly. The application currently runs as a single server instance.

## Guest notifications

Notifications are sent when an admin approves or declines a booking. Configure either or both delivery channels:

- Email: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, optional `SMTP_USER`/`SMTP_PASSWORD`, `NOTIFICATION_EMAIL`, and optionally `NOTIFICATION_FROM`.
- SMS: set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER`. Guests should enter an internationally formatted phone number that Twilio can reach.

The admin dashboard shows which notification channels are configured and reports whether each notification was sent. Configure `ADMIN_PASSWORD` and a long random `SESSION_SECRET` before deployment; admin sessions are stored in an HTTP-only cookie and expire after 12 hours.

The web app also has a persistent notification inbox, separate from email/SMS delivery. Admins receive in-app alerts for guest booking requests. Signed-in guests receive alerts for new resort posts, new villas, and booking approvals, declines, cancellations, and villa/date changes; guests without accounts do not have an in-app inbox. Admins must add a reason when declining or cancelling a booking or changing its villa/dates. That note appears in the account guest’s notification and booking history. The notification bell refreshes automatically while the page is open.
