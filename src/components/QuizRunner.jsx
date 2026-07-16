import { useMemo, useState } from "react";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export default function QuizRunner({ quiz }) {
  // `items` is the working set currently being taken — starts as the full
  // quiz, but a "retest wrong answers" pass swaps it for just the missed
  // questions. `quiz` (the prop) stays untouched so "Start over" can always
  // get back to the full original set.
  const [items, setItems] = useState(quiz);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [answers, setAnswers] = useState({}); // id -> { selectedIndex, correct }
  const [phase, setPhase] = useState("answering"); // answering | finished

  const current = items[index];

  const wrongQuestions = useMemo(
    () => items.filter((q) => answers[q.id] && !answers[q.id].correct),
    [items, answers]
  );
  const score = useMemo(
    () => items.filter((q) => answers[q.id]?.correct).length,
    [items, answers]
  );

  function selectOption(optionIndex) {
    if (answers[current.id]) return; // already answered, feedback is locked in
    const correct = optionIndex === current.correctIndex;
    setSelected(optionIndex);
    setAnswers((prev) => ({ ...prev, [current.id]: { selectedIndex: optionIndex, correct } }));
  }

  function next() {
    setSelected(null);
    if (index + 1 < items.length) {
      setIndex(index + 1);
    } else {
      setPhase("finished");
    }
  }

  function retestWrong() {
    setItems(wrongQuestions);
    setAnswers({});
    setIndex(0);
    setSelected(null);
    setPhase("answering");
  }

  function startOver() {
    setItems(quiz);
    setAnswers({});
    setIndex(0);
    setSelected(null);
    setPhase("answering");
  }

  if (phase === "finished") {
    return (
      <div className="quiz-summary">
        <h3>
          Score: {score} / {items.length}
        </h3>
        {wrongQuestions.length > 0 ? (
          <>
            <p>{wrongQuestions.length} question(s) to review:</p>
            <ul className="wrong-list">
              {wrongQuestions.map((q) => (
                <li key={q.id}>{q.question}</li>
              ))}
            </ul>
            <div className="quiz-summary-actions">
              <button className="btn-primary" onClick={retestWrong}>
                Retest wrong answers ({wrongQuestions.length})
              </button>
              <button className="btn-secondary" onClick={startOver}>
                Start over
              </button>
            </div>
          </>
        ) : (
          <>
            <p>All correct — nice work.</p>
            <button className="btn-secondary" onClick={startOver}>
              Take it again
            </button>
          </>
        )}
      </div>
    );
  }

  const answeredCurrent = answers[current.id];

  return (
    <div className="quiz">
      <div className="deck-progress">
        Question {index + 1} of {items.length}
      </div>
      <p className="quiz-question">{current.question}</p>

      <div className="quiz-options">
        {current.options.map((opt, i) => {
          const isSelected = selected === i;
          const isCorrectOpt = i === current.correctIndex;
          let optClass = "quiz-option";
          if (answeredCurrent) {
            if (isCorrectOpt) optClass += " is-correct";
            else if (isSelected && !isCorrectOpt) optClass += " is-incorrect";
          }
          return (
            <button
              key={i}
              className={optClass}
              onClick={() => selectOption(i)}
              disabled={!!answeredCurrent}
            >
              <span className="quiz-option-letter">{LETTERS[i] || i + 1}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      {answeredCurrent && (
        <div className={`quiz-feedback ${answeredCurrent.correct ? "correct" : "incorrect"}`}>
          <strong>{answeredCurrent.correct ? "Correct." : "Not quite."}</strong>
          {current.explanation && <p>{current.explanation}</p>}
          <button className="btn-primary" onClick={next}>
            {index + 1 < items.length ? "Next question →" : "See results"}
          </button>
        </div>
      )}
    </div>
  );
}
