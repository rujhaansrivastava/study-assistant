import { useEffect, useState } from "react";

export default function FlashcardDeck({ cards }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const card = cards[index];

  function goTo(newIndex) {
    setIndex(((newIndex % cards.length) + cards.length) % cards.length);
    setFlipped(false);
  }

 useEffect(() => {
    function onKeyDown(e) {
      // Don't hijack the spacebar/enter/arrows while the user is typing
      // in a text field (e.g. the notes textarea) — those keys need to
      // do their normal job there, not flip the flashcard sitting below.
      const target = e.target;
      const isTyping =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === "ArrowRight") goTo(index + 1);
      if (e.key === "ArrowLeft") goTo(index - 1);
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, cards.length]);

  if (!card) return null;

  return (
    <div className="deck">
      <div className="deck-progress">
        Card {index + 1} of {cards.length}
      </div>

      <button
        className={`flashcard ${flipped ? "is-flipped" : ""}`}
        onClick={() => setFlipped((f) => !f)}
        aria-label="Flip card"
      >
        <div className="flashcard-inner">
          <div className="flashcard-face flashcard-front">
            <span className="flashcard-hint">TERM</span>
            <p>{card.front}</p>
          </div>
          <div className="flashcard-face flashcard-back">
            <span className="flashcard-hint">ANSWER</span>
            <p>{card.back}</p>
          </div>
        </div>
      </button>

      <div className="deck-controls">
        <button className="btn-secondary" onClick={() => goTo(index - 1)}>
          ← Prev
        </button>
        <button className="btn-secondary" onClick={() => setFlipped((f) => !f)}>
          Flip
        </button>
        <button className="btn-secondary" onClick={() => goTo(index + 1)}>
          Next →
        </button>
      </div>
      <p className="deck-hint">Tip: arrow keys to move, space/enter to flip.</p>
    </div>
  );
}
