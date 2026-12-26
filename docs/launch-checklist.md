# NOVA ROW — delivery and launch checklist

## Current scope

The multilingual frontend runs on GitHub Pages. Direct submission requires consent and contact details and posts to the company API. Confirm receipt only when the API returns a lead ID. Email and WhatsApp open drafts for the visitor to send. Product demonstrations use sample data.

Use [the Instagram campaign link](https://shadyaywb99-ui.github.io/ayoub-digital/?src=instagram#campaign) for profile traffic. For a controlled acceptance test, check that the receipt ID matches one entry in the company dashboard with source `instagram`. Retry unchanged after an interrupted response and check that the same ID returns. Verify the private project link separately from the Supabase sign-in page.

## Development

- Serve this directory locally with `python -m http.server 8000` and open http://localhost:8000/.
- Keep work in focused feature branches with one purpose per pull request.
- Before merging, review all three languages at mobile and desktop widths; check keyboard navigation and reduced-motion preferences.
- Run `node scripts/check-site.mjs` with Node.js 20 or newer. This checks local HTML references, language attributes and duplicate IDs, not browser behavior.
- After merge, check GitHub Pages deployment and repeat the contact flow on the public URL.

## Launch readiness

| Area | Acceptance criterion |
| --- | --- |
| Public site | Three languages, working internal links, mobile layout and quote draft |
| Sales | Clear service scope, written quote, real pipeline and a completed customer handoff |
| Client portal | HTTPS backend, persistent database, authenticated administration, customer isolation and tested restore |
| Billing | Verified payment eligibility, real payment and refund test, accounting records |
| Operations | Restricted admin access, documented contracts, customer support and incident response |
| Products | Separate production requirements, security review, data backup, acceptance tests |
| Marketing | Consented contacts, approved content and measured inquiries; no fabricated metrics |
| Legal and privacy | Confirm applicable business registration, disclosures and data handling before launch |

## Data boundary

Never commit live customer records, financial data, database files, credentials, access tokens or environment files to this public repository. Keep the administration system and its data on restricted infrastructure. Do not configure `portal-config.js` until a secure public HTTPS portal has been deployed and verified.

## Manual acceptance checks

1. Visit each language and switch language on each main page.
2. Open each prototype, change quantities or booking state and reset.
3. Follow the prototype inquiry link and verify the service, request text and selected language.
4. Fill a name, brief, optional budget and timeframe. Preview and copy the draft. Test contact app navigation without sending test messages.
5. Verify the privacy page and all service links. Confirm that the customer portal link stays hidden when its URL is unset.
6. Review keyboard navigation, focus visibility, 320px mobile layout, and reduced motion.
