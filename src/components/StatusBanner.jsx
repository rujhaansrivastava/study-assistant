export function LoadingBanner() {
  return (
    <div className="banner banner-loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>Building your study set…</span>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div className="banner banner-error" role="alert">
      <span className="banner-icon" aria-hidden="true">
        ✕
      </span>
      <div className="banner-body">
        <p>{message}</p>
        <button className="btn-secondary" onClick={onRetry}>
          Retry
        </button>
      </div>
    </div>
  );
}

export function EmptyBanner() {
  return (
    <div className="banner banner-empty">
      <p>Nothing here yet. Add a topic or paste notes above to generate flashcards and a quiz.</p>
    </div>
  );
}
