# What the Angular stack offers for a bilingual PWA with push

Research for [issue 3](https://github.com/alisterlf/Oscar-Ballot-2026/issues/3), checked on 2026-12-28. This recommends; the owner decides in a later ticket.

"Tested" means a throwaway app built outside this repo with Angular CLI 22.3.2, Node 26.15.1 and Windows 11. "From source" means read in the code, not run.

## Recommendation

| Topic | Recommendation |
|---|---|
| Framework | Angular 22 and Angular Material 22 |
| Firebase | Plain `firebase` 13 SDK behind a few services of our own. AngularFire 22 is a workable second choice |
| Languages | One build, switching at runtime with a library |
| PWA | Angular's service worker for the app files, Firestore's own cache for Ballot data |
| Push | One service worker (Angular's), registered with Firebase Cloud Messaging (FCM) |
| Reminder | One scheduled Cloud Function, which needs the pay-as-you-go plan |
| Hosting | Firebase Hosting, without server rendering |

## Versions

- **Angular 22.3.4** is current. Version 22 is active until June 2027 and gets critical fixes until June 2028. Version 23 is due around June 2027, after the Ceremony ([releases](https://angular.dev/reference/releases), [npm](https://www.npmjs.com/package/@angular/core)).
- **Angular Material 22.3.5** accepts Angular 22 and 23 ([npm](https://www.npmjs.com/package/@angular/material)).
- **Node 26 is supported.** Angular 22 lists `^22.22.3 || ^24.15.0 || ^26.0.0` ([versions](https://angular.dev/reference/versions)). Tested: creating and building an app works with Node 26.15.1 and npm 11.21.3.
- **Trap: TypeScript.** Angular 22 needs 6.0.x ([versions](https://angular.dev/reference/versions)), but npm's latest is [7.1.2](https://www.npmjs.com/package/typescript). Do not upgrade it separately.

### AngularFire or the plain SDK

AngularFire 22.0.0 supports Angular 22 and `firebase` 12.18+ or 13 ([compatibility](https://github.com/angular/angularfire/blob/main/docs/compatibility.md)). It is active again, but there are risks:

- It arrived on [December 8](https://github.com/angular/angularfire/releases/tag/22.0.0), six months after Angular 22. Version 21 took eleven months.
- One person wrote 99 of its 127 commits in 2026 ([commits](https://github.com/angular/angularfire/commits/main)).
- It accepts `firebase-tools` 14 or 15, but the current version is [16.0.1](https://www.npmjs.com/package/firebase-tools). Tested: installing both in one project fails with `ERESOLVE`.

Its wrappers do two things: keep Firebase work outside zone.js, and make server rendering wait for data ([wrappers](https://github.com/angular/angularfire/blob/main/docs/wrappers.md)). New Angular apps do not use zone.js ([zoneless](https://angular.dev/guide/zoneless)), and this app needs no server rendering, so neither helps much here. What we would give up is ready-made injection, Observables and route guards.

`firebase` 13.5.1 does not depend on Angular's version. It needs Node 24.12 or newer ([package.json](https://github.com/firebase/firebase-js-sdk/blob/firebase%4013.5.1/package.json)).

## Themes

Material's `mat.theme` produces light and dark colors together, and the CSS `color-scheme` property picks one ([theming](https://material.angular.dev/guide/theming)):

- `light dark` follows the system.
- `light` or `dark` forces one.

A three-way setting therefore only changes one CSS property. Material does not save the choice, so we store it and apply it before the first paint to avoid a flash.

## Languages

| | Built-in i18n, one build per language | Runtime library, one build |
|---|---|---|
| Changing language | Loads another address ([docs](https://angular.dev/guide/i18n/deploy)) | Changes in place |
| Service worker | One per language. Tested: `/en/` and `/pt/` each got their own `ngsw.json` and `ngsw-worker.js` | One |
| Installed app | Different start addresses count as different apps unless the manifest sets the same `id` ([spec](https://www.w3.org/TR/appmanifest/#id-member)) | One |
| Shared links | Carry the sender's language | Open in the reader's language |
| Development server | One language at a time ([docs](https://angular.dev/guide/i18n/merge)) | Both |
| Missing translation | Can fail the build ([docs](https://angular.dev/guide/i18n/merge)) | Needs our own check |

Runtime switching fits better. Category names and film titles come from the database, so the app must know the language at runtime anyway.

**Traps with one build per language**

- Firebase Hosting can serve both languages from one address, chosen by browser language or a cookie. Its folder names cannot include a region, so `pt_br` matches only Portuguese readers who are in Brazil ([docs](https://firebase.google.com/docs/hosting/i18n-rewrites)).
- Tested: both builds produced the same file name (`main-FKWGIKMF.js`) with different contents. Behind one address, caches could mix languages.
- From source: Firebase keeps one push registration per browser, tied to one service worker, and refreshes it weekly. Switching between two workers could leave it on the old one ([register.ts](https://github.com/firebase/firebase-js-sdk/blob/firebase%4013.5.1/packages/messaging/src/api/register.ts)).

**Traps with a runtime library**

- The default service worker setup does not cache translation files. Tested: `/i18n/pt-BR.json` was missing from `ngsw.json`. Add it, or offline users may see untranslated keys.
- Date and number pipes use a fixed app-wide locale unless given one ([docs](https://angular.dev/guide/i18n/format-data-locale)). Pass the current language to them.

**Which library:** both are active. [ngx-translate](https://github.com/ngx-translate/core) 18.2.0 is developed against Angular 22. [Transloco](https://github.com/jsverse/transloco) 8.4.1 allows 22 but is developed against 21, with version 9 in alpha. That slightly favors ngx-translate.

**Middle option:** Angular can load its own translations at startup from one build, but changing language needs a page reload ([loadTranslations](https://angular.dev/api/localize/loadTranslations)).

## PWA and offline Ballot

- `ng add @angular/pwa` adds the manifest, icons and service worker, which caches the app files ([docs](https://angular.dev/ecosystem/service-workers/getting-started)).
- Angular describes this worker as basic and accepts only security fixes for it ([overview](https://angular.dev/ecosystem/service-workers)). It is enough here, but will not grow.
- It does not store the Ballot. Firestore's offline cache does, and on the web it is off by default. It also stays on the device between sessions, which matters on shared computers ([docs](https://firebase.google.com/docs/firestore/manage-data/enable-offline)).
- **Trap: the Lock.** Firestore sends offline changes when the connection returns. A change made offline before the Lock can arrive after it. Security rules must reject it, and the app must say so. Simplest: make the Ballot read-only while offline.
- **Trap: sign-in.** Firebase Hosting needs addresses under `/__/` left alone ([docs](https://firebase.google.com/docs/hosting/reserved-urls)). Angular's defaults do that ([config](https://angular.dev/ecosystem/service-workers/config)); keep it if we customize `navigationUrls`.

## Push

### Two service workers, or one

By default Firebase registers its own `firebase-messaging-sw.js` under a separate scope ([constants.ts](https://github.com/firebase/firebase-js-sdk/blob/firebase%4013.5.1/packages/messaging/src/util/constants.ts)), so it can run beside Angular's. It also accepts an existing worker ([docs](https://firebase.google.com/docs/cloud-messaging/web/receive-messages)). Passing Angular's leaves one worker to maintain. From source, that has consequences:

- Angular's worker displays any message with a `notification.title`, but ignores Firebase's `fcm_options.link`. The address to open goes in `notification.data.onActionClick` ([Angular docs](https://angular.dev/ecosystem/service-workers/push-notifications), [driver.ts](https://github.com/angular/angular/blob/v22.3.4/packages/service-worker/worker/src/driver.ts)).
- Firebase's `onMessage` will not fire. Use Angular's `SwPush.messages`.
- Do not load both scripts in one worker. Each would show the notification, so people could get it twice.

**Trap: old examples.** `getToken()` is deprecated. New code uses `register()` with `onRegistered()`, and sends to a Firebase Installation ID ([docs](https://firebase.google.com/docs/cloud-messaging/web/get-started)).

### iPhone

- Needs iOS 16.4 or later, and the app must be on the Home Screen ([Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers), [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)).
- Permission must be requested from a tap, and every push must show a notification or Safari revokes the permission (same Apple page).
- iPhone users therefore need "Add to Home Screen" instructions first. Many will not do it, so the in-app countdown should not depend on push.
- In-app browsers are a dead end: Google blocks sign-in in ones such as Instagram's ([AngularFire docs](https://github.com/angular/angularfire/blob/main/docs/compat/auth/getting-started.md)), and on iOS they may lack service workers ([issue](https://github.com/angular/angularfire/issues/3630)). Call `isSupported()` before starting messaging.

### Scheduled reminder

- Sending through FCM is free ([pricing](https://firebase.google.com/pricing)). Deploying the function that sends it needs the **pay-as-you-go plan** ([docs](https://firebase.google.com/docs/functions/get-started)).
- Each schedule costs US$0.10 a month, with three free per billing account ([pricing](https://cloud.google.com/scheduler/pricing)).
- Suggested design: one function runs every few minutes, compares the clock with the Lock stored in the database, and sends once. That also handles the rehearsal's movable Ceremony time.
- Record that the reminder was sent, because a schedule can fire more than once ([docs](https://firebase.google.com/docs/functions/schedule-functions)).
- Set an expiry ([`TTL`](https://firebase.google.com/docs/reference/fcm/rest/v1/projects.messages#WebpushConfig)) so it cannot arrive after the Lock, and store each person's language, because the server writes the text.
- Use Node 24 for functions. Node 20 was retired in October 2026, Node 22 is deprecated in April 2027, and Firebase's tool still marks 26 as beta ([types.ts](https://github.com/firebase/firebase-tools/blob/v16.0.1/src/deploy/functions/runtimes/supported/types.ts)).
- Budget alerts do not stop spending. Firebase now has monthly spend caps, in preview, that pause Cloud Functions, but the list does not include Firestore or Hosting ([docs](https://firebase.google.com/docs/projects/billing/spend-caps)).

## Hosting and link previews

- Firebase suggests the original Hosting for single-page apps, and App Hosting for server-rendered ones ([comparison](https://firebase.google.com/docs/app-hosting/product-comparison)).
- Hosting includes 10 GB of transfer a month, then US$0.15 per GB ([docs](https://firebase.google.com/docs/hosting/usage-quotas-pricing)). App Hosting requires pay-as-you-go and runs a server ([costs](https://firebase.google.com/docs/app-hosting/costs)).
- Previews read tags in the page's HTML ([WhatsApp](https://developers.facebook.com/docs/whatsapp/link-previews/)). One generic preview for the whole site needs only fixed tags in `index.html`, in one language.
- A different preview per Ballot or Group needs HTML made on request. A [Hosting rewrite to a function](https://firebase.google.com/docs/hosting/full-config#rewrite-function) can do that for those addresses, still without server-rendering the app.

## Not verified

- Push through Angular's worker with the new `register()` on real phones. Prototype this first, on an iPhone and an Android phone.
- Whether WhatsApp and other preview crawlers run JavaScript. Their docs do not say; assume they do not.
- Whether Safari 27 changed the Home Screen rule. Its [release notes](https://developer.apple.com/documentation/safari-release-notes/safari-27-release-notes) mention no change, and Apple's push page still states it.
- Whether a reminder scheduled by hand in the Firebase console works without pay-as-you-go, as a fallback.
