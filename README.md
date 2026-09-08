# Study Assistant

You give it notes or a topic, it calls an LLM, and the LLM's response gets turned into flashcards you can flip through and a quiz you can take.

The key idea is that the model doesn't return plain chat text. It returns structured JSON that my code validates and renders into interactive React components.

## Demo

Video: https://drive.google.com/file/d/1osA2_3fPyWLcwuur8hpauRg38rxs1CSA/view?usp=sharing

## Features

- Generate flashcards from notes or any study topic
- Interactive flashcards with flip animations and keyboard navigation
- Multiple-choice quiz with instant feedback and explanations
- Retest only the questions answered incorrectly
- Structured AI output validation with automatic recovery from common model errors
- Responsive UI that works on desktop and mobile

## What it does

- Free-form text box — paste your notes or just type a topic like **"The French Revolution."**
- The backend asks an LLM (Groq's `llama-3.3-70b-versatile`) for JSON matching a shape I define:
  `{ topic, flashcards[], quiz[] }`.
- Flashcards flip on click, you can go previous/next, and there's keyboard support (arrow keys to navigate, space/enter to flip).
- Quiz gives instant feedback for every question (right/wrong + explanation), a score at the end, and a **Retest Wrong Answers** mode that only asks the questions you missed until you get them right.

---

# Getting it running

### Requirements

- Node.js 18 or later

```bash
npm install
cp .env.example .env

# Open .env and paste in a free Groq API key
# https://console.groq.com/keys

npm start
```

`npm start` launches both the frontend (Vite, port **5173**) and backend (Express, port **5174**) together using `concurrently`, so you don't need multiple terminals.

Open:

```
http://localhost:5173
```

---

# How it's put together

```
Browser (React)
        │
        ▼
Vite Dev Proxy (/api/*)
        │
        ▼
Express Backend
        │
        ▼
Groq API
```

I didn't want the API key anywhere near the browser, so the frontend only ever calls `/api/generate`.

During development, Vite proxies that request to the Express backend. The API key and the actual Groq request both stay inside `server/index.js`.

If I deployed this, I'd probably swap the Express server for a Vercel serverless function, but the important part wouldn't change—the API key never reaches the client.

## Getting structured output from the model

`server/studySetSchema.js` contains both the Zod schema and the system prompt describing the JSON shape.

I'm using Groq's JSON mode:

```js
response_format: { type: "json_object" }
```

That guarantees the response is valid JSON syntax—but **not** that it's the JSON I actually asked for.

Because of that, every response is still validated against the schema after parsing.

JSON mode guarantees:

-  Valid JSON

It does **not** guarantee:

-  Correct fields
-  Correct types
-  Valid quiz indexes

That's what Zod validation is for.

---

# Where most of the effort actually went — handling the model when it gets things wrong

This is what the assignment says it's grading most heavily, so it's where I spent the majority of my time.

### Malformed JSON

The model occasionally wraps responses inside ` ```json ` fences even when instructed not to.

Those fences are stripped before parsing.

If parsing still fails, the error is caught instead of crashing the request.

---

### Correct JSON, wrong structure

Sometimes the model returns valid JSON that's still incorrect.

Examples include:

- Missing fields
- Incorrect types
- A `correctIndex` pointing outside the `options` array

That last one actually happened during testing.

Without validation, the quiz would quietly mark the wrong answer as correct.

The Zod schema catches all of these cases, including the `correctIndex` bounds check using `.refine()`.

---

### Automatic retry

If parsing or validation fails, the backend retries once using a stricter follow-up instruction.

In practice, most failures were the model being sloppy rather than the task being impossible.

If the retry also fails, the client receives a clean `model_bad_output` error instead of a stack trace.

---

### Slow requests

The backend applies a **25-second timeout** to the Groq request.

The frontend has its own **30-second timeout** using `AbortController`.

That guarantees a hung request eventually becomes a visible error instead of an endless loading spinner.

---

### Stale responses

If the user submits another prompt before the first finishes, I don't want the older response arriving later and replacing the newer one.

`useGenerate.js` assigns every request an incrementing ID.

When a response returns, it's only applied if its request ID still matches the newest request.

Older responses are discarded.

I tested this by intentionally delaying the backend and firing two requests quickly. The older response never replaced the newer one.

---

### Other failure cases

Network failures, non-200 responses, invalid API keys, and rate limiting (`429`) are all handled and mapped to readable error messages instead of one generic failure message.

---

# App states

The UI explicitly models:

```
idle
  ↓
loading
  ↓
success OR error
```

Each state has its own rendering inside `StatusBanner.jsx`.

I preferred this over sprinkling `if (data)` checks everywhere because it makes the UI state predictable.

---

# Where I used AI

The assignment asks for honesty here, so here's exactly what I used it for.

- Claude helped scaffold the initial project layout (Vite + Express split and proxy configuration).
- I used it for the first draft of the Zod schema and the stale-request handling in `useGenerate.js`.
- I then traced through the request lifecycle myself, especially the race condition where one request is aborted while another starts.
- Claude also generated the initial flip-card CSS and the punch-hole styling, which I later adjusted manually.
- I designed the prompt, retry strategy, schema, and quiz retest flow myself.

I can explain every file in this repository without referring back to AI.

For me, AI sped up boilerplate and first drafts—it wasn't a substitute for understanding the code.

---

# Known limitations

- Automatic retry only runs for parse/validation failures. Timeouts and rate limits simply display an error with a manual retry.
- No streaming responses yet—the complete study set appears after generation finishes.
- Study sessions are not persisted. Refreshing the page clears the current session.
- The quiz assumes between **2 and 6 options** per question. The schema enforces this range.
- Dark mode wasn't implemented.

With more time I'd add:

- Streaming responses
- Session persistence
- Additional AI block types (checklists, charts, timelines, etc.)

---

# Time spent

Approximately **7.5 hours**

- Schema, backend, and AI failure handling — **~3 hours**
- React components and quiz/flashcard interactions — **~2.5 hours**
- Styling and responsive/mobile polish — **~1 hour**
- README, testing, and cleanup — **~1 hour**
