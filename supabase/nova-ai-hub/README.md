# NOVA ROW AI Hub — cloud activation and operating notes

The AI Hub uses a separate Supabase project (project ref: uxadtwyqwnpelgggxeui; EU Central).
The legacy NOVA ROW client portal is unaffected.

## Deploy status

The `nova-ai-hub` Edge Function and quota/entitlement schema have been deployed.
They deny unconfirmed or unauthenticated inference requests, restrict application origin, limit input and output and apply atomic per-user and shared quotas. All quota tables use RLS; only the service role can read/write them, and only the service role can invoke the quota function. No prompt or response is written to these tables.

## Activate Gemini

1. Obtain a legitimate Gemini Developer API key at https://aistudio.google.com/apikey in the company's Google Cloud project, after reviewing the provider terms, availability and actual usage/billing settings. Do not send the key in chat, commit it, or put it in public JavaScript.
2. In https://supabase.com/dashboard/project/uxadtwyqwnpelgggxeui/functions/secrets add `GEMINI_API_KEY` with that secret. Add `NOVA_AI_ENABLED` = `true` only once approved to process user requests. The provider model is fixed at `gemini-3.5-flash-lite`.
3. Configure Auth URL Configuration: set the Site URL to https://shadyaywb99-ui.github.io/ayoub-digital/nova-ai/hub-v5.html and allow exactly that callback URL. Keep email confirmations enabled. For an external launch, set up authorized transactional email delivery and CAPTCHA/rate limits as appropriate; do not disable confirmation as a workaround.
4. Sign up as an authorized test user, verify the email, sign in, explicitly consent to cloud processing and test a short non-sensitive prompt. Inspect the response and remaining quota. Verify unauthenticated requests are denied, global and per-user caps are enforced, and the cloud kill switch works.
5. Cloud budgets are pilot caps only: 5 requests/user/day Free; 25/day Pro with active, manually granted entitlement; 60/day and 1000/month shared, UTC; 3,000 input characters and 512 max generated tokens per call; limited previous chat. Requests reserved before provider calls count even on upstream error. These are usage limits, not guaranteed provider billing caps.
6. Free-tier requests may be used for provider product improvement. Cloud UI requires request-specific consent; do not enter sensitive/confidential information. Use a suitable paid/data-processing plan and legal review before handling confidential commercial data. Local tools remain available.

## Billing

No recurring checkout, merchant account, paid API plan or automatic payment collection is enabled. Pro entitlement is an operator-controlled database record, not a payment system. Before accepting subscription payments, choose an eligible merchant/payout provider, set exact prices and payment/refund terms, implement verified webhooks, and enforce entitlement changes server-side. Do not grant paid tier based on browser state or an unverified payment message.

## Local generation

Native browser AI is capability-gated. Qwen uses the Apache-2.0 Qwen2.5-0.5B-Instruct model and pinned ONNX conversion commit 516c8d04add8a80c5228f32102b57953b8d421a9 with Transformers.js 3.8.1. The first run downloads approximately 512 MB plus runtime/model metadata. On-device inference uses WASM; slow or low-memory devices can fail. The user must allow download. The worker can be terminated. No external API key or remote inference is involved. Its generative quality and language support are limited; all 186 input/output choices are not a guarantee of inference support. Instant translations are explicitly limited to supported common phrases.

M2M100 is a dedicated local translation engine, supporting 96 of the listed language choices, up to 1,500 input characters. It uses the MIT-licensed Meta M2M100 418M model with the pinned Xenova ONNX revision 9c374f0b7aca709787cea97b047bfbbd1559d177 and the same Transformers.js runtime. Its first download is approximately 650 MB. The user must approve the download; accuracy and memory requirements vary. The Qwen English arithmetic prompt was tested in the live site; an English-to-Arabic Qwen translation failed to use the target language, so a script mismatch warning and separate translation model were added. Language detection is not a guarantee of correct translation.

## Verify

`node nova-ai/hub-v5.test.mjs` tests deterministic tools, translation phrasebook, simulated provider calls, worker protocols and language validation. Live Gemini generation needs an activated key and confirmed user. Qwen model inference needs the actual download and suitable hardware. Verify those separately before claiming they work end to end.

## NOVA companion experience (6.0)

The public Hub URL remains unchanged. The animated NOVA cat is an original CSS character with idle, download, thinking and completed states; reduced-motion preferences are respected. Chat has a conversation transcript, Enter-to-send (first model download requires the explicitly labeled button), Shift+Enter for line breaks, local UTF-8 text attachment with limits, result downloads, text conversation export and on-device speech where the OS/browser exposes a local voice. Conversations are kept in page memory only. Recent context may be sent to Gemini only after the user deliberately selects Cloud and consents.

Automatic mode chooses instant phrase translation when supported, the browser translation model if already available, or dedicated M2M100 for supported language pairs. Chat chooses the available browser model or Qwen. Other tools can produce structured local drafts immediately, with on-device AI available separately. Downloads are explicitly labeled and never happen on page load. When Cloud is not configured, its action switches to automatic/local mode instead of disabling the send button. Cloud remains optional; the provider key, confirmation redirect configuration and verified paid checkout remain pending. Voice uses local voices only; no microphone or remote speech service is activated. Small-model output quality varies, especially across languages.

Tests: `node nova-ai/hub-v6.test.mjs`, `node nova-ai/hub-v6-dom.test.mjs`, and `node nova-ai/hub-v5.test.mjs`. DOM integration tests use mock model workers and mock cloud responses; test the deployed page and actual model separately.

## NOVA Studio V9 (2026-12-30)

- Browser speech dictation uses the browser speech recognition API only after explicit user consent; some browsers use remote voice processing, and permission/language support varies. Transcripts are editable and are never submitted automatically. Optional read-aloud uses local voices only. The floating desktop browser window has dictation and reply controls. The native Windows mascot opens the web chat; it does not itself run an AI model.
- Local attachment processing supports UTF-8 text, text-layer PDF (up to 25 pages), DOCX, and PNG/JPEG/WebP. Limits: 8 MB input, 12,000 extracted characters, 40 MP decoded images, resized JPEG max 1600 px and approximately 610 KB. PDF.js and Tesseract.js are pinned CDN imports fetched when explicitly needed. OCR downloads selected language data for local processing; scanned PDFs need conversion to images. No original file is uploaded. An optional resized JPEG can be sent to Gemini only if the user checks both image-specific and cloud consent, using the existing authenticated quota. PDFs/DOCX are extracted locally, not sent as original documents. Cloud text limit remains 3,000 characters per request.
- New account and plan section offers Free and Pro quotas, account lookup and prelaunch Pro interest signup/removal backed by authenticated user ID. RLS and service-only RPCs are in account-v9.sql. Joining interest does not grant Pro, charge money or subscribe to any paid plan. Approval of a legitimate merchant, payment provider, exactly defined prices, refund terms and verified webhook is still required before checkout. No payment secrets, prices or paid plans were activated.
- CORS allows exactly the primary GitHub Pages origin and the existing public Sites mirror. Both use the same cloud service and quotas; sign-up email callback remains the primary URL, and Auth confirmation/SMTP must be tested separately. The cloud key and kill switch remain server-only. Voice and OCR availability must be tested on the user's actual browser/device.
- V9 adds file/ZIP/image-bound validation, per-language selection, lightweight caching of language selectors and number formatting, and a response-script sanity check. Neither the script check nor 186 input/output choices guarantee fluent generation in every language. Run hub-v9.test.mjs along with the prior tests.
