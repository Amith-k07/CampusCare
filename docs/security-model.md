# Security model

- Never put `SUPABASE_SERVICE_ROLE_KEY` or any private credential in `apps/web`.
- Private evidence is served only with time-limited signed URLs after both API and RLS authorization.
- Anonymous reports use an unguessable tracking secret and cannot retain a linkable reporter identity.
- Committee access is role- and assignment-aware. Internal discussions are never available to students.
- All changing privileged actions will create audit-log entries and be rate-limited in the Express API.
- SOS acknowledgement is recorded only after a real responder action; delivery attempts are not represented as acknowledgement.
