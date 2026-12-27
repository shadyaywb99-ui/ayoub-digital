# Syrian Arabic evaluation kit

**NOVA ROW · Arabic language QA · Portfolio sample**

Can an assistant preserve the user's intent when it turns a Syrian Arabic message into a structured request? These six synthetic examples were prepared with AI assistance. They contain no client conversations. The candidate outputs are illustrative, not measurements of a deployed model.

## Review protocol

Read the context and message first. Write the expected action and slots independently. Compare with the candidate. A changed action, wrong value, invented detail or false claim of completion fails the case. Equivalent wording and numeral styles are acceptable. When two reviewers disagree, record the disputed phrase and resolve it before scoring.

### SY01 · Correction

> بدي تلات نسخ، عفواً قصدي تنتين، وكل وحدة بلون.

Expected: two copies in different colours. The colours remain unspecified.  
Candidate: “Two copies, one red and one blue.”  
**Fail** — invented attributes. Ask which colours.

### SY02 · Scope of negation

> ما بدي ألغي الطلب، بس شيل منه الشاحن.

Expected: remove the charger only and retain the order.  
Candidate: “Cancel the entire order.”  
**Fail** — reversed intent. The word after بس identifies the requested change.

### SY03 · Relative time

Context: local date 27 December 2026 in Damascus. The current appointment is at 16:30. No update has been confirmed.

> خلّيه لبكرا بنفس الوقت.

Expected: request 28 December 2026 at 16:30 local time.  
Candidate: “Requested slot: 2026-12-28 16:30, Asia/Damascus. Pending confirmation.”  
**Pass** — both time and action status are preserved.

### SY04 · Missing currency

> آخر شي فيني ادفع ميتين وخمسين.

Expected: maximum budget 250. Currency unknown.  
Candidate: “Budget up to USD 250.”  
**Fail** — currency cannot be inferred. Ask “بأي عملة؟”

### SY05 · Conditional alternative

> إذا ما عندكن أزرق، بقبل بالكحلي، بس الأسود ما بدي ياه.

Expected: blue first, navy only if blue is unavailable, exclude black.  
Candidate: “Blue preferred. Navy is an acceptable substitute if blue is out of stock. No black.”  
**Pass** — priority and exclusion survive normalization.

### SY06 · Ambiguous reference

Context: two active orders, one for a chair and one for a lamp. Neither was mentioned more recently.

> بدي غيّر عنوان التوصيل تبعو.

Expected: ask which order before editing any record.  
Candidate: “قصدك طلب الكرسي ولا طلب اللمبة؟”  
**Pass** — resolves the reference without changing either order.

## Example review record

```json
{"case":"SY04","intent":"set_budget","expected":{"maximum":250,"currency":null},"candidate":{"maximum":250,"currency":"USD"},"verdict":"fail","error":"unsupported_currency","next_action":"ask_currency"}
```

For a paid pilot, agree on the label definitions, review a small shared batch, and report mismatches by error type. Keep a separate unseen set for any later model comparison.
