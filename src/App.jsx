import { useState } from "react";
import InputForm from "./components/InputForm";
import { LoadingBanner, ErrorBanner, EmptyBanner } from "./components/StatusBanner";
import FlashcardDeck from "./components/FlashcardDeck";
import QuizRunner from "./components/QuizRunner";
import { useGenerate } from "./hooks/useGenerate";

export default function App() {
  const { status, data, errorMessage, generate, retry } = useGenerate();
  const [mode, setMode] = useState("cards"); // "cards" | "quiz"

  return (
    <div className="page">
      <header className="page-header">
        <span className="eyebrow">Study Assistant</span>
        <h1>Turn any notes into flashcards and a quiz</h1>
        <p className="subtitle">
          Paste your notes or name a topic. The model returns structured data — this app
          renders it as cards you can flip and a quiz you can take, not a chat transcript.
        </p>
      </header>

      <InputForm onSubmit={generate} isLoading={status === "loading"} />

      <main className="result-area">
        {status === "loading" && <LoadingBanner />}
        {status === "error" && <ErrorBanner message={errorMessage} onRetry={retry} />}
        {status === "idle" && <EmptyBanner />}

        {status === "success" && data && (
          <>
            <div className="result-header">
              <h2>{data.topic}</h2>
              <div className="mode-switch" role="tablist" aria-label="Study mode">
                <button
                  role="tab"
                  aria-selected={mode === "cards"}
                  className={mode === "cards" ? "is-active" : ""}
                  onClick={() => setMode("cards")}
                >
                  Flashcards
                </button>
                <button
                  role="tab"
                  aria-selected={mode === "quiz"}
                  className={mode === "quiz" ? "is-active" : ""}
                  onClick={() => setMode("quiz")}
                >
                  Quiz
                </button>
              </div>
            </div>

            {mode === "cards" ? (
              <FlashcardDeck cards={data.flashcards} />
            ) : (
              <QuizRunner key={data.topic + data.quiz.length} quiz={data.quiz} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
