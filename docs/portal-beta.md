# Portal beta

The three localized portal pages use Supabase Auth and PostgREST with a public publishable key. Access tokens stay in memory and are cleared on sign-out or leaving the page. RLS controls ownership and staff permissions on the server. No service-role key or customer data is committed.

The public beta offers email link registration. Keep confirmation enabled. Staff privileges require separate provisioning for a verified owner. Set AYOUB_PUBLIC_PORTAL to false in portal-config.js to hide navigation and stop new registrations from this UI. To pause registration at the service level use the Auth signup setting.

The portal does not replace the private accounting database and does not process payments. The existing public contact flow remains available.

## Request workspace

Apply the additive migration in supabase/migrations to the existing portal schema. Keep ayoub-deliveries private. Run supabase/tests/portal-isolation.sql with a database administrator in a test environment. It uses temporary fixtures and rolls back. Check the bucket privacy and verify that no fixtures remain.

Run node scripts/check-site.mjs and node --test scripts/*.test.mjs. The simulated workspace covers three languages and both roles. Before opening access, verify a real staff upload (PNG, JPEG or PDF up to 5 MiB), owner download and denial to a separate client. Confirm a quote once and check that a second choice is unavailable. Test a ticket and staff response. Lists currently show up to 100 documents, tickets and files per request. A quote decision records a preference only. No signing or payment processing is performed.

## Acceptance checks, 2026-12-13

A verified owner session loaded staff controls. A separate administrator-provisioned QA account signed in by password and submitted a noncommercial request. Staff uploaded a 686-byte PDF, which the QA account downloaded. Both SHA-256 digests matched. This exercise did not verify external email delivery. Auth returned HTTP 429 on the separate email attempt. Public navigation remained disabled at that stage.

The interface now distinguishes throttling and saved changes followed by a failed refresh. Delivery links show type and local date, newest first. Staff membership lookup filters by current user ID.

## Public beta, 2026-12-13

Custom Gmail SMTP was saved and verified by a message to a non-team plus address on the same mailbox. The link opened the published portal, confirmed a new non-staff account and displayed no other customer requests. Logout returned to the login form. This does not measure delivery to other providers. Monitor bounces and rate limits. The three languages share the configured Supabase callback, which opens in Arabic.

## Manual bank transfer and release, 2026-12-16

A request has at most one final invoice with a positive amount. The verified company owner (not ordinary staff) manually enters the exact received amount, currency and unique bank transaction reference after checking their bank account. The bank reference is private; only invoice identity and confirmation time are exposed to authorized portal users. The confirmation cannot be edited or deleted via the portal. A correction, refund, or split-payment workflow requires a separate administrative process; no bank API is connected.

Staff can stage delivery documents and files before payment. Database policies deny customer access to both until owner confirmation, even when a direct Storage API URL is used. This also applies to previously uploaded but unconfirmed files. Staff can still prepare and review work. Invoice details can include bank transfer instructions; do not enter bank credentials. The workspace shows the payment state in Arabic, English and German.

The rollback-only SQL acceptance test requires an isolated QA request and a pre-staged delivery file with no invoice or payment; do not run it on a populated customer project. The live database check used a test request and rolled back. It checked the owner, ordinary staff, customer and unrelated user, including rejection of an incorrect amount. No actual payment was confirmed. Frontend VM checks cover the three localized workspaces and five payment states. The quality review, project execution, and automatic owner notifications still need an actual agent/job runtime; this gate is not proof of those systems.
