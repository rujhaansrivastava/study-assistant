import { z } from "zod";

// This is the contract the model must satisfy. We validate against this
// AFTER parsing, on top of asking the model (via the prompt + JSON mode)
// to follow it. Never trust the model to have actually followed instructions.
export const StudySetSchema = z
  .object({
    topic: z.string().min(1, "topic is empty"),
    flashcards: z
      .array(
        z.object({
          front: z.string().min(1),
          back: z.string().min(1)
        })
      )
      .min(3, "need at least 3 flashcards")
      .max(20),
    quiz: z
      .array(
        z.object({
          question: z.string().min(1),
          options: z.array(z.string().min(1)).min(2).max(6),
          correctIndex: z.number().int().min(0),
          explanation: z.string().optional().default("")
        })
      )
      .min(3, "need at least 3 quiz questions")
      .max(15)
  })
  // cross-field check zod can't express declaratively: correctIndex must
  // actually point at a real option, otherwise the UI would silently mark
  // the wrong answer as "correct".
  .refine(
    (data) => data.quiz.every((q) => q.correctIndex < q.options.length),
    { message: "a quiz question's correctIndex is out of range for its options" }
  );

export const SYSTEM_PROMPT = `You are a study-set generator. Given free-form notes or a topic from the user, output ONE JSON object and nothing else — no markdown fences, no commentary before or after.

The JSON object must match this exact shape:
{
  "topic": string,                     // short label for what this set covers
  "flashcards": [                      // 6 to 10 items
    { "front": string, "back": string } // front = question/term, back = answer/definition
  ],
  "quiz": [                            // 5 to 8 items
    {
      "question": string,
      "options": [string, string, string, string], // exactly 4 plausible options
      "correctIndex": number,           // 0-based index into options of the correct answer
      "explanation": string             // one sentence on why that answer is correct
    }
  ]
}

Rules:
- Base everything strictly on the user's input. If they gave a topic, use your own knowledge of it. If they pasted notes, generate from the notes.
- Do not include an "id" field, we add that ourselves.
- Every quiz question must have exactly one correct option and correctIndex must be a valid index into that question's options array.
- Return ONLY the JSON object. No prose, no markdown code fences.`;
