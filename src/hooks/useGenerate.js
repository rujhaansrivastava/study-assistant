import { useCallback, useRef, useState } from "react";
import { assertStudySetShape } from "../lib/parseModelOutput";

const CLIENT_TIMEOUT_MS = 30000;

const ERROR_MESSAGES = {
  empty_input: "Type or paste something first.",
  input_too_long: "That's too long — try trimming it to a shorter set of notes.",
  server_missing_api_key: "The server isn't configured with an API key yet.",
  model_bad_output:
    "The model returned something we couldn't parse, even after a retry. Try rephrasing your input, or try again.",
  model_timeout: "The model took too long to respond. Try again.",
  rate_limited: "Too many requests right now — wait a few seconds and retry.",
  model_call_failed: "Couldn't reach the model. Check your connection and try again.",
  network_error: "Network error — couldn't reach the server. Is it running?",
  client_timeout: "This is taking a while — the request was cancelled. Try again.",
  unknown: "Something went wrong. Try again."
};

export function useGenerate() {
  // idle | loading | success | error
  const [status, setStatus] = useState("idle");
  const [data, setData] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  // requestId + AbortController together solve the "don't let a stale
  // response overwrite a newer one" requirement. Every call to generate()
  // bumps requestId. When a fetch resolves, we only apply its result if
  // requestId still matches what it was when that fetch started — if the
  // user fired off a newer request in the meantime, this one is stale and
  // gets silently discarded instead of clobbering the screen.
  const requestIdRef = useRef(0);
  const abortRef = useRef(null);
  const lastInputRef = useRef("");

  const generate = useCallback(async (input) => {
    const trimmed = input.trim();
    lastInputRef.current = trimmed;

    // Cancel any in-flight request before starting a new one.
    if (abortRef.current) {
      abortRef.current.abort();
    }

    const thisRequestId = ++requestIdRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("loading");
    setErrorMessage("");

    const timeoutId = setTimeout(() => controller.abort("timeout"), CLIENT_TIMEOUT_MS);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: trimmed }),
        signal: controller.signal
      });

      const body = await res.json().catch(() => null);

      // A newer request has since started — discard this result.
      if (thisRequestId !== requestIdRef.current) return;

      if (!res.ok || !body?.ok) {
        const code = body?.error || "unknown";
        setStatus("error");
        setErrorMessage(ERROR_MESSAGES[code] || ERROR_MESSAGES.unknown);
        return;
      }

      const shaped = assertStudySetShape(body.data);
      setData(shaped);
      setStatus("success");
    } catch (err) {
      if (thisRequestId !== requestIdRef.current) return; // stale, ignore

      if (err.name === "AbortError") {
        setStatus("error");
        setErrorMessage(ERROR_MESSAGES.client_timeout);
      } else {
        setStatus("error");
        setErrorMessage(ERROR_MESSAGES.network_error);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }, []);

  const retry = useCallback(() => {
    if (lastInputRef.current) generate(lastInputRef.current);
  }, [generate]);

  return { status, data, errorMessage, generate, retry };
}
