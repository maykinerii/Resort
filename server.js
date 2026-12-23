import express from 'express';
import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';
import twilio from 'twilio';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const __filename = fileURLToPath(import.meta.url);
const envFile = path.join(__dirname, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const app = express();
const port = Number(process.env.PORT || 3001);
const dataFile = path.resolve(__dirname, process.env.DATA_FILE || './data/solara.json');
const uploadsDirectory = path.resolve(__dirname, process.env.UPLOADS_DIR || './uploads');
const paymentProofDirectory = path.resolve(
  __dirname,
  process.env.PAYMENT_PROOF_DIR || path.join(path.dirname(dataFile), 'payment-proofs'),
);
const mysqlSettings = {
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE,
};
if (!mysqlSettings.host || !mysqlSettings.user || !mysqlSettings.database ||
    process.env.MYSQL_PASSWORD === undefined ||
    !Number.isInteger(mysqlSettings.port) || mysqlSettings.port < 1 || mysqlSettings.port > 65535) {
  throw new Error('MySQL is required. Set MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, and MYSQL_DATABASE; MYSQL_PORT defaults to 3306.');
}
const databasePool = mysql.createPool({
  ...mysqlSettings,
  waitForConnections: true,
  connectionLimit: 5,
  dateStrings: true,
});
const defaultVillas = [
  {
    id: 'garden-hideaway',
    name: 'Garden Hideaway',
    detail: 'A tucked-away garden suite for two',
    nightlyRatePhp: 2000,
    image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=85',
    tag: 'A little more private',
  },
  {
    id: 'ocean-house',
    name: 'Ocean House',
    detail: 'Wake up to the water, right outside',
    nightlyRatePhp: 5000,
    image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=85',
    tag: 'Our most-loved stay',
  },
  {
    id: 'palm-residence',
    name: 'The Palm Residence',
    detail: 'Room for everyone, with room to spare',
    nightlyRatePhp: 10000,
    image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=85',
    tag: 'A little extra room',
  },
];
const sessionSecret = process.env.SESSION_SECRET || (
  process.env.NODE_ENV === 'production' ? '' : randomBytes(32).toString('hex')
);
if (!sessionSecret) throw new Error('SESSION_SECRET must be set when NODE_ENV=production.');
const adminPassword = process.env.ADMIN_PASSWORD;
let adminPasswordSalt = Buffer.from('solara-cove-admin-v1');
let adminPasswordHash = adminPassword && adminPassword.length >= 12 ? scryptSync(adminPassword, adminPasswordSalt, 64) : null;
const emailConfigured = Boolean(process.env.SMTP_HOST && process.env.NOTIFICATION_EMAIL);
const smsConfigured = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER);
const mailer = emailConfigured ? nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === 'true',
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
}) : null;
const smsClient = smsConfigured ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN) : null;
const loginAttempts = new Map();
const revokedSessions = new Map();
const adminCookieName = 'solara_admin';
const customerCookieName = 'solara_customer';
const favoritesCookieName = 'solara_favorites';
const cookieLifetime = 12 * 60 * 60 * 1000;
const favoritesCookieLifetime = 365 * 24 * 60 * 60 * 1000;
const checkinTime = '1:00 PM';
const checkoutTime = '11:00 AM';
const initialUpdates = [
  {
    id: '1',
    category: 'A little island news',
    title: 'The island is at its loveliest right now',
    details: 'The sea is calm, the days are warm, and the cove is ready for a slower kind of escape.',
    date: 'December 12, 2026',
    image: 'https://images.unsplash.com/photo-1510414842594-a61c69b5ae57?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: '2',
    category: 'From our kitchen',
    title: 'A merienda by the shore',
    details: 'Join us for a relaxed afternoon of local snacks and something refreshing, served just steps from the water.',
    date: 'November 28, 2026',
    image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: '3',
    category: 'Good to know',
    title: 'A slower morning, the island way',
    details: 'Leave room in the morning for a long breakfast, a quiet swim, and whatever the island brings next.',
    date: 'November 04, 2026',
    image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85',
  },
];

function readStore() {
  if (!existsSync(dataFile)) {
    return {
      updates: initialUpdates,
      bookings: [],
      reservations: [],
      customers: [],
      villas: structuredClone(defaultVillas),
      paymentMethods: [],
      notifications: [],
    };
  }
  const parsed = JSON.parse(readFileSync(dataFile, 'utf8'));
  if (!parsed || !Array.isArray(parsed.updates) || !Array.isArray(parsed.bookings) || !Array.isArray(parsed.reservations)) {
    throw new Error(`Invalid data store format: ${dataFile}`);
  }
  if (!Array.isArray(parsed.customers)) parsed.customers = [];
  if (!Array.isArray(parsed.paymentMethods)) parsed.paymentMethods = [];
  if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
  for (const update of parsed.updates) {
    if (!Array.isArray(update.images)) update.images = update.image ? [update.image] : [];
  }
  if (!Array.isArray(parsed.villas)) {
    parsed.villas = defaultVillas.map((villa) => ({
      ...villa,
      nightlyRatePhp: Number.isSafeInteger(parsed.stayRatesPhp?.[villa.name]) && parsed.stayRatesPhp[villa.name] > 0
        ? parsed.stayRatesPhp[villa.name]
        : villa.nightlyRatePhp,
    }));
  }
  for (const villa of parsed.villas) {
    if (!Array.isArray(villa.images)) villa.images = villa.image ? [villa.image] : [];
    else if (villa.image && !villa.images.includes(villa.image)) villa.images.unshift(villa.image);
    if (!villa.image && villa.images[0]) villa.image = villa.images[0];
  }
  for (const booking of parsed.bookings) {
    if (typeof booking.adminNote !== 'string') booking.adminNote = '';
    const villa = parsed.villas.find((item) => item.name === booking?.stay);
    if (booking && typeof booking === 'object' && !Number.isFinite(booking.estimatedTotalPhp) && villa &&
        validDate(booking.checkin) && validDate(booking.checkout) && dateNights(booking.checkin, booking.checkout) > 0) {
      booking.nightlyRatePhp = villa.nightlyRatePhp;
      booking.estimatedTotalPhp = dateNights(booking.checkin, booking.checkout) * villa.nightlyRatePhp;
    }
  }
  return parsed;
}

let store = readStore();

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function dateNights(checkin, checkout) {
  return (Date.parse(`${checkout}T00:00:00Z`) - Date.parse(`${checkin}T00:00:00Z`)) / 86400000;
}

function overlaps(firstStart, firstEnd, secondStart, secondEnd) {
  return firstStart < secondEnd && secondStart < firstEnd;
}

function hasConflict(targetStore, stay, checkin, checkout, ignoredId) {
  const activeBookings = targetStore.bookings.filter((booking) =>
    booking.id !== ignoredId && booking.stay === stay &&
    !['rejected', 'cancelled'].includes(booking.status));
  const adminReservations = targetStore.reservations.filter((reservation) =>
    reservation.id !== ignoredId && reservation.stay === stay);
  return [...activeBookings, ...adminReservations].some((item) =>
    overlaps(checkin, checkout, item.checkin, item.checkout));
}

function mysqlDateTime(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid database timestamp.');
  return date.toISOString().slice(0, 23).replace('T', ' ');
}

function isoDateTime(value) {
  if (value instanceof Date) return value.toISOString();
  return `${String(value).replace(' ', 'T')}Z`;
}

