# Solara Cove

A responsive resort website with a date-based booking request flow, guest notifications, and an authenticated admin dashboard.

## Requirements

- Node.js `20.19+` or `22.12+`
- MySQL compatible with MySQL 8 (XAMPP's bundled MySQL/MariaDB is suitable)
- A Hostinger plan that supports a persistent Node.js application for production. Static/PHP-only hosting cannot run this Express API.

## Run locally with XAMPP

1. Install Node.js and XAMPP. Start MySQL in the XAMPP Control Panel. Apache is only needed if you want to use phpMyAdmin.
2. Create the database and tables:
   - **phpMyAdmin:** create a database named `solara_cove` with `utf8mb4` collation, select it, then import `database/schema.sql`.
   - **MySQL Workbench:** create and select the `solara_cove` schema, open `database/schema.sql`, and execute it.
3. Install dependencies and create your local environment file:

   ```sh
   npm install
   cp .env.example .env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.
4. In `.env`, set a unique `ADMIN_PASSWORD` of at least 12 characters and a long, random `SESSION_SECRET`. The example assumes XAMPP MySQL is at `127.0.0.1:3306` with user `root` and no password; adjust `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` for your setup.
5. Run the app and Vite in separate terminals:

   ```sh
   npm run server
   npm run dev
   ```

   Open the Vite URL shown in the terminal. The Vite server proxies API and photo requests to Express on port 3001. The admin dashboard is available at `/admin`.

To try the production build locally, run `npm run build` and then `npm start`; open `http://localhost:3001`. `PORT` can override the default server port.

## Deploy to Hostinger

Use a Hostinger Node.js application service or VPS; a static website deployment does not run the API. In the Hostinger panel, configure the app to use this repository's root, a supported Node version, `npm ci` for dependencies, `npm run build` as the build command, and `npm start` as the startup command. The Node process serves both the built React app and `/api`.

Create a MySQL database and user in Hostinger, import `database/schema.sql` into that database, then set the following application environment variables in the hosting panel. Use the exact database name, user, host, port, and password supplied by Hostinger; leave `PORT` to the hosting platform.

- `NODE_ENV=production`
- `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`
- `ADMIN_PASSWORD` (at least 12 characters) and a stable, randomly generated `SESSION_SECRET`
- `UPLOADS_DIR` and `PAYMENT_PROOF_DIR` set to writable, persistent locations if Hostinger supports them

The schema file creates tables in the currently selected database and does not assume permission to create a database. The application performs its required incremental migrations at startup. Do not commit or upload `.env`; configure secrets in the hosting panel. Ensure uploaded files survive application redeploys and include them in backups: villa and journal photos are stored in `UPLOADS_DIR`, while private payment proofs are stored separately in `PAYMENT_PROOF_DIR`. Their paths and the rest of the booking/site data are stored in MySQL. Keep the session secret unchanged between restarts so existing sessions remain valid.

The app is designed for a single server instance because each write persists a complete snapshot to MySQL. Back up the database and both upload directories regularly. A local XAMPP database is for development; production should use a database reachable from the Hostinger app, not a MySQL service exposed from your personal computer.

## Database contents

`database/schema.sql` defines `customers`, `favorite_stays`, `bookings`, `app_notifications`, `reservations`, `website_updates`, `villa_prices`, `villas`, `payment_methods`, `admin_credentials`, and `app_migrations`. Guest passwords and admin credentials are stored as salted hashes. Saved stays are stored in MySQL; anonymous visitor favorites are associated with a signed HTTP-only cookie and merge into the guest account at sign-in. An existing `data/solara.json` file is imported once when the configured database is empty.

## Booking and admin

- Guests can create an account to save contact details and view their requests, or book as a guest without logging in. Check-in is fixed at 1:00 PM and check-out by 11:00 AM; guests select dates only. Booking requests remain pending until an admin approves or declines them.
- Admins can review requests, manage availability and reservations, edit villa/date details, manage journal posts and villas, and configure bank/e-wallet payment methods. The shared admin account uses the password set in `ADMIN_PASSWORD`.
- Villas and journal posts support up to 10 uploaded JPG, PNG, or WebP photos (5 MB each), with selectable thumbnails and guest-facing galleries. Payment proof images are private and viewable only by admins. Payments are verified manually; there is no payment-gateway integration.
- Guests can save favorite stays, which are persisted in the configured MySQL-compatible database. Calendar colors indicate available, admin-reserved, booked, and pending dates. Prices and totals are displayed in Philippine pesos.
- Configure at least one payment method before guests submit bookings. Admins must include a reason when declining/cancelling or changing a booking; signed-in guests can see admin feedback in their booking history and in-app notifications.

## Guest notifications

The in-app inbox stores admin alerts for new booking requests and guest alerts for resort posts, new villas, and booking decisions/changes. Signed-in guests receive inbox notifications; guests without accounts do not. The notification bell refreshes while the page is open. Admin/customer sessions use HTTP-only cookies and expire after 12 hours.

Optional delivery channels for booking approvals/declines:

- **Email:** configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, optional `SMTP_USER`/`SMTP_PASSWORD`, `NOTIFICATION_EMAIL`, and optionally `NOTIFICATION_FROM`.
- **SMS:** configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER`. Guest phone numbers must be internationally formatted and reachable by Twilio.
