# Codes (credentials)

Code: `apps/api/src/modules/credentials/`, contracts `packages/contracts/src/credentials.ts`.
Requirements: FR-064 to FR-068, IMP-016, API-017. A code is a worksheet code or student card linked to
one student at a time. Values are stored as an HMAC-SHA256 hash with `CREDENTIAL_PEPPER` plus an
AES-256-GCM encrypted copy (`DATA_ENCRYPTION_KEY`); responses mask them to the last 3 characters unless
the caller holds `credentials.reveal` and asks for `reveal=true`.

Values are normalised with the center's `scan_pattern` before hashing: scanned input has the configured
prefix and suffix stripped, typed input does not (`input: "scanned"` or `"typed"`).

| Operation                            | Who                                                        | What it does / notable errors                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /students/{id}/credentials`     | `credentials.read`; `credentials.reveal` for `reveal=true` | The student's codes with state and assignment history.                                                                                                                                                                                                                                                                                                                       |
| `POST /students/{id}/credentials`    | `credentials.manage`                                       | Link a scanned or typed `value`, or `generate: true` for a new printable code; `activate` (default true). A value that breaks `scan_pattern` is 422; a value already in use is 409 `credential_value_in_use` (field code `credential_value_in_use_by_visible_student` names the owner when the caller can see them); the test-card value is 409 `credential_value_reserved`. |
| `POST /credentials/{id}/revocation`  | `credentials.manage`                                       | Body `reason` (`lost`, `damaged`, `replaced`, `withdrawn`, `issued_in_error` or `other`), optional `note` and `version`. The code is blocked immediately (the next scan is `revoked`).                                                                                                                                                                                       |
| `POST /credentials/{id}/state`       | `credentials.manage`                                       | Body `state` (`active`, `suspended` or `retired`), `reason`, optional `version`. 409 `invalid_credential_transition`.                                                                                                                                                                                                                                                        |
| `POST /credentials/{id}/replacement` | `credentials.manage`                                       | Revoke and issue a new code to the same student in one transaction (`reason` `lost`, `damaged` or `replaced`; a new `value` or `generate: true`). 201.                                                                                                                                                                                                                       |
| `POST /credentials/lookup`           | `credentials.read`                                         | Investigate a value at a center `{center_id, value, input?}`: format check, existence, owner (if visible). Center Staff do not hold `credentials.read` (403).                                                                                                                                                                                                                |

<!-- example: POST /api/v1/students/{id}/credentials request -->

```json
{ "kind": "worksheet_code", "generate": true, "activate": true }
```
