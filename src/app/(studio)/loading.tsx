export default function Loading() {
  return (
    <div className="skeleton-list">
      {[1, 2, 3, 4].map((i) => (
        <div className="skeleton" key={i} />
      ))}
    </div>
  );
}
