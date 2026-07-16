import "dotenv/config";
import express from "express";
import cors from "cors";
import Groq from "groq-sdk";
import { StudySetSchema, SYSTEM_PROMPT } from "./studySetSchema.js";

const PORT = process.env.PORT || 5174;
const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const REQUEST_TIMEOUT_MS = 25000;

const app = express();
app.use(cors());
app.use(express.json({ limit: "100kb" }));

if (!process.env.GROQ_API_KEY) {
  // Fail loudly at startup instead of failing mysteriously on the first
  // request — this is the kind of thing that's easy to lose an hour to.
  console.warn(
    "\n[WARN] GROQ_API_KEY is not set. Copy .env.example to .env and add your key.\n" +
      "Get a free key at https://console.groq.com/keys\n"
  );
}

// Fall back to a placeholder so the SDK doesn't throw at import time when
// the key is missing — we already check for a real key per-request below
// and return a clean 500 instead of crashing the whole server.
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY || "missing-key" });

// Strips ```json ... ``` fences if the model adds them despite instructions
// not to. Models frequently ignore "no markdown" instructions.
function stripCodeFences(text) {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

// Assigns stable ids server-side rather than trusting the model to produce
// unique ones (or produce them at all).
function attachIds(data) {
  return {
    topic: data.topic,
    flashcards: data.flashcards.map((c, i) => ({ id: `card-${i}`, ...c })),
    quiz: data.quiz.map((q, i) => ({ id: `q-${i}`, ...q }))
  };
}

async function callModel(userInput, { strict = false } = {}) {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: strict
        ? `Your previous response was not valid JSON matching the required shape. Try again. Respond with ONLY the JSON object, matching the shape exactly, for this input:\n\n${userInput}`
        : userInput
    }
  ];

  const completion = await groq.chat.completions.create(
    {
      model: MODEL,
      messages,
      response_format: { type: "json_object" }, // ask the provider for JSON mode
      temperature: 0.5,
      max_tokens: 2000
    },
    { timeout: REQUEST_TIMEOUT_MS }
  );

  return completion.choices?.[0]?.message?.content ?? "";
}

// One attempt = call model, strip fences, JSON.parse, zod-validate.
// Throws with a short reason string on any failure so the caller can
// decide whether to retry.
async function attemptGenerate(userInput, opts) {
  const raw = await callModel(userInput, opts);
  const cleaned = stripCodeFences(raw);

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("malformed_json");
  }

  const result = StudySetSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error("wrong_shape");
  }

  return attachIds(result.data);
}

app.post("/api/generate", async (req, res) => {
  const input = (req.body?.input ?? "").toString().trim();

  if (!input) {
    return res.status(400).json({ ok: false, error: "empty_input" });
  }
  if (input.length > 4000) {
    return res.status(400).json({ ok: false, error: "input_too_long" });
  }
  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({ ok: false, error: "server_missing_api_key" });
  }

  try {
    let data;
    try {
      // First attempt.
      data = await attemptGenerate(input, { strict: false });
    } catch (firstErr) {
      // The model got the shape wrong or returned unparseable text.
      // One automatic retry with a stricter instruction, on the theory
      // that most failures are the model being sloppy, not the task
      // being impossible. If this also fails, we give up and let the
      // client show its own retry button.
      if (firstErr.message === "malformed_json" || firstErr.message === "wrong_shape") {
        data = await attemptGenerate(input, { strict: true });
      } else {
        throw firstErr;
      }
    }

    return res.json({ ok: true, data });
  } catch (err) {
    console.error("[generate] failed:", err.message || err);

    if (err.message === "malformed_json" || err.message === "wrong_shape") {
      return res
        .status(502)
        .json({ ok: false, error: "model_bad_output", detail: err.message });
    }
    if (err.name === "APITimeoutError" || /timeout/i.test(err.message || "")) {
      return res.status(504).json({ ok: false, error: "model_timeout" });
    }
    if (err.status === 429) {
      return res.status(429).json({ ok: false, error: "rate_limited" });
    }
    return res.status(502).json({ ok: false, error: "model_call_failed" });
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
