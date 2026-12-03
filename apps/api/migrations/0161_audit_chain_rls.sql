-- 0161 Row-level security on the audit chain tables added by 0160 (finding F-3; SEC-020, DATA-013,
-- NFR-065). Owned by core/audit.
--
-- 0160 was already committed without these policies, so they are added here instead of editing 0160
-- (an applied migration whose checksum changes is refused by the migration runner).
--
-- Both tables carry center_id; like every other center-column table they are visible to the
-- application role only inside the caller's center scope. center_id NULL in audit_digest_chain is the
-- global chain's head of the day, visible and writable only with the all-centers scope (the digest job).
-- The SECURITY DEFINER chain functions of 0160 run as the owner and are not affected.

ALTER TABLE audit_center_chain_head ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_center_chain_head_read ON audit_center_chain_head FOR SELECT TO bkl_app
  USING (bkl_center_visible(center_id));

ALTER TABLE audit_digest_chain ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_digest_chain_read ON audit_digest_chain FOR SELECT TO bkl_app
  USING (bkl_center_visible(center_id));
CREATE POLICY audit_digest_chain_append ON audit_digest_chain FOR INSERT TO bkl_app
  WITH CHECK (bkl_center_visible(center_id));
