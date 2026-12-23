CREATE TABLE IF NOT EXISTS customers (
  id VARCHAR(24) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  phone VARCHAR(24) NOT NULL,
  password_salt BINARY(16) NOT NULL,
  password_hash BINARY(64) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  INDEX idx_customers_created_at (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS favorite_stays (
  owner_type ENUM('customer', 'visitor') NOT NULL,
  owner_id VARCHAR(24) NOT NULL,
  stay_id VARCHAR(24) NOT NULL,
  PRIMARY KEY (owner_type, owner_id, stay_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id VARCHAR(24) PRIMARY KEY,
  reference VARCHAR(32) NOT NULL UNIQUE,
  customer_id VARCHAR(24) NULL,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  stay VARCHAR(100) NOT NULL,
  checkin DATE NOT NULL,
  checkout DATE NOT NULL,
  guests TINYINT UNSIGNED NOT NULL,
  nightly_rate_php INT UNSIGNED NOT NULL,
  estimated_total_php BIGINT UNSIGNED NOT NULL,
  payment_method VARCHAR(100) NULL,
  payment_reference VARCHAR(100) NULL,
  payment_proof_id VARCHAR(40) NULL,
  status ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL,
  admin_note VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NULL,
  CONSTRAINT fk_bookings_customer FOREIGN KEY (customer_id)
    REFERENCES customers (id) ON DELETE SET NULL,
  INDEX idx_bookings_stay_dates (stay, checkin, checkout),
  INDEX idx_bookings_customer (customer_id),
  INDEX idx_bookings_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS app_notifications (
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
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reservations (
  id VARCHAR(24) PRIMARY KEY,
  stay VARCHAR(100) NOT NULL,
  checkin DATE NOT NULL,
  checkout DATE NOT NULL,
  note VARCHAR(200) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'reserved',
  INDEX idx_reservations_stay_dates (stay, checkin, checkout)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS website_updates (
  id VARCHAR(24) PRIMARY KEY,
  category VARCHAR(80) NOT NULL,
  title VARCHAR(140) NOT NULL,
  details VARCHAR(2000) NOT NULL DEFAULT '',
  published_date VARCHAR(40) NOT NULL,
  image VARCHAR(1000) NOT NULL,
  images_json TEXT NULL,
  position INT UNSIGNED NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS villa_prices (
  stay VARCHAR(100) PRIMARY KEY,
  nightly_rate_php INT UNSIGNED NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS villas (
  id VARCHAR(24) PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  detail VARCHAR(300) NOT NULL,
  nightly_rate_php INT UNSIGNED NOT NULL,
  image VARCHAR(1000) NOT NULL,
  images_json TEXT NULL,
  tag VARCHAR(100) NOT NULL,
  position INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_methods (
  id VARCHAR(24) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  account_name VARCHAR(120) NOT NULL,
  account_number VARCHAR(80) NOT NULL,
  qr_image VARCHAR(1000) NOT NULL,
  position INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_credentials (
  id TINYINT UNSIGNED PRIMARY KEY,
  password_salt BINARY(16) NOT NULL,
  password_hash BINARY(64) NOT NULL,
  updated_at DATETIME(3) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS app_migrations (
  migration_key VARCHAR(100) PRIMARY KEY,
  applied_at DATETIME(3) NOT NULL
) ENGINE=InnoDB;

