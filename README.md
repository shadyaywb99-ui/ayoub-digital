# NOVA ROW

Independent Arabic and English frontend development by Shadi Ayoub.

[Explore the property campaign package](https://shadyaywb99-ui.github.io/ayoub-digital/?src=github&lang=en#campaign) · [اطلب عرضاً لصفحة عقارية](https://shadyaywb99-ui.github.io/ayoub-digital/?src=github#campaign)

Try [Dar](https://shadyaywb99-ui.github.io/dar-apartments/). Filter rental listings, switch languages and share a property. The [management demo](https://shadyaywb99-ui.github.io/dar-apartments/admin/) uses sample data stored in your browser.

For a written quote, email shadyaywb99@gmail.com with the property type, available languages and campaign date. Please omit personal client information.

## Development and launch

See [the delivery and launch checklist](docs/launch-checklist.md) for development workflow, validation and production readiness. Run `node scripts/check-site.mjs` to check static references.

## NOVA ROW AI Studio

[Open the global Studio](https://shadyaywb99-ui.github.io/ayoub-digital/nova-ai/welcome-v3.html?lang=en) · [العربية](https://shadyaywb99-ui.github.io/ayoub-digital/nova-ai/welcome-v3.html?lang=ar). Six interface/report languages (AR, EN, DE, FR, ES, TR), four workflow modules, rule-based extraction, local records, JSON import/export, and opt-in outbound web/map research. Original supplied field values are preserved rather than translated. The public website runs without a paid LLM or server database. Do not enter sensitive personal data. A shareable link does not include record contents. Run `node nova-ai/engine.test.mjs` for extraction, locale and backup assertions. The service worker provides an optional offline application shell after a successful online visit.

Version 3: [public landing](https://shadyaywb99-ui.github.io/ayoub-digital/nova-ai/welcome-v3.html) and [versioned workspace](https://shadyaywb99-ui.github.io/ayoub-digital/nova-ai/global-v3.html). Optional on-device browser model (capability/language/device dependent; no remote inference API), explicit download consent, review-only outputs, private email preview for custom-project enquiry and feedback. No background sending or user accounts. Run `node nova-ai/v3.test.mjs` for assistant mocks, localized workflows and message preparation. Live model inference must be validated on a compatible device; unavailable devices retain the rule-based workflow.
