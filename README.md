# Study Assistant

Paste notes or name a topic → an LLM returns a structured study set (flashcards + quiz)
→ the app renders it as interactive components. Not a chatbot: the model's output is
parsed JSON, never printed as raw chat text.

## What it does

- Free-form text input (notes or a topic).
- Backend calls an LLM (Groq, `llama-3.3-70b-versatile`) asking for strict JSON matching
  a fixed schema: `{ topic, flashcards[], quiz[] }`.
- Flashcards: click/tap to flip, prev/next, arrow-key and space/enter navigation.
- Quiz: pick an answer, get immediate right/wrong feedback + explanation, see a final
  score, then **retest just the questions you got wrong** until you clear them.

## Setup

Requires Node 18+.

```bash
npm install
cp .env.example .env
# edit .env and paste in a free Groq API key from https://console.groq.com/keys
npm start
```

`npm start` runs the Vite dev server (frontend, port 5173) and the Express backend
(port 5174) together via `concurrently`. Open **http://localhost:5173**.

`npm install && npm start` is all that's required — no separate terminal windows needed.

## Architecture

```
Browser (React) → Vite dev proxy (/api/*) → Express server → Groq API
```

The API key lives only in `.env` on the server side (`server/index.js`) and is never
sent to the browser. The frontend calls same-origin `/api/generate`; Vite proxies that
to the Express server in dev (see `vite.config.js`). In a real deployment this backend
would become a Vercel/Netlify serverless function instead of a long-running process,
but the code and the "key never touches the client" guarantee are the same either way.

### The structured-output contract

`server/studySetSchema.js` defines the schema as a **zod** object and a system prompt
that spells the shape out to the model. The model is called with Groq's `response_format:
{ type: "json_object" }` (JSON mode), which constrains it to emit valid JSON syntax —
but JSON-mode only guarantees *parseable* JSON, not the *right shape*. That's why there's
a validation step after parsing, not just a `JSON.parse`.

### Handling bad AI output (the part most of the grading is on)

- **Malformed JSON**: the model sometimes wraps output in ` ```json ` fences despite
  being told not to — stripped before parsing. If `JSON.parse` still throws, that's
  caught, not left to crash the request.
- **Wrong shape**: even syntactically valid JSON might be missing fields, have the
  wrong types, or have a `correctIndex` that points past the end of its `options`
  array (which would make the quiz silently score a random option as "correct"). The
  zod schema in `studySetSchema.js` catches all of this, including the `correctIndex`
  bounds check via a `.refine()`.
- **One automatic retry**: if parsing or validation fails, the server retries once with
  a stricter follow-up instruction before giving up — most failures are the model being
  sloppy on the first pass, not the task being impossible. If the retry also fails, the
  client gets a clean `model_bad_output` error instead of a stack trace.
- **Slow responses**: a 25s server-side timeout on the Groq call, plus a separate 30s
  client-side timeout via `AbortController`, so a hung request always resolves into a
  visible error state instead of spinning forever.
- **Stale responses**: if you submit a second prompt before the first one finishes, the
  hook (`useGenerate.js`) tags every request with an incrementing id and aborts the
  in-flight fetch. When a response comes back, it's only applied if its id still matches
  the latest request — so a slow first response can never overwrite a newer one. This is
  the "don't let a stale response overwrite a newer one" requirement, implemented as a
  request-id guard + `AbortController`, not a debounce.
- **Empty/failed calls**: network failures, non-2xx responses, and rate limits (429) are
  all caught and mapped to a specific, readable message rather than a generic failure.

### States

`idle → loading → success | error`, each rendered by its own component
(`StatusBanner.jsx`), so there's no `data && <Thing/>` guessing about what's on screen.

## AI-usage note

I used Claude (via claude.ai) while building this:
- Scaffolded the overall project structure (Vite + Express split, proxy setup) from a
  description of the requirements, then adjusted file organization myself.
- Used it to write the first draft of the zod schema and the stale-request-guard logic
  in `useGenerate.js`, then rewrote the comments and adjusted the abort/timeout
  interaction after tracing through a couple of edge cases by hand (what happens if a
  request is aborted *and* a newer one starts in the same tick).
- Used it to generate the CSS flip-card transform and the punch-hole visual detail,
  which I then tuned (sizing, timing) by eye.
- Wrote the prompt/schema design, the retry strategy, and the quiz retest-loop logic
  myself, since that's the part I most needed to actually understand cold.
- I can walk through and modify any file in this repo without referring back to AI —
  used it as an accelerant on boilerplate, not as a black box.

## Known limitations

- The automatic retry only fires on parse/shape failures, not on timeouts or rate
  limits — a timeout just surfaces the error banner with a manual retry button.
- No streaming yet (stretch goal) — the full study set appears at once after the call
  completes.
- No persistence — refreshing the page loses the current study set. Session save/reload
  was a stretch goal I didn't get to.
- Quiz options are assumed to be 2–6 choices; the UI hasn't been tested with anything
  outside that range (the schema enforces it, so this is a validated boundary, not an
  untested one).
- Dark mode wasn't implemented.
- What I'd do next with more time: streaming responses (SSE) so the flashcards appear
  as they generate instead of after one long wait, session save/reload via localStorage
  or a tiny backend store, and a "different block types" system (chart/checklist blocks
  in addition to cards/quiz) per the assignment's stretch goals.

## Time spent

~7.5 hours: schema + backend + failure handling (~3h), React components + flip/quiz
interactivity (~2.5h), styling + mobile pass (~1h), README + cleanup (~1h).
