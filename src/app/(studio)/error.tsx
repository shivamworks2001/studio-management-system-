"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty">
      <h1>Something didn’t load</h1>
      <p>Please retry. Your saved records are safe.</p>
      <button className="btn" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
