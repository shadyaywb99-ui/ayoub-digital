# Portal beta

The three localized portal pages use Supabase Auth and PostgREST with a public publishable key. Access tokens stay in memory and are cleared on sign-out or leaving the page. RLS controls ownership and staff permissions on the server. No service-role key or customer data is committed.

This is an invite-only beta. Before advertising customer access, provision a verified staff account through Supabase Auth, grant staff membership to its verified user ID in portal_staff, test login and logout with two separate accounts, and configure a production SMTP service for external account verification and recovery. Default SMTP is limited to team addresses. Never disable verification to bypass this limit.

The portal does not replace the private accounting database and does not process payments. The existing public contact flow remains available. Do not enable the public navigation link until the acceptance tests pass.
