# How can people share a Ballot as text, image or link?

Research for [issue 5](https://github.com/alisterlf/Oscar-Ballot-2026/issues/5). Sources read on 2026-12-28. Nothing was tested on a phone. This recommends; the owner decides.

## Answer

- **Offer three separate buttons: Image, Text and Link.** Each sends one kind of thing. Sending an image and text together is where iPhones reportedly lose one of them.
- **Draw the image in the browser, before the person taps Share.** It costs nothing on Firebase, and works for a private Ballot without making it public.
- **Print the app's web address inside the image**, so it survives if the app drops the text.
- **Serve posters from our own address if their licence allows it** (issues 4 and 6). Otherwise load every poster with `crossorigin="anonymous"`.
- **For links, use one small Cloud Function** that adds each Ballot's title and description to the page, with one ready-made picture per language. A picture of the actual Ballot can come later.
- **Cost: US$0 expected** at the volumes estimated below.

## Sharing from the phone

Support comes from [MDN's compatibility data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json):

| Browser | Text and links | Image files |
| --- | --- | --- |
| iOS Safari (current: 27.3) | 12.2 | 14 |
| Chrome for Android | 61 | 76 |
| Samsung Internet | Yes | 11 |
| Firefox for Android | 79 | **No** |
| Chrome desktop | 128 (89 on Windows and ChromeOS) | Same |
| Edge desktop | 93 (81 on Windows) | 81 |
| Firefox desktop | **No** (off by default) | **No** |
| Android WebView (browsers built into other apps) | **No** | **No** |

The data has no separate entry for installed PWAs, and I found no official page describing a difference.

**Fallbacks.** Call `navigator.canShare({ files: [file] })` first; it needs no tap ([spec](https://w3c.github.io/web-share/#canshare-data-method)). If it fails, offer:

- "Download image" and, on a computer, "Copy image" (PNG copying is [widely supported](https://github.com/mdn/browser-compat-data/blob/main/api/ClipboardItem.json)).
- "Copy text", which the current app lacks: without `navigator.share` it only writes to the console.
- Direct links: `https://wa.me/?text=…` lets the person pick a contact ([WhatsApp](https://faq.whatsapp.com/5913398998672934/?locale=en_US)), `https://t.me/share/url?url=…&text=…` ([Telegram](https://core.telegram.org/widgets/share)) and `https://x.com/intent/tweet?text=…&url=…` ([X](https://docs.x.com/x-for-websites/post-button/guides/web-intent)).

### Trap: the tap expires

`share()` only works shortly after a tap, and uses that tap up ([spec](https://w3c.github.io/web-share/#share-method)). The window is 5 seconds in both [Safari's engine](https://github.com/WebKit/WebKit/blob/0cbb2d2c439dcf344e1a190af01c0f948cef8fe4/Source/WebCore/page/LocalDOMWindow.cpp#L207) and [Chrome's](https://github.com/chromium/chromium/blob/2d1cc99a86685ba61c84bf7922d234a7744cf625/third_party/blink/public/common/frame/user_activation_state.h#L23). Loading 24 posters after the tap can miss it, and the call then fails with `NotAllowedError`.

So: open a preview, draw the image, and enable Share only when the file is ready. Treat `AbortError` as "the person cancelled", which is what it usually means.

## Making the image

| | In the browser | On the server |
| --- | --- | --- |
| Cost | None | Function time, plus traffic |
| Private Ballots | Stay private | Need a signed-in request |
| Posters | Need permission headers (below) | No such limit |
| Fonts and accents | Wait for the web font to load | Font files bundled by us |
| Emoji | The phone's own | Must be supplied as images |
| Link previews | Cannot serve them | Can |

### Trap: posters from another site

Drawing an image from another origin without its permission "taints" the canvas, and exporting it then throws `SecurityError` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image), [HTML standard](https://html.spec.whatwg.org/multipage/canvas.html#security-with-canvas-elements)). Two things are needed: `crossorigin="anonymous"` on the image, and `Access-Control-Allow-Origin` in the host's reply.

I checked one file per host. This is what they do today, not something I found them promising:

| Host | Sends the header? |
| --- | --- |
| `m.media-amazon.com` (current posters) | Always |
| `image.tmdb.org` | **Only when the browser asks for it**, without `Vary: Origin`, cached for a year |
| `lh3.googleusercontent.com` (Google photos) | Always |

The TMDB behaviour is a trap the [Fetch standard describes](https://fetch.spec.whatwg.org/#cors-protocol-and-http-caches): if a normal `<img>` loads the poster first, the browser can reuse that copy, without the header, when the canvas asks. Using `crossorigin="anonymous"` **everywhere** a poster appears avoids it.

Posters on our own Firebase Hosting address need no headers. In Cloud Storage, the bucket needs a [CORS setting](https://firebase.google.com/docs/storage/web/download-files#cors-configuration).

### Fonts and Portuguese accents

A canvas does not wait for a web font: if it is not loaded yet, another font is used ([HTML standard](https://html.spec.whatwg.org/multipage/canvas.html#text-styles)). Load the font explicitly first, and check that the file includes ã, ç, é and õ. On a server, [Satori](https://github.com/vercel/satori#fonts), a common tool for this, uses only the font files it is given. It outputs SVG, which still has to be converted, because X rejects SVG.

## Where it goes

| App | Text | Image | Link |
| --- | --- | --- | --- |
| WhatsApp | No limit documented for people | [16 MB, up to 30 files](https://faq.whatsapp.com/425247423114725/?cms_platform=iphone) (iPhone page) | Preview, rules below |
| Telegram | [4,096 characters](https://core.telegram.org/bots/api#sendmessage) (bot documentation); captions [1,024](https://core.telegram.org/api/config) | [2 GB per file](https://telegram.org/faq) | Preview; I found no published rules |
| X | [280 characters](https://docs.x.com/x-for-websites/post-button/guides/web-intent) | Preview image [under 5 MB, no SVG](http://web.archive.org/web/20260201012312/https://developer.x.com/en/docs/x-for-websites/cards/overview/markup) (archived page) | Card |
| Instagram | No text sharing documented | Stories: [at least 720×1280, ideally 9:16](https://developers.facebook.com/documentation/instagram-platform/sharing-to-stories) | None documented |

- **A full text Ballot is about 1,100 characters**: 24 Categories in the current format, Predictions only, measured on `awards.json`. Favorites would roughly double it. That is too long for X or a Telegram caption, so those need a short version.
- **Instagram documents sharing only from native apps.** For us it is the share sheet with an image, or a download.
- **Suggested sizes:** 1080×1920 for sharing, 1200×630 for link previews.

### Trap: image and text together

- **Android:** Chrome passes both to the receiving app, joining text and link with a space ([source](https://github.com/chromium/chromium/blob/2d1cc99a86685ba61c84bf7922d234a7744cf625/components/browser_ui/share/android/java/src/org/chromium/components/browser_ui/share/ShareHelper.java#L417)).
- **iPhone:** Safari hands over text, link and files as separate items ([source](https://github.com/WebKit/WebKit/blob/0cbb2d2c439dcf344e1a190af01c0f948cef8fe4/Source/WebKit/UIProcess/Cocoa/WKShareSheet.mm#L310)), and the receiving app decides what to keep. A [2023 report](https://bugs.webkit.org/show_bug.cgi?id=251500), still open, says WhatsApp got the image with a caption on Android, but lost the image on iPhone.
- WhatsApp's pages for [iPhone](https://faq.whatsapp.com/425247423114725/?cms_platform=iphone) and [Android](https://faq.whatsapp.com/511210730860677/?cms_platform=android) do not say what happens when both arrive.
- **Text with a link:** put the link inside the text. The iPhone's "Copy" [takes the text and ignores a separate link](https://bugs.webkit.org/show_bug.cgi?id=203221).

## Link previews

[WhatsApp's rules](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/): `og:title`, `og:description` and `og:url` filled in, inside a `<head>` within the first 300 KB of HTML. `og:image` must be a full address, under 600 KB, at least 300 px wide and no wider than 4:1.

I found nothing from WhatsApp, X or Telegram saying their crawlers run JavaScript, so tags added by Angular in the browser cannot be relied on. The server's HTML must already contain them.

**On Firebase:** a [Hosting rewrite](https://firebase.google.com/docs/hosting/functions) sends paths such as `/b/<id>` to a function that returns the page with its tags. Three details matter:

- Replies are private by default. Set `Cache-Control: public, s-maxage=…` so the CDN keeps them and the function is not run again ([docs](https://firebase.google.com/docs/hosting/manage-cache)).
- The rewrite must come before the catch-all one, because [the first match wins](https://firebase.google.com/docs/hosting/full-config#hosting_priority_order).
- Put the language in the address. WhatsApp sends `Accept-Language`, but our CDN would otherwise keep one version for everyone.

### Options for the preview picture

| Option | Shows the Ballot? | Work and risk |
| --- | --- | --- |
| **A. One picture per language, personal title** | In words | Least work |
| B. Browser uploads its image when the owner shares | Yes | People could put any picture under our address |
| C. Function draws it, CDN keeps it | Yes | A second layout to maintain, with fonts and emoji |

I suggest A for launch, and C if there is time.

### Cost

Free each month: [180,000 vCPU-seconds and 2 million requests](https://cloud.google.com/run/pricing), and [10 GB of Hosting traffic](https://firebase.google.com/docs/hosting/usage-quotas-pricing), then $0.15/GB. São Paulo is in a dearer compute tier, so that allowance runs out sooner there.

Assume 10,000 shared links a month, each fetched 3 times, nothing cached:

- **Pages:** 30,000 × 1 second on 1 vCPU = 30,000 vCPU-seconds. Free.
- **Pictures:** 30,000 × 100 KB = 3 GB. Free, but it shares the 10 GB with the app itself. Fully paid, it would be $0.45.
- **Option C adds** 30,000 × 3 seconds (my guess per drawing) = 90,000 vCPU-seconds. Still free at US prices.

A budget alert does not stop spending. Cloud Functions does support a [spend cap that pauses it](https://firebase.google.com/docs/projects/billing/avoid-surprise-bills); Hosting does not. Avoid minimum instances, which are billed while idle.

## Privacy points for issue 15

- **Image and text do not need the Ballot to be public.** A link does: whoever opens it, and the preview crawler, must read it without signing in.
- **Turning a link off is not instant.** The CDN keeps its copy until `s-maxage` runs out, and previews already sent are out of our control. Use a short time and an unguessable address.
- **Pending Users:** the glossary says only the Admin sees that they exist. A shared link would reveal them, so someone must decide whether they can create one.

## Not verified

- How current WhatsApp versions treat image plus text on either phone.
- Whether sharing files works the same inside the installed PWA.
- What Instagram, X and Telegram keep from the share sheet.
- How long WhatsApp keeps previews, and its message length limit for people.
- X's card rules: the live pages now redirect to its documentation home, so the archived copy may be out of date.

**Before building:** test one page with the three buttons on a real iPhone and Android phone, in the browser and installed, sending to WhatsApp, Instagram, Telegram and X.
