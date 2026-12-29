-- ============================================================================
-- MealMitar — MySQL 8 Normalized 3NF Database Schema (InnoDB, ACID-Compliant)
-- Pilot Area: Hyderabad, Sindh, Pakistan (UTC stored, Asia/Karachi displayed)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS mealmitar_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mealmitar_db;

-- 1. Core Users & Authentication
CREATE TABLE IF NOT EXISTS users (
  user_id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name        VARCHAR(120)    NOT NULL,
  email            VARCHAR(191)    NOT NULL,
  password_hash    VARCHAR(255)    NOT NULL,
  phone            VARCHAR(25)     NOT NULL,
  role             ENUM('DONOR', 'RECIPIENT', 'NGO', 'VOLUNTEER', 'ADMIN') NOT NULL,
  account_status   ENUM('ACTIVE', 'SUSPENDED', 'DEACTIVATED') NOT NULL DEFAULT 'ACTIVE',
  default_address  VARCHAR(255)    NULL,
  default_lat      DECIMAL(9,6)    NULL,
  default_lng      DECIMAL(9,6)    NULL,
  intake_capacity  INT UNSIGNED    NOT NULL DEFAULT 5,
  no_show_count    INT UNSIGNED    NOT NULL DEFAULT 0,
  created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_status (role, account_status),
  KEY idx_users_lat_lng (default_lat, default_lng)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Donor Profiles (1:1 for Donor-specific attributes, 3NF)
CREATE TABLE IF NOT EXISTS donor_profiles (
  user_id             BIGINT UNSIGNED NOT NULL,
  donor_type          ENUM('INDIVIDUAL', 'COMMERCIAL') NOT NULL DEFAULT 'INDIVIDUAL',
  business_name       VARCHAR(150)    NULL,
  business_address    VARCHAR(255)    NULL,
  is_founding_partner TINYINT(1)      NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_donor_profiles_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. NGO / Charity / Shelter Organizations (1:1 for NGO role)
CREATE TABLE IF NOT EXISTS ngo_organizations (
  org_id                   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id                  BIGINT UNSIGNED NOT NULL,
  organization_name        VARCHAR(160)    NOT NULL,
  registration_number      VARCHAR(100)    NOT NULL,
  organization_type        ENUM('NGO', 'CHARITY', 'SHELTER', 'ORPHANAGE', 'SOUP_KITCHEN') NOT NULL DEFAULT 'NGO',
  intake_capacity_servings INT UNSIGNED    NOT NULL DEFAULT 50,
  service_area             VARCHAR(150)    NOT NULL DEFAULT 'Hyderabad, Sindh',
  verification_status      ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  reviewed_by              BIGINT UNSIGNED NULL,
  reviewed_at              DATETIME        NULL,
  rejection_reason         VARCHAR(500)    NULL,
  created_at               DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at               DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (org_id),
  UNIQUE KEY uq_ngo_user (user_id),
  KEY idx_ngo_verification_status (verification_status),
  CONSTRAINT fk_ngo_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_ngo_reviewer
    FOREIGN KEY (reviewed_by) REFERENCES users (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. NGO Credential Documents (1:N, stored privately outside webroot)
CREATE TABLE IF NOT EXISTS ngo_documents (
  doc_id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  org_id            BIGINT UNSIGNED NOT NULL,
  document_type     VARCHAR(80)     NOT NULL,
  file_path         VARCHAR(255)    NOT NULL,
  original_filename VARCHAR(200)    NOT NULL,
  mime_type         VARCHAR(100)    NOT NULL,
  uploaded_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (doc_id),
  KEY idx_ngo_docs_org (org_id),
  CONSTRAINT fk_ngo_docs_org
    FOREIGN KEY (org_id) REFERENCES ngo_organizations (org_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Food Categories Lookup Table (3NF)
CREATE TABLE IF NOT EXISTS food_categories (
  category_id             SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name                    VARCHAR(60)       NOT NULL,
  default_shelf_life_hours DECIMAL(4,1)     NOT NULL DEFAULT 4.0,
  is_perishable           TINYINT(1)        NOT NULL DEFAULT 1,
  PRIMARY KEY (category_id),
  UNIQUE KEY uq_food_categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Surplus Food Listings
CREATE TABLE IF NOT EXISTS food_listings (
  listing_id           BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT,
  donor_id             BIGINT UNSIGNED   NOT NULL,
  category_id          SMALLINT UNSIGNED NOT NULL,
  title                VARCHAR(150)      NOT NULL,
  description          TEXT              NULL,
  quantity_value       DECIMAL(8,2)      NOT NULL,
  quantity_unit        ENUM('SERVINGS', 'KG', 'PACKS', 'TRAYS') NOT NULL DEFAULT 'SERVINGS',
  estimated_servings   INT UNSIGNED      NOT NULL,
  is_bulk              TINYINT(1)        NOT NULL DEFAULT 0,
  dietary_type         ENUM('VEG', 'NON_VEG', 'MIXED') NOT NULL DEFAULT 'MIXED',
  image_url            VARCHAR(255)      NULL,
  schedule_type        ENUM('INSTANT', 'RECURRING') NOT NULL DEFAULT 'INSTANT',
  recurrence_pattern   VARCHAR(100)      NULL,
  food_condition       ENUM('FRESHLY_COOKED', 'PACKAGED_SEALED', 'BAKERY_DAY_OLD', 'REFRIGERATED', 'RAW_PRODUCE') NOT NULL DEFAULT 'FRESHLY_COOKED',
  prepared_at          DATETIME          NULL,
  pickup_address       VARCHAR(255)      NOT NULL,
  pickup_lat           DECIMAL(9,6)      NOT NULL,
  pickup_lng           DECIMAL(9,6)      NOT NULL,
  pickup_instructions  VARCHAR(255)      NULL,
  collection_deadline  DATETIME          NOT NULL,
  status               ENUM('AVAILABLE', 'RESERVED', 'COMPLETED', 'EXPIRED', 'REMOVED', 'MODERATED_REMOVED') NOT NULL DEFAULT 'AVAILABLE',
  moderation_note      VARCHAR(255)      NULL,
  created_at           DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (listing_id),
  KEY idx_listings_status_deadline (status, collection_deadline),
  KEY idx_listings_lat_lng (pickup_lat, pickup_lng),
  KEY idx_listings_donor_created (donor_id, created_at),
  KEY idx_listings_category (category_id),
  CONSTRAINT fk_listings_donor
    FOREIGN KEY (donor_id) REFERENCES users (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_listings_category
    FOREIGN KEY (category_id) REFERENCES food_categories (category_id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Claims / Reservations (ACID Row-Locked + Single Active Claim Lock)
CREATE TABLE IF NOT EXISTS claims (
  claim_id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  listing_id          BIGINT UNSIGNED NOT NULL,
  claimant_id         BIGINT UNSIGNED NOT NULL,
  needs_volunteer     TINYINT(1)      NOT NULL DEFAULT 0,
  status              ENUM('ACTIVE_HOLD', 'COMPLETED', 'EXPIRED', 'CANCELLED', 'NO_SHOW') NOT NULL DEFAULT 'ACTIVE_HOLD',
  hold_expires_at     DATETIME        NOT NULL,
  pickup_code         CHAR(6)         NOT NULL,
  delivery_otp        CHAR(6)         NULL,
  pickup_verified_at  DATETIME        NULL,
  delivery_photo_url  VARCHAR(255)    NULL,
  claimed_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at        DATETIME        NULL,
  cancelled_at        DATETIME        NULL,
  active_listing_lock BIGINT UNSIGNED NULL COMMENT 'Equals listing_id while ACTIVE_HOLD, NULL otherwise; UNIQUE enforces single active claim',
  PRIMARY KEY (claim_id),
  UNIQUE KEY uq_one_active_claim_per_listing (active_listing_lock),
  KEY idx_claims_status_expires (status, hold_expires_at),
  KEY idx_claims_claimant_status (claimant_id, status),
  KEY idx_claims_listing (listing_id),
  CONSTRAINT fk_claims_listing
    FOREIGN KEY (listing_id) REFERENCES food_listings (listing_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_claims_claimant
    FOREIGN KEY (claimant_id) REFERENCES users (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Volunteer Handoff Tasks (pickup address derived via claims -> food_listings for 3NF)
CREATE TABLE IF NOT EXISTS volunteer_tasks (
  task_id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  claim_id        BIGINT UNSIGNED NOT NULL,
  volunteer_id    BIGINT UNSIGNED NULL,
  dropoff_address VARCHAR(255)    NOT NULL,
  dropoff_lat     DECIMAL(9,6)    NULL,
  dropoff_lng     DECIMAL(9,6)    NULL,
  status          ENUM('OPEN', 'ASSIGNED', 'PICKED_UP', 'DELIVERED', 'CANCELLED') NOT NULL DEFAULT 'OPEN',
  handoff_notes   VARCHAR(255)    NULL,
  assigned_at     DATETIME        NULL,
  picked_up_at    DATETIME        NULL,
  delivered_at    DATETIME        NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (task_id),
  KEY idx_volunteer_tasks_status_created (status, created_at),
  KEY idx_volunteer_tasks_volunteer_status (volunteer_id, status),
  KEY idx_volunteer_tasks_claim (claim_id),
  CONSTRAINT fk_volunteer_tasks_claim
    FOREIGN KEY (claim_id) REFERENCES claims (claim_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_volunteer_tasks_volunteer
    FOREIGN KEY (volunteer_id) REFERENCES users (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Completed Donation Records & Standardized Impact Tracking
CREATE TABLE IF NOT EXISTS donation_records (
  donation_id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  listing_id                BIGINT UNSIGNED NOT NULL,
  claim_id                  BIGINT UNSIGNED NOT NULL,
  donor_id                  BIGINT UNSIGNED NOT NULL,
  recipient_id              BIGINT UNSIGNED NOT NULL,
  volunteer_id              BIGINT UNSIGNED NULL,
  quantity_value            DECIMAL(8,2)    NOT NULL,
  quantity_unit             ENUM('SERVINGS', 'KG', 'PACKS', 'TRAYS') NOT NULL,
  meals_rescued             INT UNSIGNED    NOT NULL,
  estimated_waste_diverted_kg DECIMAL(8,2)  NOT NULL,
  conversion_rule_version   VARCHAR(25)     NOT NULL DEFAULT 'v1.0-0.4kg',
  completed_at              DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (donation_id),
  UNIQUE KEY uq_donation_listing (listing_id),
  UNIQUE KEY uq_donation_claim (claim_id),
  KEY idx_donation_completed_at (completed_at),
  KEY idx_donation_donor (donor_id),
  KEY idx_donation_recipient (recipient_id),
  CONSTRAINT fk_donation_listing
    FOREIGN KEY (listing_id) REFERENCES food_listings (listing_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_donation_claim
    FOREIGN KEY (claim_id) REFERENCES claims (claim_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_donation_donor
    FOREIGN KEY (donor_id) REFERENCES users (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_donation_recipient
    FOREIGN KEY (recipient_id) REFERENCES users (user_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_donation_volunteer
    FOREIGN KEY (volunteer_id) REFERENCES users (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. In-App Notifications
CREATE TABLE IF NOT EXISTS notifications (
  notification_id     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             BIGINT UNSIGNED NOT NULL,
  event_type          ENUM(
    'NEW_NEARBY_LISTING',
    'CLAIM_CONFIRMED',
    'CLAIM_EXPIRED',
    'CLAIM_CANCELLED',
    'DONATION_COMPLETED',
    'VOLUNTEER_ASSIGNED',
    'VOLUNTEER_UPDATE',
    'NGO_APPROVED',
    'NGO_REJECTED',
    'LISTING_MODERATED'
  ) NOT NULL,
  title               VARCHAR(120)    NOT NULL,
  message             VARCHAR(500)    NOT NULL,
  related_entity_type ENUM('LISTING', 'CLAIM', 'TASK', 'NGO', 'DONATION') NULL,
  related_entity_id   BIGINT UNSIGNED NULL,
  is_read             TINYINT(1)      NOT NULL DEFAULT 0,
  created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notification_id),
  KEY idx_notif_user_unread (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Audit Logs (Listings, Claims, Volunteer Tasks, Admin Moderation)
CREATE TABLE IF NOT EXISTS audit_logs (
  log_id      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_id    BIGINT UNSIGNED NULL,
  entity_type ENUM('LISTING', 'CLAIM', 'VOLUNTEER_TASK', 'NGO_ORG', 'USER') NOT NULL,
  entity_id   BIGINT UNSIGNED NOT NULL,
  action      VARCHAR(60)     NOT NULL,
  old_status  VARCHAR(40)     NULL,
  new_status  VARCHAR(40)     NULL,
  details     JSON            NULL,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (log_id),
  KEY idx_audit_entity (entity_type, entity_id, created_at),
  CONSTRAINT fk_audit_actor
    FOREIGN KEY (actor_id) REFERENCES users (user_id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. JWT Token Revocation Blocklist (Logout support)
CREATE TABLE IF NOT EXISTS jwt_blocklist (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  jti        VARCHAR(64)     NOT NULL,
  user_id    BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME        NOT NULL,
  revoked_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_jwt_blocklist_jti (jti),
  KEY idx_jwt_blocklist_expires (expires_at),
  CONSTRAINT fk_jwt_blocklist_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Partner Onboarding Applications
CREATE TABLE IF NOT EXISTS partner_applications (
  application_id       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  organization_name    VARCHAR(160)    NOT NULL,
  partner_type         ENUM('RESTAURANT','BAKERY','EVENT_HALL','RELIGIOUS_KITCHEN','NGO_SHELTER','INSTITUTION') NOT NULL DEFAULT 'RESTAURANT',
  frequency            ENUM('ONE_TIME','RECURRING') NOT NULL DEFAULT 'RECURRING',
  hyderabad_address    VARCHAR(255)    NOT NULL,
  contact_name         VARCHAR(120)    NOT NULL,
  contact_phone        VARCHAR(30)     NOT NULL,
  avg_surplus_capacity INT UNSIGNED    NOT NULL DEFAULT 25,
  notes                VARCHAR(500)    NULL,
  status               ENUM('PENDING','CONTACTED','ONBOARDED') NOT NULL DEFAULT 'PENDING',
  created_at           DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (application_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Volunteer Registration Applications
CREATE TABLE IF NOT EXISTS volunteer_applications (
  application_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name      VARCHAR(120)    NOT NULL,
  phone          VARCHAR(30)     NOT NULL,
  hyderabad_zone VARCHAR(120)    NOT NULL,
  vehicle_type   ENUM('BIKE','CAR','ON_FOOT') NOT NULL DEFAULT 'BIKE',
  availability   VARCHAR(120)    NOT NULL,
  notes          VARCHAR(400)    NULL,
  created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (application_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Newsletter Subscribers
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  subscriber_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email         VARCHAR(191)    NOT NULL,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (subscriber_id),
  UNIQUE KEY uq_newsletter_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