async function persistSnapshotToDatabase(snapshot, existingConnection = null) {
  const connection = existingConnection || await databasePool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('DELETE FROM app_notifications');
    await connection.query('DELETE FROM bookings');
    await connection.query('DELETE FROM reservations');
    await connection.query('DELETE FROM website_updates');
    await connection.query('DELETE FROM customers');
    await connection.query('DELETE FROM payment_methods');
    await connection.query('DELETE FROM villa_prices');
    await connection.query('DELETE FROM villas');

    for (const customer of snapshot.customers) {
      await connection.execute(
        `INSERT INTO customers (id, name, email, phone, password_salt, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          customer.id, customer.name, customer.email, customer.phone,
          Buffer.from(customer.passwordSalt, 'hex'), Buffer.from(customer.passwordHash, 'hex'),
          mysqlDateTime(customer.createdAt),
        ],
      );
    }
    for (const [position, update] of snapshot.updates.entries()) {
      await connection.execute(
        `INSERT INTO website_updates (id, category, title, details, published_date, image, images_json, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [update.id, update.category || '', update.title, update.details || '', update.date, update.image,
          JSON.stringify(update.images || (update.image ? [update.image] : [])), position],
      );
    }
    for (const [position, villa] of snapshot.villas.entries()) {
      await connection.execute(
        `INSERT INTO villas (id, name, detail, nightly_rate_php, image, images_json, tag, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [villa.id, villa.name, villa.detail, villa.nightlyRatePhp, villa.image,
          JSON.stringify(villa.images || (villa.image ? [villa.image] : [])), villa.tag, position],
      );
      await connection.execute(
        'INSERT INTO villa_prices (stay, nightly_rate_php) VALUES (?, ?)',
        [villa.name, villa.nightlyRatePhp],
      );
    }
    for (const [position, paymentMethod] of snapshot.paymentMethods.entries()) {
      await connection.execute(
        `INSERT INTO payment_methods (id, name, account_name, account_number, qr_image, position)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [paymentMethod.id, paymentMethod.name, paymentMethod.accountName, paymentMethod.accountNumber, paymentMethod.qrImage, position],
      );
    }
    for (const reservation of snapshot.reservations) {
      await connection.execute(
        `INSERT INTO reservations (id, stay, checkin, checkout, note, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [reservation.id, reservation.stay, reservation.checkin, reservation.checkout, reservation.note || '', reservation.status || 'reserved'],
      );
    }
    for (const booking of snapshot.bookings) {
      const nightlyRatePhp = Number.isFinite(booking.nightlyRatePhp)
        ? booking.nightlyRatePhp
        : (snapshot.villas.find((villa) => villa.name === booking.stay)?.nightlyRatePhp || 0);
      const estimatedTotalPhp = Number.isFinite(booking.estimatedTotalPhp)
        ? booking.estimatedTotalPhp
        : nightlyRatePhp * dateNights(booking.checkin, booking.checkout);
      await connection.execute(
        `INSERT INTO bookings
          (id, reference, customer_id, name, email, phone, stay, checkin, checkout, guests,
           nightly_rate_php, estimated_total_php, payment_method, payment_reference, payment_proof_id,
           status, admin_note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          booking.id, booking.reference, booking.customerId || null, booking.name, booking.email, booking.phone,
          booking.stay, booking.checkin, booking.checkout, booking.guests,
          nightlyRatePhp, estimatedTotalPhp, booking.paymentMethod || null, booking.paymentReference || null,
          booking.paymentProofId || null,
          booking.status, booking.adminNote || '', mysqlDateTime(booking.createdAt),
          booking.updatedAt ? mysqlDateTime(booking.updatedAt) : null,
        ],
      );
    }
    for (const notification of snapshot.notifications || []) {
      await connection.execute(
        `INSERT INTO app_notifications
          (id, recipient_type, recipient_id, kind, title, message, note, booking_reference, created_at, read_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          notification.id,
          notification.recipientType,
          notification.recipientId || null,
          notification.kind,
          notification.title,
          notification.message,
          notification.note || '',
          notification.bookingReference || null,
          mysqlDateTime(notification.createdAt),
          notification.readAt ? mysqlDateTime(notification.readAt) : null,
        ],
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    if (!existingConnection) connection.release();
  }
}

async function loadStoreFromDatabase(connection) {
  const [customers] = await connection.query('SELECT id, name, email, phone, password_salt, password_hash, created_at FROM customers');
  const [bookings] = await connection.query('SELECT * FROM bookings ORDER BY created_at DESC');
  const [reservations] = await connection.query('SELECT id, stay, checkin, checkout, note, status FROM reservations');
  const [updates] = await connection.query(
    'SELECT id, category, title, details, published_date, image, images_json FROM website_updates ORDER BY position',
  );
  const [prices] = await connection.query('SELECT stay, nightly_rate_php FROM villa_prices');
  const [villas] = await connection.query(
    'SELECT id, name, detail, nightly_rate_php, image, images_json, tag FROM villas ORDER BY position',
  );
  const [paymentMethods] = await connection.query(
    'SELECT id, name, account_name, account_number, qr_image FROM payment_methods ORDER BY position',
  );
  const [notifications] = await connection.query(
    `SELECT id, recipient_type, recipient_id, kind, title, message, note, booking_reference, created_at, read_at
     FROM app_notifications ORDER BY created_at DESC`,
  );
  const legacyRates = Object.fromEntries(prices.map((price) => [price.stay, Number(price.nightly_rate_php)]));
  return {
    customers: customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      passwordSalt: Buffer.from(customer.password_salt).toString('hex'),
      passwordHash: Buffer.from(customer.password_hash).toString('hex'),
      createdAt: isoDateTime(customer.created_at),
    })),
    bookings: bookings.map((booking) => ({
      id: booking.id,
      reference: booking.reference,
      customerId: booking.customer_id,
      name: booking.name,
      email: booking.email,
      phone: booking.phone,
      stay: booking.stay,
      checkin: String(booking.checkin).slice(0, 10),
      checkout: String(booking.checkout).slice(0, 10),
      guests: Number(booking.guests),
      nightlyRatePhp: Number(booking.nightly_rate_php),
      estimatedTotalPhp: Number(booking.estimated_total_php),
      paymentMethod: booking.payment_method || '',
      paymentReference: booking.payment_reference || '',
      paymentProofId: booking.payment_proof_id || '',
      status: booking.status,
      adminNote: booking.admin_note || '',
      createdAt: isoDateTime(booking.created_at),
      ...(booking.updated_at ? { updatedAt: isoDateTime(booking.updated_at) } : {}),
    })),
    reservations: reservations.map((reservation) => ({
      id: reservation.id,
      stay: reservation.stay,
      checkin: String(reservation.checkin).slice(0, 10),
      checkout: String(reservation.checkout).slice(0, 10),
      note: reservation.note,
      status: reservation.status,
    })),
    updates: updates.map((update) => ({
      id: update.id,
      category: update.category,
      title: update.title,
      details: update.details || '',
      date: update.published_date,
      image: update.image,
      images: update.images_json ? JSON.parse(update.images_json) : (update.image ? [update.image] : []),
    })),
    villas: villas.length
      ? villas.map((villa) => ({
        id: villa.id,
        name: villa.name,
        detail: villa.detail,
        nightlyRatePhp: Number(villa.nightly_rate_php),
        image: villa.image,
        images: villa.images_json ? JSON.parse(villa.images_json) : (villa.image ? [villa.image] : []),
        tag: villa.tag,
      }))
      : defaultVillas.map((villa) => ({
        ...villa,
        nightlyRatePhp: legacyRates[villa.name] || villa.nightlyRatePhp,
      })),
    paymentMethods: paymentMethods.map((method) => ({
      id: method.id,
      name: method.name,
      accountName: method.account_name,
      accountNumber: method.account_number,
      qrImage: method.qr_image,
    })),
    notifications: notifications.map((notification) => ({
      id: notification.id,
      recipientType: notification.recipient_type,
      recipientId: notification.recipient_id,
      kind: notification.kind,
      title: notification.title,
      message: notification.message,
      note: notification.note || '',
      bookingReference: notification.booking_reference || '',
      createdAt: isoDateTime(notification.created_at),
      readAt: notification.read_at ? isoDateTime(notification.read_at) : null,
    })),
  };
}

async function initializeDatabase() {
  const connection = await databasePool.getConnection();
  try {
    await connection.ping();
    await connection.query(
      `CREATE TABLE IF NOT EXISTS favorite_stays (
        owner_type ENUM('customer', 'visitor') NOT NULL,
        owner_id VARCHAR(24) NOT NULL,
        stay_id VARCHAR(24) NOT NULL,
        PRIMARY KEY (owner_type, owner_id, stay_id)
      ) ENGINE=InnoDB`,
    );
    await connection.query(
      `CREATE TABLE IF NOT EXISTS villa_prices (
        stay VARCHAR(100) PRIMARY KEY,
        nightly_rate_php INT UNSIGNED NOT NULL
      ) ENGINE=InnoDB`,
    );
    await connection.query(
      `CREATE TABLE IF NOT EXISTS villas (
        id VARCHAR(24) PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        detail VARCHAR(300) NOT NULL,
        nightly_rate_php INT UNSIGNED NOT NULL,
        image VARCHAR(1000) NOT NULL,
        images_json TEXT NULL,
        tag VARCHAR(100) NOT NULL,
        position INT UNSIGNED NOT NULL DEFAULT 0
      ) ENGINE=InnoDB`,
    );
    const [villaImagesColumn] = await connection.query("SHOW COLUMNS FROM villas LIKE 'images_json'");
    if (villaImagesColumn.length === 0) {
      await connection.query('ALTER TABLE villas ADD COLUMN images_json TEXT NULL AFTER image');
    }
    await connection.query(
      `CREATE TABLE IF NOT EXISTS payment_methods (
        id VARCHAR(24) PRIMARY KEY,
        name VARCHAR(80) NOT NULL,
        account_name VARCHAR(120) NOT NULL,
        account_number VARCHAR(80) NOT NULL,
        qr_image VARCHAR(1000) NOT NULL,
        position INT UNSIGNED NOT NULL DEFAULT 0
      ) ENGINE=InnoDB`,
    );
    const [paymentMethodColumn] = await connection.query("SHOW COLUMNS FROM bookings LIKE 'payment_method'");
    if (paymentMethodColumn.length === 0) {
      await connection.query('ALTER TABLE bookings ADD COLUMN payment_method VARCHAR(100) NULL AFTER estimated_total_php');
    }
    const [paymentReferenceColumn] = await connection.query("SHOW COLUMNS FROM bookings LIKE 'payment_reference'");
    if (paymentReferenceColumn.length === 0) {
      await connection.query('ALTER TABLE bookings ADD COLUMN payment_reference VARCHAR(100) NULL AFTER payment_method');
    }
    const [paymentProofColumn] = await connection.query("SHOW COLUMNS FROM bookings LIKE 'payment_proof_id'");
    if (paymentProofColumn.length === 0) {
      await connection.query('ALTER TABLE bookings ADD COLUMN payment_proof_id VARCHAR(40) NULL AFTER payment_reference');
    }
    const [bookingStatusColumn] = await connection.query("SHOW COLUMNS FROM bookings LIKE 'status'");
    if (bookingStatusColumn.length > 0 && !String(bookingStatusColumn[0].Type).includes('cancelled')) {
      await connection.query("ALTER TABLE bookings MODIFY status ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL");
    }
    const [bookingAdminNoteColumn] = await connection.query("SHOW COLUMNS FROM bookings LIKE 'admin_note'");
    if (bookingAdminNoteColumn.length === 0) {
      await connection.query("ALTER TABLE bookings ADD COLUMN admin_note VARCHAR(500) NOT NULL DEFAULT '' AFTER status");
    }
    await connection.query(
      `CREATE TABLE IF NOT EXISTS app_migrations (
        migration_key VARCHAR(100) PRIMARY KEY,
        applied_at DATETIME(3) NOT NULL
      ) ENGINE=InnoDB`,
    );
    await connection.query(
      `CREATE TABLE IF NOT EXISTS app_notifications (
        id VARCHAR(24) PRIMARY KEY,
        recipient_type ENUM('admin', 'customer') NOT NULL,
        recipient_id VARCHAR(24) NULL,
        kind VARCHAR(40) NOT NULL,
        title VARCHAR(140) NOT NULL,
        message VARCHAR(1000) NOT NULL,
        note VARCHAR(500) NOT NULL DEFAULT '',
        booking_reference VARCHAR(32) NULL,
        created_at DATETIME(3) NOT NULL,
        read_at DATETIME(3) NULL,
        INDEX idx_notifications_recipient (recipient_type, recipient_id, created_at),
        INDEX idx_notifications_unread (recipient_type, recipient_id, read_at)
      ) ENGINE=InnoDB`,
    );
    const [notificationColumns] = await connection.query('SHOW COLUMNS FROM app_notifications');
    const existingNotificationColumns = new Set(notificationColumns.map((column) => column.Field));
    const notificationColumnMigrations = [
      ['recipient_type', "ENUM('admin', 'customer') NOT NULL DEFAULT 'customer'"],
      ['recipient_id', 'VARCHAR(24) NULL'],
      ['kind', "VARCHAR(40) NOT NULL DEFAULT 'legacy'"],
      ['title', "VARCHAR(140) NOT NULL DEFAULT 'Notification'"],
      ['message', "VARCHAR(1000) NOT NULL DEFAULT ''"],
      ['note', "VARCHAR(500) NOT NULL DEFAULT ''"],
      ['booking_reference', 'VARCHAR(32) NULL'],
      ['created_at', 'DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)'],
      ['read_at', 'DATETIME(3) NULL'],
    ];
    for (const [columnName, columnDefinition] of notificationColumnMigrations) {
      if (existingNotificationColumns.has(columnName)) continue;
      await connection.query(`ALTER TABLE app_notifications ADD COLUMN ${columnName} ${columnDefinition}`);
    }
    const [updateDetailColumn] = await connection.query("SHOW COLUMNS FROM website_updates LIKE 'details'");
    if (updateDetailColumn.length === 0) {
      await connection.query(
        "ALTER TABLE website_updates ADD COLUMN details VARCHAR(2000) NOT NULL DEFAULT '' AFTER title",
      );
    }
    const [updateImagesColumn] = await connection.query("SHOW COLUMNS FROM website_updates LIKE 'images_json'");
    if (updateImagesColumn.length === 0) {
      await connection.query('ALTER TABLE website_updates ADD COLUMN images_json TEXT NULL AFTER image');
    }
    const [migrations] = await connection.execute(
      'SELECT migration_key FROM app_migrations WHERE migration_key = ?',
      ['json_store_v1'],
    );
    if (!migrations.length) {
      const [counts] = await connection.query(
        `SELECT
          (SELECT COUNT(*) FROM customers) AS customers,
          (SELECT COUNT(*) FROM bookings) AS bookings,
          (SELECT COUNT(*) FROM reservations) AS reservations,
          (SELECT COUNT(*) FROM website_updates) AS updates,
          (SELECT COUNT(*) FROM villa_prices) AS prices,
          (SELECT COUNT(*) FROM villas) AS villas`,
      );
      if (Object.values(counts[0]).every((count) => Number(count) === 0)) {
        await persistSnapshotToDatabase(store, connection);
      }
      await connection.execute(
        'INSERT INTO app_migrations (migration_key, applied_at) VALUES (?, ?)',
        ['json_store_v1', mysqlDateTime(new Date())],
      );
    }

    store = await loadStoreFromDatabase(connection);
    const [existingVillas] = await connection.query('SELECT COUNT(*) AS count FROM villas');
    if (Number(existingVillas[0].count) === 0) {
      for (const [position, villa] of store.villas.entries()) {
        await connection.execute(
          `INSERT INTO villas (id, name, detail, nightly_rate_php, image, images_json, tag, position)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [villa.id, villa.name, villa.detail, villa.nightlyRatePhp, villa.image,
            JSON.stringify(villa.images || (villa.image ? [villa.image] : [])), villa.tag, position],
        );
      }
    }
    for (const villa of store.villas) {
      await connection.execute(
        'INSERT IGNORE INTO villa_prices (stay, nightly_rate_php) VALUES (?, ?)',
        [villa.name, villa.nightlyRatePhp],
      );
    }
    if (adminPassword && adminPassword.length >= 12) {
      adminPasswordSalt = randomBytes(16);
      adminPasswordHash = scryptSync(adminPassword, adminPasswordSalt, 64);
      await connection.execute(
        `INSERT INTO admin_credentials (id, password_salt, password_hash, updated_at)
         VALUES (1, ?, ?, ?)
         ON DUPLICATE KEY UPDATE password_salt = VALUES(password_salt),
           password_hash = VALUES(password_hash), updated_at = VALUES(updated_at)`,
        [adminPasswordSalt, adminPasswordHash, mysqlDateTime(new Date())],
      );
    } else {
      const [credentials] = await connection.query(
        'SELECT password_salt, password_hash FROM admin_credentials WHERE id = 1',
      );
      if (credentials.length) {
        adminPasswordSalt = Buffer.from(credentials[0].password_salt);
        adminPasswordHash = Buffer.from(credentials[0].password_hash);
      }
    }
  } finally {
    connection.release();
  }
}

