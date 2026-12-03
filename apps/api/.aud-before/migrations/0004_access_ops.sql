-- 0004 Access and operations support tables: staff sessions, sign-in attempts, break-glass grants,
-- job queue, live feed, station status log, retention bookkeeping.

-- Server-side staff sessions (IMP-006, FR-074, FR-075). The cookie carries a random token; only its
-- SHA-256 is stored.
CREATE TABLE staff_session (
  session_id          uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  token_hash          bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
  user_id             uuid NOT NULL REFERENCES staff_user (user_id),
  mfa_state           text NOT NULL CHECK (mfa_state IN ('not_required', 'pending_verification', 'pending_enrolment', 'verified')),
  mfa_verified_at     timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  last_seen_at        timestamptz NOT NULL DEFAULT now(),
  absolute_expires_at timestamptz NOT NULL,
  ended_at            timestamptz,
  end_reason          text CHECK (end_reason IS NULL OR end_reason IN ('sign_out', 'idle_timeout', 'absolute_timeout', 'user_deactivated', 'password_changed', 'mfa_reset', 'role_changed', 'admin_revoked')),
  ip                  text CHECK (ip IS NULL OR char_length(ip) <= 64),
  user_agent          text CHECK (user_agent IS NULL OR char_length(user_agent) <= 200),
  CONSTRAINT staff_session_end_consistent CHECK ((ended_at IS NULL) = (end_reason IS NULL)),
  CONSTRAINT staff_session_expiry CHECK (absolute_expires_at > created_at)
);
CREATE INDEX staff_session_user_active_idx ON staff_session (user_id) WHERE ended_at IS NULL;
CREATE INDEX staff_session_expiry_idx ON staff_session (absolute_expires_at) WHERE ended_at IS NULL;

-- Sign-in attempts for throttling and lockout (SEC-012, T-16) and the security event log (SEC-028).
CREATE TABLE login_attempt (
  attempt_id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  login_norm     text NOT NULL CHECK (char_length(login_norm) <= 64),
  user_id        uuid REFERENCES staff_user (user_id),
  ip             text CHECK (ip IS NULL OR char_length(ip) <= 64),
  succeeded      boolean NOT NULL,
  failure_reason text CHECK (failure_reason IS NULL OR failure_reason IN ('bad_credentials', 'unknown_login', 'deactivated', 'locked', 'throttled', 'mfa_failed')),
  attempted_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_attempt_user_idx ON login_attempt (user_id, attempted_at) WHERE user_id IS NOT NULL;
CREATE INDEX login_attempt_ip_idx ON login_attempt (ip, attempted_at);
CREATE INDEX login_attempt_time_idx ON login_attempt (attempted_at);

-- Break-glass support access (FR-077): time-boxed, reasoned, audited, visible to HQ.
CREATE TABLE break_glass_grant (
  grant_id   uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  user_id    uuid NOT NULL REFERENCES staff_user (user_id),
  center_id  uuid REFERENCES center (center_id),
  reason     text NOT NULL CHECK (char_length(reason) BETWEEN 10 AND 500),
  ticket_ref text CHECK (ticket_ref IS NULL OR char_length(ticket_ref) <= 64),
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  ended_at   timestamptz,
  ended_by   uuid REFERENCES staff_user (user_id),
  CONSTRAINT break_glass_window CHECK (expires_at > granted_at AND expires_at <= granted_at + interval '4 hours'),
  CONSTRAINT break_glass_end_consistent CHECK (ended_at IS NULL OR ended_at >= granted_at)
);
CREATE INDEX break_glass_user_idx ON break_glass_grant (user_id, expires_at);
CREATE INDEX break_glass_time_idx ON break_glass_grant (granted_at);

-- Database-backed job queue (IMP-013): workers claim with FOR UPDATE SKIP LOCKED.
CREATE TABLE job (
  job_id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name         text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  payload      jsonb NOT NULL DEFAULT '{}'::jsonb,
  center_id    uuid REFERENCES center (center_id),
  status       text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'dead')),
  run_at       timestamptz NOT NULL DEFAULT now(),
  attempts     integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
  dedupe_key   text CHECK (dedupe_key IS NULL OR char_length(dedupe_key) <= 200),
  locked_by    text,
  locked_at    timestamptz,
  last_error   text,
  result       jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  started_at   timestamptz,
  finished_at  timestamptz
);
CREATE UNIQUE INDEX job_dedupe_key ON job (dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX job_ready_idx ON job (run_at) WHERE status = 'queued';
CREATE INDEX job_running_idx ON job (locked_at) WHERE status = 'running';
CREATE INDEX job_name_idx ON job (name, created_at);

-- Live feed for SSE replay (IMP-012): bigserial id = SSE id; retained ~24 h.
CREATE TABLE live_feed (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  center_id  uuid NOT NULL REFERENCES center (center_id),
  event_type text NOT NULL CHECK (event_type IN ('scan', 'session.opened', 'session.closed', 'session.updated', 'station.status', 'attention.changed')),
  data       jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX live_feed_center_idx ON live_feed (center_id, id);
CREATE INDEX live_feed_time_idx ON live_feed (created_at);

-- Station status history (readiness changes, stale/recovered, heartbeats summary; FR-079..FR-083).
CREATE TABLE station_status_log (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  device_id           uuid NOT NULL REFERENCES device (device_id),
  center_id           uuid NOT NULL REFERENCES center (center_id),
  event               text NOT NULL CHECK (event IN ('heartbeat', 'readiness_changed', 'stale', 'recovered', 'enrolled', 'revoked', 'self_test')),
  readiness           text,
  queue_depth         integer,
  persistence_granted boolean,
  clock_offset_s      integer,
  app_version         text,
  detail              jsonb,
  at                  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX station_status_log_device_idx ON station_status_log (device_id, at);
CREATE INDEX station_status_log_center_idx ON station_status_log (center_id, at);

-- Retention bookkeeping (DOC-013 §18; privacy/ops jobs record every purge run).
CREATE TABLE retention_run (
  run_id        uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  policy        text NOT NULL CHECK (char_length(policy) BETWEEN 1 AND 60),
  cutoff        timestamptz NOT NULL,
  rows_affected bigint NOT NULL DEFAULT 0,
  status        text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'failed')),
  detail        jsonb,
  started_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz
);
CREATE INDEX retention_run_policy_idx ON retention_run (policy, started_at);
