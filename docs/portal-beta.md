# Portal beta

The three localized portal pages use Supabase Auth and PostgREST with a public publishable key. Access tokens stay in memory and are cleared on sign-out or leaving the page. RLS controls ownership and staff permissions on the server. No service-role key or customer data is committed.

This is an invite-only beta. Before advertising customer access, provision a verified staff account through Supabase Auth, grant staff membership to its verified user ID in portal_staff, test login and logout with two separate accounts, and configure a production SMTP service for external account verification and recovery. Default SMTP is limited to team addresses. Never disable verification to bypass this limit.

The portal does not replace the private accounting database and does not process payments. The existing public contact flow remains available. Do not enable the public navigation link until the acceptance tests pass.

## Request workspace

Apply the additive migration in supabase/migrations to the existing portal schema. Keep ayoub-deliveries private. Run supabase/tests/portal-isolation.sql with a database administrator in a test environment. It uses temporary fixtures and rolls back. Check the bucket privacy and verify that no fixtures remain.

Run node scripts/check-site.mjs and node --test scripts/*.test.mjs. The simulated workspace covers three languages and both roles. Before opening access, verify a real staff upload (PNG, JPEG or PDF up to 5 MiB), owner download and denial to a separate client. Confirm a quote once and check that a second choice is unavailable. Test a ticket and staff response. Lists currently show up to 100 documents, tickets and files per request. A quote decision records a preference only. No signing or payment processing is performed.

## Acceptance checks, 2026-12-13

A verified owner session loaded staff controls. A separate administrator-provisioned QA account signed in by password and submitted a noncommercial request. Staff uploaded a 686-byte PDF, which the QA account downloaded. Both SHA-256 digests matched. This exercise did not verify external email delivery. Auth returned HTTP 429 on the separate email attempt. Keep public navigation disabled pending a delivered external invitation and a successful login from that invitation.

The interface now distinguishes throttling and saved changes followed by a failed refresh. Delivery links show type and local date, newest first. Staff membership lookup filters by current user ID.