let writeQueue = Promise.resolve();

function transactStore(mutator) {
  const operation = writeQueue.then(async () => {
    const nextStore = structuredClone(store);
    const result = mutator(nextStore);
    if (result?.persist === false) return result;
    await persistSnapshotToDatabase(nextStore);
    store = nextStore;
    return result;
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

function safeUser(user, userId = null, lifetime = cookieLifetime) {
  const expiry = Date.now() + lifetime;
  const payload = Buffer.from(JSON.stringify({ user, userId, expiry, id: randomBytes(16).toString('hex') })).toString('base64url');
  const signature = createHmac('sha256', sessionSecret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function parseSession(request, cookieName, user) {
  const cookies = Object.fromEntries((request.headers.cookie || '').split(';').map((part) => {
    const separator = part.indexOf('=');
    return separator < 0 ? ['', ''] : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }));
  const value = cookies[cookieName];
  if (!value) return null;
  const [payload, signature] = value.split('.');
  if (!payload || !signature) return null;
  const expected = createHmac('sha256', sessionSecret).update(payload).digest();
  let actual;
  try {
    actual = Buffer.from(signature, 'base64url');
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return session.user === user && typeof session.id === 'string' && session.expiry > Date.now() ? session : null;
  } catch {
    return null;
  }
}

function getSession(request, cookieName, user) {
  const session = parseSession(request, cookieName, user);
  if (!session) return null;
  const revokedExpiry = revokedSessions.get(session.id);
  if (revokedExpiry) {
    if (revokedExpiry > Date.now()) return null;
    revokedSessions.delete(session.id);
  }
  return session;
}

function validSession(request, cookieName, user) {
  return Boolean(getSession(request, cookieName, user));
}

function requireAdmin(request, response, next) {
  request.adminSession = getSession(request, adminCookieName, 'admin');
  if (!request.adminSession) return response.status(401).json({ error: 'Please sign in as an admin.' });
  next();
}

function requireCustomer(request, response, next) {
  request.customerSession = getSession(request, customerCookieName, 'customer');
  if (!request.customerSession) return response.status(401).json({ error: 'Please sign in to your guest account.' });
  next();
}

function setSessionCookie(response, name, value, maxAge = cookieLifetime) {
  response.cookie(name, value, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge,
    path: '/',
  });
}

function clearSessionCookie(response, name) {
  response.clearCookie(name, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

function getFavoriteOwner(request, response) {
  const customerSession = getSession(request, customerCookieName, 'customer');
  if (customerSession) return { ownerType: 'customer', ownerId: customerSession.userId };

  const visitorSession = parseSession(request, favoritesCookieName, 'visitor');
  if (visitorSession && typeof visitorSession.userId === 'string') {
    return { ownerType: 'visitor', ownerId: visitorSession.userId };
  }

  const ownerId = randomBytes(12).toString('hex');
  setSessionCookie(
    response,
    favoritesCookieName,
    safeUser('visitor', ownerId, favoritesCookieLifetime),
    favoritesCookieLifetime,
  );
  return { ownerType: 'visitor', ownerId };
}

let favoritesWriteQueue = Promise.resolve();

function serializeFavoritesWrite(operation) {
  const queuedOperation = favoritesWriteQueue.then(operation);
  favoritesWriteQueue = queuedOperation.catch(() => {});
  return queuedOperation;
}

function mergeVisitorFavorites(customerId, visitorId) {
  return serializeFavoritesWrite(async () => {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        `INSERT IGNORE INTO favorite_stays (owner_type, owner_id, stay_id)
         SELECT 'customer', ?, stay_id FROM favorite_stays
         WHERE owner_type = 'visitor' AND owner_id = ?`,
        [customerId, visitorId],
      );
      await connection.execute(
        "DELETE FROM favorite_stays WHERE owner_type = 'visitor' AND owner_id = ?",
        [visitorId],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });
}

function saveFavoriteStays(ownerType, ownerId, stayIds) {
  return serializeFavoritesWrite(async () => {
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        'DELETE FROM favorite_stays WHERE owner_type = ? AND owner_id = ?',
        [ownerType, ownerId],
      );
      for (const stayId of stayIds) {
        await connection.execute(
          'INSERT INTO favorite_stays (owner_type, owner_id, stay_id) VALUES (?, ?, ?)',
          [ownerType, ownerId, stayId],
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });
}

function publicCustomer(customer) {
  return { id: customer.id, name: customer.name, email: customer.email, phone: customer.phone };
}

function cleanUpdate(update) {
  return {
    id: update.id,
    category: update.category,
    title: update.title,
    details: update.details || '',
    date: update.date,
    image: update.image,
    images: update.images || (update.image ? [update.image] : []),
  };
}

function validUpdateInput(body) {
  const { title, category = '', details = '', images, image } = body ?? {};
  const photoList = Array.isArray(images) ? images : (typeof image === 'string' && image ? [image] : []);
  const validPhoto = (value) => typeof value === 'string' && value.length <= 1000 &&
    (/^https?:\/\//i.test(value) || /^\/uploads\/[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(value));
  if (typeof title !== 'string' || !title.trim() || title.length > 140 ||
      typeof category !== 'string' || category.trim().length > 80 ||
      typeof details !== 'string' || details.length > 2000 ||
      photoList.length < 1 || photoList.length > 10 || !photoList.every(validPhoto)) return null;
  const normalizedImages = photoList.map((photo) => photo.trim());
  const thumbnail = typeof image === 'string' ? image.trim() : normalizedImages[0];
  if (!normalizedImages.includes(thumbnail)) return null;
  return {
    title: title.trim(),
    category: category.trim(),
    details: details.trim(),
    images: normalizedImages,
    image: thumbnail,
  };
}

function validVillaInput(body, existingImages = []) {
  const { name, detail = '', nightlyRatePhp, image = '', images, tag = '' } = body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100 ||
      typeof detail !== 'string' || detail.trim().length > 300 ||
      !Number.isSafeInteger(nightlyRatePhp) || nightlyRatePhp < 1 || nightlyRatePhp > 10000000 ||
      typeof image !== 'string' || image.length > 1000 ||
      (images !== undefined && !Array.isArray(images)) ||
      typeof tag !== 'string' || tag.trim().length > 100) return null;
  const photoList = Array.isArray(images) ? images : (image ? [image] : []);
  if (photoList.length > 10) return null;
  const existingPhotoUrls = new Set(existingImages);
  const isValidPhoto = (photo) => typeof photo === 'string' && photo.length <= 1000 &&
    (/^\/uploads\/[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(photo.trim()) || existingPhotoUrls.has(photo.trim()));
  if (!photoList.every(isValidPhoto)) return null;
  const normalizedImages = photoList.map((photo) => photo.trim());
  const normalizedImage = image.trim();
  const thumbnail = normalizedImage || normalizedImages[0] || '';
  if (thumbnail && !normalizedImages.includes(thumbnail)) return null;
  return {
    name: name.trim(),
    detail: detail.trim(),
    nightlyRatePhp,
    image: thumbnail,
    images: normalizedImages,
    tag: tag.trim(),
  };
}

function validPaymentMethodInput(body, existingQrImage = '') {
  const { name, accountName, accountNumber, qrImage } = body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80 ||
      typeof accountName !== 'string' || accountName.trim().length < 2 || accountName.trim().length > 120 ||
      typeof accountNumber !== 'string' || accountNumber.trim().length < 3 || accountNumber.trim().length > 80 ||
      typeof qrImage !== 'string' || qrImage.length > 1000) return null;
  const normalizedQrImage = qrImage.trim();
  if (!/^\/uploads\/[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(normalizedQrImage) &&
      normalizedQrImage !== existingQrImage) return null;
  return {
    name: name.trim(),
    accountName: accountName.trim(),
    accountNumber: accountNumber.trim(),
    qrImage: normalizedQrImage,
  };
}

function villaImageExtension(image) {
  if (image.length >= 3 && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff) return 'jpg';
  if (image.length >= 8 && image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (image.length >= 12 && image.toString('ascii', 0, 4) === 'RIFF' &&
      image.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return '';
}

function validBooking(body) {
  const { stay, checkin, checkout, guests, name, email, phone } = body;
  return validBookingDates({ stay, checkin, checkout }) &&
    checkin >= new Date().toISOString().slice(0, 10) &&
    Number.isInteger(guests) && guests >= 1 && guests <= 6 &&
    typeof name === 'string' && name.trim().length >= 2 && name.trim().length <= 100 &&
    typeof email === 'string' && email.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    typeof phone === 'string' && /^[+\d][\d\s().-]{6,23}$/.test(phone);
}

function validBookingDates({ stay, checkin, checkout }) {
  return store.villas.some((villa) => villa.name === stay) && validDate(checkin) && validDate(checkout) &&
    dateNights(checkin, checkout) >= 1 && dateNights(checkin, checkout) <= 30 &&
    checkin >= new Date().toISOString().slice(0, 10);
}

function makeBookingRecord(details, { customerId = null, status = 'pending' } = {}) {
  const villa = store.villas.find((item) => item.name === details.stay);
  const createdAt = new Date().toISOString();
  return {
    id: randomBytes(12).toString('hex'),
    reference: `SC-${randomBytes(4).toString('hex').toUpperCase()}`,
    customerId,
    name: details.name.trim(),
    email: details.email.trim().toLowerCase(),
    phone: details.phone.trim(),
    stay: details.stay,
    checkin: details.checkin,
    checkout: details.checkout,
    guests: details.guests,
    nightlyRatePhp: villa.nightlyRatePhp,
    estimatedTotalPhp: dateNights(details.checkin, details.checkout) * villa.nightlyRatePhp,
    paymentMethod: details.paymentMethod || '',
    paymentReference: details.paymentReference || '',
    paymentProofId: details.paymentProofId || '',
    status,
    adminNote: '',
    createdAt,
    updatedAt: status === 'approved' ? createdAt : null,
  };
}

function addNotification(targetStore, {
  recipientType,
  recipientId = null,
  kind,
  title,
  message,
  note = '',
  bookingReference = '',
}) {
  const notification = {
    id: randomBytes(12).toString('hex'),
    recipientType,
    recipientId,
    kind,
    title,
    message,
    note,
    bookingReference,
    createdAt: new Date().toISOString(),
    readAt: null,
  };
  targetStore.notifications.unshift(notification);
  return notification;
}

function notifyRegisteredGuests(targetStore, notification) {
  for (const customer of targetStore.customers) {
    addNotification(targetStore, {
      ...notification,
      recipientType: 'customer',
      recipientId: customer.id,
    });
  }
}

function addBookingNotification(targetStore, booking, action, note) {
  if (!booking.customerId) return;
  const actionDetails = {
    approved: ['booking_approved', 'Booking approved', 'Your booking request has been approved.'],
    rejected: ['booking_declined', 'Booking declined', 'Your booking request was declined.'],
    cancelled: ['booking_cancelled', 'Booking cancelled', 'Your booking has been cancelled.'],
    modified: ['booking_changed', 'Booking changed', 'The resort changed your booking details.'],
  }[action];
  if (!actionDetails) return;
  const [kind, title, summary] = actionDetails;
  addNotification(targetStore, {
    recipientType: 'customer',
    recipientId: booking.customerId,
    kind,
    title,
    message: `${summary} ${booking.stay}, check-in ${booking.checkin}, check-out ${booking.checkout}. Reference ${booking.reference}.`,
    note,
    bookingReference: booking.reference,
  });
}

async function notifyGuest(booking, outcome) {
  const approved = outcome === 'approved';
  const cancelled = outcome === 'cancelled';
  const modified = outcome === 'modified';
  const subject = approved
    ? 'Your Solara Cove, Palawan stay is confirmed'
    : cancelled
      ? 'Your Solara Cove booking was cancelled'
      : modified
        ? 'Your Solara Cove booking details changed'
        : 'An update about your Solara Cove request';
  const estimatedTotalPhp = Number.isFinite(booking.estimatedTotalPhp)
    ? booking.estimatedTotalPhp
    : (store.villas.find((villa) => villa.name === booking.stay)?.nightlyRatePhp || 0) *
      dateNights(booking.checkin, booking.checkout);
  const stayDetails = `${booking.stay}, check-in ${booking.checkin} at ${checkinTime}, check-out ${booking.checkout} by ${checkoutTime}`;
  const message = approved
    ? `Mabuhay, ${booking.name}! Your stay at Solara Cove in Palawan has been approved. ${stayDetails}. Estimated total: PHP ${estimatedTotalPhp.toLocaleString('en-PH')}.${booking.paymentMethod ? ' The resort verified your payment transfer.' : ''} Reference: ${booking.reference}.`
    : cancelled
      ? `Hello ${booking.name}, your Solara Cove booking has been cancelled. ${stayDetails}. The dates are available again. Please contact the resort about any payment or refund questions. Reference: ${booking.reference}.`
      : modified
        ? `Hello ${booking.name}, your Solara Cove booking was updated by the resort. New stay details: ${stayDetails}. Estimated total: PHP ${estimatedTotalPhp.toLocaleString('en-PH')}. Contact the resort if you have questions. Reference: ${booking.reference}.`
        : `Hello ${booking.name}, we're unable to approve your Solara Cove stay request for ${booking.checkin} at ${checkinTime} to ${booking.checkout} by ${checkoutTime}. Please contact us about your payment transfer and other available dates.`;
  const results = { email: 'not_configured', sms: 'not_configured' };
  const notifications = [];

  if (mailer) {
    notifications.push(mailer.sendMail({
      from: process.env.NOTIFICATION_FROM || process.env.NOTIFICATION_EMAIL,
      to: booking.email,
      subject,
      text: message,
    }).then(() => { results.email = 'sent'; }).catch((error) => {
      results.email = 'failed';
      console.error('Guest email notification failed:', error.message);
    }));
  }
  if (smsClient) {
    notifications.push(smsClient.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: booking.phone,
    }).then(() => { results.sms = 'sent'; }).catch((error) => {
      results.sms = 'failed';
      console.error('Guest SMS notification failed:', error.message);
    }));
  }
  await Promise.all(notifications);
  return results;
}

app.use(express.json({ limit: '32kb' }));

app.get('/api/status', (_request, response) => {
  response.json({ notifications: { email: emailConfigured, sms: smsConfigured } });
});

app.get('/api/updates', (_request, response) => {
  response.json(store.updates.map(cleanUpdate));
});

app.get('/api/stays', (_request, response) => {
  response.json({
    villas: store.villas,
    rates: Object.fromEntries(store.villas.map((villa) => [villa.name, villa.nightlyRatePhp])),
  });
});

app.get('/api/payment-methods', (_request, response) => {
  response.json(store.paymentMethods);
});

app.get('/api/admin/payment-methods', requireAdmin, (_request, response) => {
  response.json(store.paymentMethods);
});

app.post('/api/admin/payment-methods/qr-image', requireAdmin, express.raw({ type: 'application/octet-stream', limit: '5mb' }), (request, response) => {
  if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
    return response.status(400).json({ error: 'Choose a QR code image to upload.' });
  }
  const extension = villaImageExtension(request.body);
  if (!extension) return response.status(415).json({ error: 'Upload a valid JPG, PNG, or WebP QR code image.' });
  mkdirSync(uploadsDirectory, { recursive: true });
  const filename = `${randomBytes(16).toString('hex')}.${extension}`;
  writeFileSync(path.join(uploadsDirectory, filename), request.body, { flag: 'wx', mode: 0o644 });
  response.status(201).json({ image: `/uploads/${filename}` });
});

app.post('/api/admin/payment-methods', requireAdmin, async (request, response) => {
  const methodInput = validPaymentMethodInput(request.body);
  if (!methodInput) return response.status(400).json({ error: 'Enter valid payment details and upload a QR code image.' });
  const paymentMethod = { id: randomBytes(12).toString('hex'), ...methodInput };
  await transactStore((nextStore) => {
    nextStore.paymentMethods.push(paymentMethod);
    return { paymentMethod };
  });
  response.status(201).json({ paymentMethod });
});

app.put('/api/admin/payment-methods/:id', requireAdmin, async (request, response) => {
  const existingMethod = store.paymentMethods.find((item) => item.id === request.params.id);
  const methodInput = validPaymentMethodInput(request.body, existingMethod?.qrImage);
  if (!methodInput) return response.status(400).json({ error: 'Enter valid payment details and upload a QR code image.' });
  const result = await transactStore((nextStore) => {
    const index = nextStore.paymentMethods.findIndex((item) => item.id === request.params.id);
    if (index < 0) return { persist: false, error: 'Payment method not found.' };
    const paymentMethod = { id: request.params.id, ...methodInput };
    nextStore.paymentMethods[index] = paymentMethod;
    return { paymentMethod };
  });
  if (result.error) return response.status(404).json({ error: result.error });
  response.json({ paymentMethod: result.paymentMethod });
});

app.delete('/api/admin/payment-methods/:id', requireAdmin, async (request, response) => {
  const result = await transactStore((nextStore) => {
    const previousLength = nextStore.paymentMethods.length;
    nextStore.paymentMethods = nextStore.paymentMethods.filter((item) => item.id !== request.params.id);
    return previousLength === nextStore.paymentMethods.length
      ? { persist: false, error: 'Payment method not found.' }
      : { removed: true };
  });
  if (result.error) return response.status(404).json({ error: result.error });
  response.json({ removed: true });
});

app.post('/api/admin/villas/image', requireAdmin, express.raw({ type: 'application/octet-stream', limit: '5mb' }), (request, response) => {
  if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
    return response.status(400).json({ error: 'Choose a villa photo to upload.' });
  }
  const extension = villaImageExtension(request.body);
  if (!extension) return response.status(415).json({ error: 'Upload a valid JPG, PNG, or WebP image.' });
  mkdirSync(uploadsDirectory, { recursive: true });
  const filename = `${randomBytes(16).toString('hex')}.${extension}`;
  writeFileSync(path.join(uploadsDirectory, filename), request.body, { flag: 'wx', mode: 0o644 });
  response.status(201).json({ image: `/uploads/${filename}` });
});

app.get('/api/availability', (request, response) => {
  const { stay, month } = request.query;
  if (!store.villas.some((villa) => villa.name === stay) || typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) {
    return response.status(400).json({ error: 'Please choose a valid stay and calendar month.' });
  }
  const reservations = [
    ...store.bookings.filter((booking) =>
      booking.stay === stay && !['rejected', 'cancelled'].includes(booking.status)),
    ...store.reservations.filter((reservation) => reservation.stay === stay),
  ].filter((item) => item.checkin.slice(0, 7) <= month && item.checkout.slice(0, 7) >= month)
    .map(({ checkin, checkout, status }) => ({
      checkin, checkout, status: status === 'approved' ? 'booked' : status || 'pending',
    }));
  response.json({ reservations });
});

app.post('/api/payment-proofs', express.raw({ type: 'application/octet-stream', limit: '5mb' }), (request, response) => {
  if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
    return response.status(400).json({ error: 'Choose a payment proof screenshot to upload.' });
  }
  const extension = villaImageExtension(request.body);
  if (!extension) return response.status(415).json({ error: 'Upload a valid JPG, PNG, or WebP payment screenshot.' });
  mkdirSync(paymentProofDirectory, { recursive: true, mode: 0o700 });
  const proofId = `${randomBytes(16).toString('hex')}.${extension}`;
  writeFileSync(path.join(paymentProofDirectory, proofId), request.body, { flag: 'wx', mode: 0o600 });
  response.status(201).json({ proofId });
});

app.post('/api/bookings', async (request, response) => {
  const body = request.body ?? {};
  const session = getSession(request, customerCookieName, 'customer');
  const customer = session && store.customers.find((item) => item.id === session.userId);
  const bookingDetails = customer ? {
    ...body,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
  } : body;
  if (!validBooking(bookingDetails)) return response.status(400).json({ error: 'Please provide valid contact and stay details.' });
  if (store.paymentMethods.length === 0) {
    return response.status(503).json({ error: 'Online booking is unavailable until the resort configures a payment method.' });
  }
  const paymentMethod = store.paymentMethods.find((item) => item.id === body.paymentMethodId);
  if (!paymentMethod || body.paymentCompleted !== true ||
      typeof body.paymentReference !== 'string' || body.paymentReference.trim().length < 3 ||
      body.paymentReference.trim().length > 100) {
    return response.status(400).json({ error: 'Complete payment and enter its transaction reference before submitting your booking.' });
  }
  if (typeof body.paymentProofId !== 'string' ||
      !/^[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(body.paymentProofId) ||
      !existsSync(path.join(paymentProofDirectory, body.paymentProofId))) {
    return response.status(400).json({ error: 'Upload a payment proof screenshot before submitting your booking.' });
  }
  bookingDetails.paymentMethod = paymentMethod.name;
  bookingDetails.paymentReference = body.paymentReference.trim();
  bookingDetails.paymentProofId = body.paymentProofId;
  const booking = makeBookingRecord(bookingDetails, { customerId: customer?.id || null });
  const result = await transactStore((nextStore) => {
    const activePaymentMethod = nextStore.paymentMethods.find((item) => item.id === body.paymentMethodId);
    if (nextStore.paymentMethods.length === 0 || !activePaymentMethod) {
      return { persist: false, error: 'The selected payment method is no longer available. Refresh and choose from the current options.' };
    }
    if (nextStore.bookings.some((item) => item.paymentProofId === body.paymentProofId)) {
      return { persist: false, error: 'This payment proof was already submitted with another booking.' };
    }
    booking.paymentMethod = activePaymentMethod.name;
    if (hasConflict(nextStore, booking.stay, booking.checkin, booking.checkout)) {
      return { persist: false, error: 'Those dates are no longer available. Please choose another date range.' };
    }
    nextStore.bookings.push(booking);
    addNotification(nextStore, {
      recipientType: 'admin',
      kind: 'booking_request',
      title: 'New booking request',
      message: `${booking.name} requested ${booking.stay}, ${booking.checkin} to ${booking.checkout}. Reference ${booking.reference}.`,
      bookingReference: booking.reference,
    });
    return { booking };
  });
  if (result.error) return response.status(409).json({ error: result.error });
  response.status(201).json({ bookingReference: booking.reference, status: booking.status });
});

app.get('/api/customer/session', (request, response) => {
  const session = getSession(request, customerCookieName, 'customer');
  const customer = session && store.customers.find((item) => item.id === session.userId);
  response.json({ authenticated: Boolean(customer), customer: customer ? publicCustomer(customer) : null });
});

app.get('/api/favorites', async (request, response) => {
  const customerSession = getSession(request, customerCookieName, 'customer');
  const visitorSession = parseSession(request, favoritesCookieName, 'visitor');
  const owner = getFavoriteOwner(request, response);
  if (customerSession && visitorSession && typeof visitorSession.userId === 'string') {
    await mergeVisitorFavorites(customerSession.userId, visitorSession.userId);
  }
  const [favorites] = await databasePool.execute(
    'SELECT stay_id FROM favorite_stays WHERE owner_type = ? AND owner_id = ?',
    [owner.ownerType, owner.ownerId],
  );
  response.json({ stayIds: favorites.map((favorite) => favorite.stay_id) });
});

app.put('/api/favorites', async (request, response) => {
  const requestedIds = request.body?.stayIds;
  if (!Array.isArray(requestedIds) || requestedIds.length > 100 ||
      !requestedIds.every((stayId) => typeof stayId === 'string' && stayId.length <= 24)) {
    return response.status(400).json({ error: 'Choose valid stays to save.' });
  }
  const stayIds = [...new Set(requestedIds)]
    .filter((stayId) => store.villas.some((villa) => villa.id === stayId));
  const owner = getFavoriteOwner(request, response);
  await saveFavoriteStays(owner.ownerType, owner.ownerId, stayIds);
  response.json({ stayIds });
});

app.post('/api/customer/signup', async (request, response) => {
  const { name, email, phone, password } = request.body ?? {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254 ||
      typeof phone !== 'string' || !/^[+\d][\d\s().-]{6,23}$/.test(phone.trim()) ||
      typeof password !== 'string' || password.length < 12 || password.length > 128) {
    return response.status(400).json({ error: 'Enter a valid name, email, phone number, and a password of at least 12 characters.' });
  }
  const customerSalt = randomBytes(16).toString('hex');
  const customer = {
    id: randomBytes(12).toString('hex'),
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    passwordSalt: customerSalt,
    passwordHash: scryptSync(password, Buffer.from(customerSalt, 'hex'), 64).toString('hex'),
    createdAt: new Date().toISOString(),
  };
  const result = await transactStore((nextStore) => {
    if (nextStore.customers.some((item) => item.email === normalizedEmail)) {
      return { persist: false, error: 'An account already uses that email. Sign in instead.' };
    }
    nextStore.customers.push(customer);
    return { customer };
  });
  if (result.error) return response.status(409).json({ error: result.error });
  setSessionCookie(response, customerCookieName, safeUser('customer', customer.id));
  response.status(201).json({ authenticated: true, customer: publicCustomer(customer) });
});

app.post('/api/customer/login', (request, response) => {
  const attemptKey = `customer:${request.ip}`;
  const attempt = loginAttempts.get(attemptKey);
  if (attempt?.blockedUntil > Date.now()) return response.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : '';
  const password = typeof request.body?.password === 'string' && request.body.password.length <= 128 ? request.body.password : '';
  const customer = store.customers.find((item) => item.email === email);
  const salt = customer ? Buffer.from(customer.passwordSalt, 'hex') : Buffer.alloc(16);
  const submittedHash = scryptSync(password, salt, 64);
  const savedHash = customer ? Buffer.from(customer.passwordHash, 'hex') : Buffer.alloc(64);
  const passwordMatches = savedHash.length === submittedHash.length && timingSafeEqual(submittedHash, savedHash);
  if (!customer || !passwordMatches) {
    const count = attempt?.blockedUntil && attempt.blockedUntil <= Date.now() ? 1 : (attempt?.count || 0) + 1;
    loginAttempts.set(attemptKey, { count, blockedUntil: count >= 5 ? Date.now() + 5 * 60 * 1000 : 0 });
    return response.status(401).json({ error: 'Email or password is incorrect.' });
  }
  loginAttempts.delete(attemptKey);
  setSessionCookie(response, customerCookieName, safeUser('customer', customer.id));
  response.json({ authenticated: true, customer: publicCustomer(customer) });
});

app.patch('/api/customer/profile', requireCustomer, async (request, response) => {
  const { name, email, phone } = request.body ?? {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254 ||
      typeof phone !== 'string' || !/^[+\d][\d\s().-]{6,23}$/.test(phone.trim())) {
    return response.status(400).json({ error: 'Enter a valid name, email address, and phone number.' });
  }
  const result = await transactStore((nextStore) => {
    const customer = nextStore.customers.find((item) => item.id === request.customerSession.userId);
    if (!customer) return { persist: false, error: 'Please sign in again.', status: 401 };
    const emailInUse = nextStore.customers.some((item) => (
      item.id !== customer.id && item.email.toLowerCase() === normalizedEmail
    ));
    if (emailInUse) {
      return { persist: false, error: 'Another account already uses that email address.', status: 409 };
    }
    customer.name = name.trim();
    customer.email = normalizedEmail;
    customer.phone = phone.trim();
    return { customer: publicCustomer(customer) };
  });
  if (result.error) return response.status(result.status).json({ error: result.error });
  response.json({ customer: result.customer });
});

app.post('/api/customer/logout', (request, response) => {
  const session = parseSession(request, customerCookieName, 'customer');
  if (session) revokedSessions.set(session.id, session.expiry);
  clearSessionCookie(response, customerCookieName);
  response.json({ authenticated: false });
});

app.get('/api/customer/bookings', requireCustomer, (request, response) => {
  const bookings = store.bookings
    .filter((booking) => booking.customerId === request.customerSession.userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  response.json({ bookings });
});

app.get('/api/customer/notifications', requireCustomer, (request, response) => {
  const notifications = store.notifications
    .filter((item) => item.recipientType === 'customer' && item.recipientId === request.customerSession.userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  response.json({
    notifications: notifications.slice(0, 100),
    unreadCount: notifications.filter((item) => !item.readAt).length,
  });
});

app.patch('/api/customer/notifications/read-all', requireCustomer, async (request, response) => {
  await transactStore((nextStore) => {
    const readAt = new Date().toISOString();
    for (const notification of nextStore.notifications) {
      if (notification.recipientType === 'customer' &&
          notification.recipientId === request.customerSession.userId && !notification.readAt) {
        notification.readAt = readAt;
      }
    }
    return { read: true };
  });
  response.json({ read: true });
});

app.patch('/api/customer/notifications/:id', requireCustomer, async (request, response) => {
  if (request.body?.read !== true) return response.status(400).json({ error: 'Mark the notification as read to continue.' });
  const result = await transactStore((nextStore) => {
    const notification = nextStore.notifications.find((item) =>
      item.id === request.params.id &&
      item.recipientType === 'customer' &&
      item.recipientId === request.customerSession.userId);
    if (!notification) return { persist: false, error: 'Notification not found.' };
    notification.readAt ||= new Date().toISOString();
    return { notification };
  });
  if (result.error) return response.status(404).json({ error: result.error });
  response.json({ notification: result.notification });
});

app.get('/api/admin/session', (request, response) => {
  response.json({ authenticated: validSession(request, adminCookieName, 'admin'), notifications: { email: emailConfigured, sms: smsConfigured } });
});

app.get('/api/admin/notifications', requireAdmin, (request, response) => {
  const notifications = store.notifications
    .filter((item) => item.recipientType === 'admin')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  response.json({
    notifications: notifications.slice(0, 100),
    unreadCount: notifications.filter((item) => !item.readAt).length,
  });
});

app.patch('/api/admin/notifications/read-all', requireAdmin, async (request, response) => {
  await transactStore((nextStore) => {
    const readAt = new Date().toISOString();
    for (const notification of nextStore.notifications) {
      if (notification.recipientType === 'admin' && !notification.readAt) notification.readAt = readAt;
    }
    return { read: true };
  });
  response.json({ read: true });
});

app.patch('/api/admin/notifications/:id', requireAdmin, async (request, response) => {
  if (request.body?.read !== true) return response.status(400).json({ error: 'Mark the notification as read to continue.' });
  const result = await transactStore((nextStore) => {
    const notification = nextStore.notifications.find((item) =>
      item.id === request.params.id && item.recipientType === 'admin');
    if (!notification) return { persist: false, error: 'Notification not found.' };
    notification.readAt ||= new Date().toISOString();
    return { notification };
  });
  if (result.error) return response.status(404).json({ error: result.error });
  response.json({ notification: result.notification });
});

app.post('/api/admin/login', (request, response) => {
  if (!adminPasswordHash) return response.status(503).json({ error: 'Admin login is not configured. Set ADMIN_PASSWORD in the server environment.' });
  const ip = request.ip;
  const attempt = loginAttempts.get(ip);
  if (attempt?.blockedUntil > Date.now()) return response.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
  const submitted = typeof request.body?.password === 'string' && request.body.password.length <= 128 ? request.body.password : '';
  const submittedHash = scryptSync(submitted, adminPasswordSalt, 64);
  if (!timingSafeEqual(adminPasswordHash, submittedHash)) {
    const count = attempt?.blockedUntil && attempt.blockedUntil <= Date.now() ? 1 : (attempt?.count || 0) + 1;
    loginAttempts.set(ip, { count, blockedUntil: count >= 5 ? Date.now() + 5 * 60 * 1000 : 0 });
    return response.status(401).json({ error: 'That admin password is not correct.' });
  }
  loginAttempts.delete(ip);
  setSessionCookie(response, adminCookieName, safeUser('admin'));
  response.json({ authenticated: true });
});

app.post('/api/admin/logout', (request, response) => {
  const session = parseSession(request, adminCookieName, 'admin');
  if (session) revokedSessions.set(session.id, session.expiry);
  clearSessionCookie(response, adminCookieName);
  response.json({ authenticated: false });
});

app.get('/api/admin/bookings', requireAdmin, (_request, response) => {
  response.json({
    bookings: [...store.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    reservations: store.reservations,
  });
});

app.get('/api/admin/payment-proofs/:proofId', requireAdmin, (request, response) => {
  if (!/^[a-f0-9]{32}\.(?:jpg|png|webp)$/.test(request.params.proofId)) {
    return response.status(400).json({ error: 'Invalid payment proof.' });
  }
  const proofPath = path.join(paymentProofDirectory, request.params.proofId);
  if (!existsSync(proofPath)) return response.status(404).json({ error: 'Payment proof not found.' });
  response.set('Cache-Control', 'private, no-store');
  response.sendFile(proofPath);
});

app.post('/api/admin/bookings/manual', requireAdmin, async (request, response) => {
  const details = request.body ?? {};
  if (!validBooking(details)) {
    return response.status(400).json({ error: 'Enter valid guest contact details, stay, dates, and guest count.' });
  }
  const booking = makeBookingRecord(details, { status: 'approved' });
  const result = await transactStore((nextStore) => {
    if (hasConflict(nextStore, booking.stay, booking.checkin, booking.checkout)) {
      return { persist: false, error: 'Those dates overlap an existing request, booking, or admin reservation.' };
    }
    nextStore.bookings.push(booking);
    return { booking };
  });
  if (result.error) return response.status(409).json({ error: result.error });
  const notifications = await notifyGuest(result.booking, 'approved');
  response.status(201).json({
    booking: result.booking,
    bookingReference: result.booking.reference,
    notifications,
  });
});

app.patch('/api/admin/bookings/:id', requireAdmin, async (request, response) => {
  const { status, stay, checkin, checkout, note = '' } = request.body ?? {};
  if (typeof note !== 'string' || note.length > 500) {
    return response.status(400).json({ error: 'Add a reason or note of 500 characters or fewer.' });
  }
  const adminNote = note.trim();
  if ((status === undefined || ['rejected', 'cancelled'].includes(status)) && !adminNote) {
    return response.status(400).json({ error: 'Add a reason for changing, declining, or cancelling this booking.' });
  }
  if (status === undefined) {
    if (!validBookingDates({ stay, checkin, checkout })) {
      return response.status(400).json({ error: 'Choose a valid villa and date range of 1 to 30 nights.' });
    }
    const result = await transactStore((nextStore) => {
      const index = nextStore.bookings.findIndex((item) => item.id === request.params.id);
      if (index < 0) return { persist: false, error: { status: 404, message: 'Booking not found.' } };
      const booking = nextStore.bookings[index];
      if (!['pending', 'approved'].includes(booking.status)) {
        return { persist: false, error: { status: 400, message: 'Only active bookings can be changed.' } };
      }
      const villa = nextStore.villas.find((item) => item.name === stay);
      if (!villa) {
        return { persist: false, error: { status: 400, message: 'The selected villa is no longer available.' } };
      }
      if (hasConflict(nextStore, stay, checkin, checkout, booking.id)) {
        return { persist: false, error: { status: 409, message: 'Those dates overlap another booking or admin reservation.' } };
      }
      const updatedBooking = {
        ...booking,
        stay,
        checkin,
        checkout,
        nightlyRatePhp: villa.nightlyRatePhp,
        estimatedTotalPhp: villa.nightlyRatePhp * dateNights(checkin, checkout),
        adminNote,
        updatedAt: new Date().toISOString(),
      };
      nextStore.bookings[index] = updatedBooking;
      addBookingNotification(nextStore, updatedBooking, 'modified', adminNote);
      return { booking: updatedBooking };
    });
    if (result.error) return response.status(result.error.status).json({ error: result.error.message });
    const notifications = await notifyGuest(result.booking, 'modified');
    return response.json({ booking: result.booking, notifications });
  }

  const result = await transactStore((nextStore) => {
    const index = nextStore.bookings.findIndex((item) => item.id === request.params.id);
    if (index < 0) return { persist: false, error: { status: 404, message: 'Booking not found.' } };
    const booking = nextStore.bookings[index];
    const canReview = booking.status === 'pending' && ['approved', 'rejected'].includes(status);
    const canCancel = ['pending', 'approved'].includes(booking.status) && status === 'cancelled';
    if (!canReview && !canCancel) {
      return { persist: false, error: { status: 400, message: 'Only pending bookings can be approved or rejected, and only active bookings can be cancelled.' } };
    }
    if (status === 'approved' && hasConflict(nextStore, booking.stay, booking.checkin, booking.checkout, booking.id)) {
      return { persist: false, error: { status: 409, message: 'These dates now conflict with another reservation. Resolve the calendar conflict before approving.' } };
    }
    const updatedBooking = { ...booking, status, adminNote, updatedAt: new Date().toISOString() };
    nextStore.bookings[index] = updatedBooking;
    addBookingNotification(nextStore, updatedBooking, status, adminNote);
    return { booking: updatedBooking };
  });
  if (result.error) return response.status(result.error.status).json({ error: result.error.message });
  const notifications = await notifyGuest(result.booking, status);
  response.json({ booking: result.booking, notifications });
});

app.post('/api/admin/reservations', requireAdmin, async (request, response) => {
  const { stay, checkin, checkout, note = '' } = request.body ?? {};
  if (!store.villas.some((villa) => villa.name === stay) || !validDate(checkin) || !validDate(checkout) ||
      dateNights(checkin, checkout) < 1 || dateNights(checkin, checkout) > 30 ||
      typeof note !== 'string' || note.length > 200) {
    return response.status(400).json({ error: 'Please provide valid stay, dates, and note.' });
  }
  const reservation = { id: randomBytes(12).toString('hex'), stay, checkin, checkout, note: note.trim(), status: 'reserved' };
  const result = await transactStore((nextStore) => {
    if (hasConflict(nextStore, stay, checkin, checkout)) {
      return { persist: false, error: 'Those dates overlap an existing request or booking.' };
    }
    nextStore.reservations.push(reservation);
    return { reservation };
  });
  if (result.error) return response.status(409).json({ error: result.error });
  response.status(201).json({ reservation });
});

app.delete('/api/admin/reservations/:id', requireAdmin, async (request, response) => {
  const result = await transactStore((nextStore) => {
    const previousLength = nextStore.reservations.length;
    nextStore.reservations = nextStore.reservations.filter((item) => item.id !== request.params.id);
    return previousLength === nextStore.reservations.length
      ? { persist: false, error: 'Admin reservation not found.' }
      : { removed: true };
  });
  if (result.error) return response.status(404).json({ error: result.error });
  response.json({ removed: true });
});

app.post('/api/admin/updates/images', requireAdmin, express.raw({ type: 'application/octet-stream', limit: '5mb' }), (request, response) => {
  if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
    return response.status(400).json({ error: 'Choose an update photo to upload.' });
  }
  const extension = villaImageExtension(request.body);
  if (!extension) return response.status(415).json({ error: 'Upload a valid JPG, PNG, or WebP update photo.' });
  mkdirSync(uploadsDirectory, { recursive: true });
  const filename = `${randomBytes(16).toString('hex')}.${extension}`;
  writeFileSync(path.join(uploadsDirectory, filename), request.body, { flag: 'wx', mode: 0o644 });
  response.status(201).json({ image: `/uploads/${filename}` });
});

app.post('/api/admin/updates', requireAdmin, async (request, response) => {
  const updateInput = validUpdateInput(request.body);
  if (!updateInput) return response.status(400).json({ error: 'Enter a title, up to 10 valid update photos, and optional category/details.' });
  const update = {
    id: randomBytes(12).toString('hex'),
    ...updateInput,
    date: new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()),
  };
  await transactStore((nextStore) => {
    nextStore.updates.unshift(update);
    notifyRegisteredGuests(nextStore, {
      kind: 'resort_update',
      title: 'New resort update',
      message: `The resort shared a new post: ${update.title}.`,
    });
    return { update };
  });
  response.status(201).json({ update: cleanUpdate(update) });
});

app.put('/api/admin/updates/:id', requireAdmin, async (request, response) => {
  const updateInput = validUpdateInput(request.body);
  if (!updateInput) return response.status(400).json({ error: 'Enter a title, up to 10 valid update photos, and optional category/details.' });
  const result = await transactStore((nextStore) => {
    const index = nextStore.updates.findIndex((item) => item.id === request.params.id);
    if (index < 0) return { persist: false, error: 'Update not found.' };
    const update = {
      ...nextStore.updates[index],
      ...updateInput,
      date: new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()),
    };
    nextStore.updates[index] = update;
    return { update };
  });
  if (result.error) return response.status(404).json({ error: result.error });
  response.json({ update: cleanUpdate(result.update) });
});

app.delete('/api/admin/updates/:id', requireAdmin, async (request, response) => {
  const result = await transactStore((nextStore) => {
    const previousLength = nextStore.updates.length;
    nextStore.updates = nextStore.updates.filter((item) => item.id !== request.params.id);
    return previousLength === nextStore.updates.length
      ? { persist: false, error: 'Update not found.' }
      : { removed: true };
  });
  if (result.error) return response.status(404).json({ error: result.error });
  response.json({ removed: true });
});

app.post('/api/admin/villas', requireAdmin, async (request, response) => {
  const villaInput = validVillaInput(request.body);
  if (!villaInput) return response.status(400).json({ error: 'Enter valid villa details and choose up to 10 valid photos.' });
  const result = await transactStore((nextStore) => {
    if (nextStore.villas.some((villa) => villa.name.toLocaleLowerCase() === villaInput.name.toLocaleLowerCase())) {
      return { persist: false, error: 'A villa with that name already exists.' };
    }
    const villa = { id: randomBytes(12).toString('hex'), ...villaInput };
    nextStore.villas.push(villa);
    notifyRegisteredGuests(nextStore, {
      kind: 'new_villa',
      title: 'A new villa is available',
      message: `${villa.name} has been added to the resort collection.`,
    });
    return { villa };
  });
  if (result.error) return response.status(409).json({ error: result.error });
  response.status(201).json({ villa: result.villa });
});

app.put('/api/admin/villas/:id', requireAdmin, async (request, response) => {
  const existingVilla = store.villas.find((villa) => villa.id === request.params.id);
  const existingImages = [
    ...(existingVilla?.images || []),
    ...(existingVilla?.image ? [existingVilla.image] : []),
  ];
  const villaInput = validVillaInput(request.body, existingImages);
  if (!villaInput) return response.status(400).json({ error: 'Enter valid villa details and choose up to 10 valid photos.' });
  const result = await transactStore((nextStore) => {
    const index = nextStore.villas.findIndex((villa) => villa.id === request.params.id);
    if (index < 0) return { persist: false, error: { status: 404, message: 'Villa not found.' } };
    if (nextStore.villas.some((villa) =>
      villa.id !== request.params.id && villa.name.toLocaleLowerCase() === villaInput.name.toLocaleLowerCase())) {
      return { persist: false, error: { status: 409, message: 'A villa with that name already exists.' } };
    }
    const previousName = nextStore.villas[index].name;
    const villa = { ...villaInput, id: request.params.id };
    nextStore.villas[index] = villa;
    if (previousName !== villa.name) {
      for (const booking of nextStore.bookings) {
        if (booking.stay === previousName) booking.stay = villa.name;
      }
      for (const reservation of nextStore.reservations) {
        if (reservation.stay === previousName) reservation.stay = villa.name;
      }
    }
    return { villa };
  });
  if (result.error) return response.status(result.error.status).json({ error: result.error.message });
  response.json({ villa: result.villa });
});

app.delete('/api/admin/villas/:id', requireAdmin, async (request, response) => {
  const result = await transactStore((nextStore) => {
    const index = nextStore.villas.findIndex((villa) => villa.id === request.params.id);
    if (index < 0) return { persist: false, error: 'Villa not found.' };
    const [villa] = nextStore.villas.splice(index, 1);
    return { removed: true, villa };
  });
  if (result.error) return response.status(404).json({ error: result.error });
  response.json({ removed: true });
});

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route not found.' });
});

app.use('/uploads', express.static(uploadsDirectory, { maxAge: '1d', immutable: true }));
app.use(express.static(path.join(__dirname, 'dist')));
app.get(/.*/, (_request, response) => response.sendFile(path.join(__dirname, 'dist', 'index.html')));

app.use((error, _request, response, next) => {
  console.error('Request failed:', error.message);
  if (response.headersSent) return next(error);
  response.status(error.status === 413 ? 413 : 500).json({
    error: error.status === 413
      ? 'The uploaded image must be 5 MB or smaller.'
      : 'The server could not complete that request. Please try again.',
  });
});

let serverInitialization;

export async function initializeServer() {
  if (!serverInitialization) {
    serverInitialization = (async () => {
      await initializeDatabase();
      console.log(`MySQL persistence enabled for database "${mysqlSettings.database}".`);
    })();
  }
  await serverInitialization;
}

async function startServer() {
  await initializeServer();
  app.listen(port, () => {
    console.log(`Solara Cove server listening on port ${port} (${adminPasswordHash ? 'admin login enabled' : 'admin login not configured'})`);
  });
}

export { app };

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch(async (error) => {
    console.error('Solara Cove server startup failed:', error.message);
    await databasePool.end();
    process.exitCode = 1;
  });
}
