# ClearCheck

ClearCheck is a small fact-checking application built with **Next.js,
TypeScript, PostgreSQL, Drizzle ORM, and Tailwind CSS**.

The interface is intentionally simple:

1. Enter a statement or upload a screenshot of a post/headline.
2. Select **Check fact** or **Check image**.
3. See **Correct**, **Not correct**, or a cautious fallback.
4. Open up to three source links.

**Not enough evidence** means the assessment could not establish a yes/no
answer. **Unable to verify** means no assessment was completed, such as when no
AI key is configured. Neither state is presented as definitely false.

## Quick start

```bash
npm install
npx drizzle-kit push
npm run dev
```

Open `http://localhost:3000`.

Copy `.env.example` to `.env` if needed. To enable AI assessments with the
Gemini free tier, create a key in [Google AI Studio](https://aistudio.google.com/apikey)
and set `GEMINI_API_KEY`. Restart the server after changing `.env`.

```env
GEMINI_API_KEY=your_private_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

The default model can be changed to another model marked as free in AI Studio.
The app uses Gemini's OpenAI-compatible chat-completions endpoint. The existing
OpenAI Responses provider remains available through `OPENAI_API_KEY`; if both
keys are present, set `AI_PROVIDER=gemini` or `AI_PROVIDER=openai` explicitly.

Without a configured AI provider key, the app can still retrieve and save
sources, but it will not invent a Correct/Not correct verdict.

## Web search for current claims

Wikipedia is not enough for current or less-notable claims, such as a public
figure's current relationship status. Add an optional **Tavily** key to search
the broader web:

```env
TAVILY_API_KEY=your_private_key
```

Tavily's Researcher plan provides **1,000 free API credits per month without a
credit card**. Create a key at [app.tavily.com](https://app.tavily.com). The
app uses a basic search costing one credit per new claim that needs web search;
deduplicated claims do not repeat the search.

Current/relationship claims use web search first. Other claims use Wikipedia
first and only call web search when Wikipedia cannot provide enough relevant
sources. If no web-search key is configured, the app may still retrieve sources,
but it will not guess when reliable evidence is unavailable.

Provider keys are read only on the server and must never be placed in a browser
extension or client-side code.

## Image fact-checking

The **Image** tab accepts JPG, PNG, and WebP files up to 6 MB. It is designed for
screenshots of social posts, headlines, memes, and forwarded messages.

You can also copy an image and paste it directly into the statement field.
ClearCheck switches to Image mode and starts checking it.

The flow is:

```text
Image
  → Gemini/OpenAI vision reads visible text
  → up to three self-contained factual claims are extracted
  → each claim goes through the normal evidence + assessment pipeline
  → one result card per claim
```

The image is processed in memory and is **not stored**. An exact re-upload is
recognized using a SHA-256 hash so the saved result can be returned without
calling OCR, search, or the AI model again.

This feature checks claims written in an image. It does not determine whether
the image itself is edited, miscaptioned, AI-generated, or taken out of context.
Those require separate image-forensics and provenance work.

## Mobile sharing and screen capture

ClearCheck is an installable PWA with a Web Share Target. On supported browsers
such as Chrome for Android:

1. Install ClearCheck from the browser menu.
2. Open the app or post you want to check.
3. Take a screenshot and choose Share → ClearCheck.

The shared image opens in Image mode and is checked automatically. The
share-target endpoint stores the image temporarily in PostgreSQL for up to 24
hours so the app can load it; the image itself is not attached to saved fact
checks.

Web Share Target support is not universal. Safari on iOS/iPadOS does not support
it, so those users should upload or paste a screenshot instead. A normal web
app cannot continuously read the screen or other apps, including when launched
from a browser/OS sidebar.

On desktop browsers that support `getDisplayMedia`, the Image tab offers
**Capture screen**. The browser asks which screen/window/tab to share, and the
app captures one frame before stopping the stream. This requires HTTPS or
localhost and is not reliably available on mobile browsers.

## PWA files

- `src/app/manifest.ts`: app metadata, icons, and share-target declaration
- `public/sw.js`: service worker used for installability and basic offline shell
- `src/app/share-target/route.ts`: receives shared images/text
- `src/app/api/shared-imports/[id]/route.ts`: loads a temporary shared item
- `src/components/shared-import-loader.tsx`: opens shared content in the app
- `src/components/quick-access-help.tsx`: mobile/desktop instructions

## What happens behind the interface

```text
Statement
  → POST /api/checks
  → normalize the claim and check for an existing saved result
  → search and retrieve up to three relevant Wikipedia sources
  → fetch source extracts in a separate batch
  → optional Gemini/OpenAI assessment using only sources with extract text
  → save the check and sources in PostgreSQL
  → return the result and source links
```

The browser receives the claim, result, a 3–4 sentence overview, creation time,
and source-link data. The overview confirms correct claims with a brief
explanation and corrects false claims with the relevant facts. AI reasoning,
model details, and long source extracts are not returned to the interface.

## Repeated claims

Claims are deduplicated using a normalized form that ignores letter case,
Unicode compatibility differences, leading/trailing space, and repeated
whitespace. The original wording is still stored for display.

A repeated claim returns the existing row and sources instead of creating a new
row or repeating completed AI work. A unique database index prevents duplicates
even when requests arrive concurrently. If an old row was saved without an AI
assessment, the app can refresh that same row once an AI provider is available.

This is textual deduplication, not semantic matching. Claims with different
wording are treated as different until a future version adds a more advanced
matching method.

Saved rows also carry a pipeline version. Changing retrieval/assessment logic
or adding web-search capability causes an outdated result to refresh on the
next submission instead of being reused indefinitely.

> Wikipedia is a useful educational source, not a complete fact-checking
> system. AI assessments can be wrong, so the source links remain visible for
> verification.

## File structure

```text
src/
├── app/
│   ├── page.tsx                       # Simple fact-check page
│   ├── layout.tsx                     # HTML shell and metadata
│   ├── globals.css                    # Tailwind and global styles
│   ├── checks/[id]/page.tsx           # Saved result page
│   └── api/
│       ├── health/route.ts            # Database health check
│       └── checks/
│           ├── route.ts               # Check a claim / list recent checks
│           ├── image/route.ts         # Image OCR + claim checks
│           └── [id]/feedback/route.ts # Optional feedback API
├── components/
│   ├── fact-check-app.tsx             # Text/Image tabs
│   ├── claim-checker.tsx              # Statement form and result
│   ├── image-checker.tsx              # Image upload, preview, results
│   ├── fact-check-result.tsx          # Result and three source links
│   └── site-header.tsx                # Simple header
├── db/
│   ├── index.ts                       # PostgreSQL pool + Drizzle client
│   └── schema.ts                      # Tables, indexes, and relations
└── lib/fact-check/
    ├── types.ts                       # Shared and public data types
    ├── provider.ts                    # Shared Gemini/OpenAI configuration
    ├── evidence.ts                    # Wikipedia/web retrieval
    ├── web-search.ts                  # Tavily web-search adapter
    ├── image-claims.ts                # Vision OCR and claim extraction
    ├── assess.ts                      # Gemini/OpenAI assessment adapters
    ├── service.ts                     # End-to-end workflow
    └── queries.ts                     # Database reads
```

## Database

- `fact_checks`: original claim, normalized claim, verdict, summary, reasoning,
  AI metadata, optional source-image hash, and time. The normalized claim has a
  unique index, and source hashes support exact-image deduplication.
- `evidence_sources`: title, URL, extract, and position for each source.
- `feedback`: optional helpful/not-helpful records for future review.

The feedback table and API remain available for a future reviewed-learning
workflow, but feedback controls are not shown in the simplified interface.
Feedback never triggers automatic training.

## API

Create a check:

```bash
curl -X POST http://localhost:3000/api/checks \
  -H "Content-Type: application/json" \
  -d '{"claim":"Apollo 11 landed on the Moon in 1969."}'
```

The response contains the result and up to three source links. Recent checks
are available from `GET /api/checks`.

Check an image:

```bash
curl -X POST http://localhost:3000/api/checks/image \
  -F "image=@/path/to/screenshot.png"
```

The image response contains extracted text, any extracted claims, and one check
per claim. JPG, PNG, and WebP files up to 6 MB are accepted.

## Development commands

```bash
npm run typecheck
npm run lint
npm run build
npx drizzle-kit studio
```

## Next learning steps

1. **Evaluate quality:** create a reviewed set of claims and expected results.
2. **Improve sources:** add reliable primary sources or a broader search API.
3. **Test changes:** measure verdicts, source relevance, latency, and cost.
4. **Build the extension:** send highlighted text to `POST /api/checks`.
5. **Learn safely:** review feedback before adding examples to any future
   training or evaluation dataset.

Do not automatically train on every user action. Feedback can be wrong or
malicious, and unreviewed training can steadily reduce quality.