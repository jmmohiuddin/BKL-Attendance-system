-- 0141 Personal symbol confirmation (FR-034 confirmation mode 'symbol', OQ-021, TC-CHD-012;
-- completeness audit gap 6). Forward-only.
--
-- student.symbol: optional code from the fixed, documented set STUDENT_SYMBOLS
-- (packages/contracts/src/enums.ts). The station shows the picture for it on arrival and departure
-- when the center's confirmation_mode is 'symbol'. The format is checked here; the API checks the
-- value against the set and against the `allowed_student_symbols` setting (HQ narrows the set after
-- the educator review, DOC-052 §11). Not unique: a symbol is a confirmation cue, never a credential.
ALTER TABLE student
  ADD COLUMN symbol text CONSTRAINT student_symbol_format CHECK (symbol IS NULL OR symbol ~ '^[a-z][a-z_]{1,31}$');

-- The offline roster carries the symbol so a station can confirm in 'symbol' mode without the
-- server. A tombstone keeps no personal data (DATA-023 minimal roster).
ALTER TABLE roster_entry ADD COLUMN symbol text;
ALTER TABLE roster_entry
  ADD CONSTRAINT roster_entry_symbol_tombstone CHECK (NOT removed OR symbol IS NULL);

-- Values mirror packages/contracts/src/settings.ts (core/db/migrations.test.ts asserts they match).
INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
VALUES (NULL, 'allowed_student_symbols',
        '["mango","jackfruit","banana","pineapple","boat","fish","water_lily","sun","tree","leaf","bird","duck","butterfly","elephant","rabbit","cat","kite","ball","umbrella","house"]'::jsonb,
        '2026-01-01T00:00:00Z'::timestamptz, 'seed',
        'PROVISIONAL - FR-034 / DOC-052 §11: personal symbols are literal, culturally neutral pictures (OQ-021); educator review pending');
