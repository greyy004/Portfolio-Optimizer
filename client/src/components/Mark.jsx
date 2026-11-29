// The dealt nav/footer mark ("arc", start.mjs): a small drawn glyph beside the wordmark.
function Mark({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 21C3 11.0589 11.0589 3 21 3"
        stroke="var(--accent)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default Mark;
