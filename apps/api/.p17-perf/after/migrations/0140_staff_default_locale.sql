-- 0140 Per-center default language of the staff interface (FR-106, TC-LOC-001; completeness audit
-- gap 8). Forward-only.
--
-- staff_user.locale stays the stored language (NOT NULL, default 'bn'). locale_saved records whether
-- the user chose it (sign-in page or header switch, PATCH /users/me; or an administrator set it
-- explicitly on the account). Until then the staff interface follows the `staff_default_locale`
-- setting of the user's center (a single center in scope), else the global value.
ALTER TABLE staff_user ADD COLUMN locale_saved boolean NOT NULL DEFAULT false;

-- Existing accounts: a language is "saved" when it differs from the old built-in default or the user
-- changed it before (user.locale_changed is audited by PATCH /users/me).
UPDATE staff_user u
   SET locale_saved = true
 WHERE u.locale <> 'bn'
    OR EXISTS (SELECT 1 FROM audit_event a
                WHERE a.action = 'user.locale_changed' AND a.object_type = 'staff_user'
                  AND a.object_id = u.user_id);

-- Values mirror packages/contracts/src/settings.ts (core/db/migrations.test.ts asserts they match).
INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
VALUES (NULL, 'staff_default_locale', '"bn"'::jsonb, '2026-01-01T00:00:00Z'::timestamptz, 'seed',
        'PROVISIONAL - FR-106 / DOC-052: Bangla and English staff interface with a per-center default');
