import { useState } from "react";

const PLACEHOLDER =
  "Paste your notes, or just name a topic — e.g. \"the French Revolution\" or \"React useEffect cleanup functions\"...";

export default function InputForm({ onSubmit, isLoading }) {
  const [text, setText] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (!text.trim() || isLoading) return;
    onSubmit(text);
  }

  return (
    <form className="input-form" onSubmit={handleSubmit}>
      <label htmlFor="notes" className="input-label">
        Notes or topic
      </label>
      <textarea
        id="notes"
        className="input-textarea"
        placeholder={PLACEHOLDER}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        maxLength={4000}
        disabled={isLoading}
      />
      <div className="input-row">
        <span className="char-count">{text.length}/4000</span>
        <button type="submit" className="btn-primary" disabled={isLoading || !text.trim()}>
          {isLoading ? "Generating…" : "Generate study set"}
        </button>
      </div>
    </form>
  );
}
