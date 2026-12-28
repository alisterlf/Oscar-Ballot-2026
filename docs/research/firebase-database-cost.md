# Which Firebase database fits, and can we stay under US$10?

Research for [issue 2](https://github.com/alisterlf/Oscar-Ballot-2026/issues/2). Prices read from official pages on 2026-12-28, in US dollars, before tax. This recommends; the owner decides.

## Answer

- **Use Cloud Firestore, Standard edition, in São Paulo (`southamerica-east1`).** It fits the data, its rules can enforce the Lock, approval and private Ballots, and it is the only one of the three that is both in São Paulo and inside the budget.
- **Yes, it fits, if each screen listens to a small precomputed Leaderboard.** Ceremony day, the busiest, then costs an estimated US$2.60 at 3,000 users. If every client listens to every score, it costs about US$11 at 1,000 users and US$111 at 3,000.
- **No, Firestore spending cannot be truly capped at US$10.** Google offers spend caps for Cloud Functions, but not for Firestore or Hosting. The "turn off billing" pattern reacts late and can take the app down until the end of the month.
- **The location is permanent**, so it must be decided before the database is created.

## Oscar night: the read cost

**Rules used.** A listener is billed one read per document when it opens, then one each time a document in its result changes ([billing](https://firebase.google.com/docs/firestore/pricing)). São Paulo costs $0.045 per 100,000 reads after 50,000 free per day ([prices](https://cloud.google.com/firestore/pricing)). The free quota resets around midnight Pacific, so the Ceremony falls within one quota day.

**A: each client listens to every score.** 24 Winner updates, each rewriting every score document (the worst case). Reads = N clients × N scores × (1 opening + 24 updates).

**B: each client listens to one precomputed Leaderboard document.** Reads = N × (1 + 24).

| Users | A: reads | A: cost | B: reads | B: cost |
| --- | --- | --- | --- | --- |
| 200 | 200 × 200 × 25 = 1,000,000 | $0.43 | 200 × 25 = 5,000 | $0 |
| 1,000 | 1,000 × 1,000 × 25 = 25,000,000 | $11.23 | 1,000 × 25 = 25,000 | $0 |
| 3,000 | 3,000 × 3,000 × 25 = 225,000,000 | $101.23 | 3,000 × 25 = 75,000 | $0.01 |

Worked example, A at 3,000: (225,000,000 − 50,000) ÷ 100,000 × $0.045 = $101.23.

- If only half the scores change per Winner, A is 13 × N²: $0.21, $5.83 and $52.63. It still grows with the square of the users.
- In A, everyone reopening the app once costs another N² reads: $4.05 at 3,000. With offline storage on, that applies after 30 minutes disconnected; with it off (the web default), on every reconnect ([billing](https://firebase.google.com/docs/firestore/pricing), [offline](https://firebase.google.com/docs/firestore/manage-data/enable-offline)).

### The hidden cost in B is document size

Firestore queries always return whole documents ([comparison](https://firebase.google.com/docs/database/rtdb-vs-firestore)), so each update resends the full Leaderboard. The first 10 GiB per month are free; after that, traffic to South America is $0.19/GiB, from São Paulo or Iowa alike ([network prices](https://cloud.google.com/vpc/network-pricing)). Assuming 200 bytes per person (name, photo link, score):

| At 3,000 users | Size | Traffic | Cost |
| --- | --- | --- | --- |
| Everyone in one document | 600 KB | 45 GB (41.9 GiB) | $6.06 |
| Top 100 only | 20 KB | 1.5 GB (1.4 GiB) | $0 |

A at 3,000 adds about $10 of traffic (300 bytes per score), hence US$111. One document also cannot exceed 1 MiB ([limits](https://firebase.google.com/docs/firestore/quotas)), about 5,000 people at this size.

**Suggested shape:** a top-100 Leaderboard document, one per Group, the person's own score, and one document of Winners. A Cloud Function rewrites the scores after each Winner.

### The whole of Ceremony day with that shape

The Lock and the Ceremony share a quota day. Assumptions:

- Reads per user: 4 listeners × 25, plus 5 reopenings × 4, plus 20 Ballots opened, plus 60 for saves = 200. The Function reads every Ballot 24 times.
- Writes: 60 Ballot saves per user, plus 24 × (scores + Group Leaderboards + 2), with one Group per 5 users.
- Hosting: 4.5 MB per person (app 1.5, posters 3), all on one day.
- Not counted: Comments and Nominee pages. Every extra 100 reads per user adds $0.14 at 3,000.

| Users | Reads | Writes | Firestore | Hosting | Total |
| --- | --- | --- | --- | --- | --- |
| 200 | 44,800 | 17,808 | $0 | $0.08 | $0.08 |
| 1,000 | 224,000 | 88,848 | $0.17 | $0.62 | $0.79 |
| 3,000 | 672,000 | 266,448 | $0.61 | $1.97 | $2.58 |

At these sizes, posters cost more than the database.

## The three databases

| | Firestore Standard | Realtime Database | SQL Connect (Postgres) |
| --- | --- | --- | --- |
| Charges for | Reads, writes, storage, traffic | $5/GB stored, $1/GB downloaded | A server that is always on |
| Free | 50,000 reads and 20,000 writes per day | 1 GB stored, 360 MB per day | 3-month trial, 250,000 operations per month |
| São Paulo | Yes | No: Iowa, Belgium, Singapore | Yes, from $11.53/month before storage |
| Oscar night, 3,000 users | $0.01 (B, top 100) | $1.14 (B, top 100), $14.40 (A) | Mostly the server |
| Fit | Good | Weak: sorts or filters, not both | Good, but over budget |

- **Realtime Database** sends only what changed, but bills every byte ([billing](https://firebase.google.com/docs/database/usage/billing), [locations](https://firebase.google.com/docs/database/locations)). Its estimates use the same row size and 60 bytes per change, without connection overhead.
- **SQL Connect** is the current name of Firebase Data Connect, [renamed on April 22, 2026](https://firebase.google.com/support/releases). It now has [live updates](https://firebase.google.com/docs/sql-connect/realtime). It starts at [$9.37/month](https://firebase.google.com/docs/sql-connect/pricing); the smallest São Paulo server is [$11.53](https://cloud.google.com/sql/pricing). A trial started in January would cover the Ceremony, then the bill begins.
- **Firestore Enterprise** charges the same as Standard for live updates ([prices](https://firebase.google.com/docs/firestore/enterprise/pricing)), so it does not help here.

## Region

| Firestore location | Reads /100k | Writes /100k | Deletes /100k |
| --- | --- | --- | --- |
| São Paulo | $0.045 | $0.135 | $0.015 |
| Iowa (`us-central1`) | $0.03 | $0.09 | $0.01 |
| US multi-region (`nam5`) | $0.06 | $0.18 | $0.02 |

São Paulo is 50% dearer than Iowa, which is cents at our volume. Google advises picking the region [closest to the users](https://firebase.google.com/docs/firestore/real-time_queries_at_scale). Once created, a database [cannot change location](https://firebase.google.com/docs/firestore/locations); that page lists every region. Functions also [run in São Paulo](https://firebase.google.com/docs/functions/locations), at the higher price tier.

## Can spending be capped?

**Not for this app as a whole.** Firebase's [FAQ](https://firebase.google.com/support/faq) lists spend caps for AI Logic, App Hosting, Cloud Functions and Extensions only; for other paid products "you cannot cap your usage". [Spend caps](https://firebase.google.com/docs/projects/billing/spend-caps) are in Preview and can lag by minutes. The only hard cap is the [free plan](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), which has no Functions and stops a product when its quota runs out.

**The documented off switch** is a budget alert that triggers a function which [removes billing](https://docs.cloud.google.com/billing/docs/how-to/disable-billing-with-notifications).

- **It is late.** Google says it does not guarantee you stay within budget. Actual costs usually appear within a day, [sometimes after more than 24 hours](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps). A four-hour Ceremony could be over first.
- **It breaks the app.** The Functions that update Leaderboards stop. Firebase drops to the free plan, and a product already over its free quota can be [shut off for the rest of the month](https://docs.cloud.google.com/billing/docs/how-to/modify-project). Some resources may be deleted for good. Billing must be restored by hand, and recovery can take 24 hours.

**What protects us better:**

1. The small-document design above.
2. Budget emails at low amounts, such as US$2, US$5 and US$8.
3. A [Cloud Monitoring alert](https://firebase.google.com/docs/projects/billing/advanced-billing-alerts-logic) on Firestore reads, which arrives faster than budget emails.
4. A spend cap on Cloud Functions.
5. A "live updates off" switch the Admin can flip in the app.
6. Optionally, the off switch as a last resort, set below US$10 and disarmed on Ceremony day.

The real risk is a bug or abuse: in São Paulo US$10 buys about 22 million reads or 7.4 million writes.

## Everything else on the bill

From the [pricing page](https://firebase.google.com/pricing) unless linked:

- **Google sign-in and push messages**: free.
- **Hosting**: 10 GB stored and 360 MB per day free, then $0.15/GB. The [Hosting docs](https://firebase.google.com/docs/hosting/usage-quotas-pricing) say 10 GB per month instead; this file uses the stricter figure.
- **Functions**: 2 million calls per month free. Needs the pay-as-you-go plan.
- **File storage**: not needed if photos stay as Google links. Its free quota covers US regions only.
- **App Check, a trap**: it blocks fake clients, but on the web uses reCAPTCHA Enterprise: 10,000 checks per month free, then a [flat $8](https://docs.cloud.google.com/recaptcha/docs/compare-tiers). By default it [checks twice an hour](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider), so 3,000 people watching for four hours make 24,000 checks. Set its token lifetime to the 7-day maximum.

## Pending Users

Letting them save a Ballot is nearly free. At 60 saves each, with one extra read per save to check the Lock: 60 × $0.00000135 + 60 × $0.00000045 = **$0.0001 per person**, or 11 cents per 1,000, before the free quota. Saving after a short pause, not on every tap, keeps it low.

## Can the database enforce the rules?

Yes. Firestore rules see the [server's time](https://firebase.google.com/docs/reference/rules/rules.firestore.Request), the signed-in user and [other documents](https://firebase.google.com/docs/firestore/security/rules-conditions). This sketch has **not been run**:

```
function approved()   { return request.auth.token.get('approved', false) == true; }
function admin()      { return request.auth.token.get('admin', false) == true; }
function lockAt(e)    { return get(/databases/$(database)/documents/editions/$(e)).data.lockAt; }
function visible(e)   { return resource.data.ownerApproved == true
                          && (resource.data.shared == true || request.time >= lockAt(e)); }

match /editions/{e}/ballots/{uid} {
  allow create: if request.auth.uid == uid && request.time < lockAt(e)
                && request.resource.data.ownerApproved == approved();
  allow update: if request.auth.uid == uid && request.time < lockAt(e)
                && request.resource.data.ownerApproved == resource.data.ownerApproved;
  allow get:    if request.auth.uid == uid || admin() || (request.auth != null && visible(e));
  allow list:   if admin() || (request.auth != null && request.query.limit <= 100 && visible(e));
}
match /editions/{e}/leaderboards/{id} {
  allow read:  if approved();
  allow write: if false;   // only the Cloud Function, which bypasses rules
}
```

- **Lock**: a date on the Edition, so the 2026 rehearsal can move it. Checking it costs one read per save.
- **Approval**: stored in the sign-in token ([custom claims](https://firebase.google.com/docs/auth/admin/custom-claims)), so checking it costs no reads. Tokens [last an hour](https://firebase.google.com/docs/auth/admin/manage-sessions), so the app should refresh them on approval, and removing someone can take up to an hour.
- **Private Ballots**: rules [reject a query that might return a hidden Ballot](https://firebase.google.com/docs/firestore/security/rules-query), so before the Lock the app must ask only for shared, approved ones.

Realtime Database and SQL Connect can enforce the same three things.

## Not verified

- The rules sketch, and real document and app sizes. Test both in the emulator and the rehearsal.
- That Firestore traffic is billed exactly at the linked network rates; its docs only link to them.
- Brazilian taxes and prices in reais.
- The actual delay between Firestore use and a budget message.
- How SQL Connect counts live updates against its free operations.

## For the owner to decide

- Is US$10 per month or in total? This file assumes per month, as Google budgets do by default.
- After the Lock, can Pending Users and visitors see Ballots, or only Approved Users? The sketch allows anyone signed in.
