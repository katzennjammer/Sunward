/** Short notice shown on topics marked as health. */
export function HealthNote() {
  return (
    <p
      role="note"
      style={{
        display: "flex",
        gap: 12,
        alignItems: "flex-start",
        margin: "24px 0 0",
        maxWidth: 720,
        padding: "14px 18px",
        border: "1px solid var(--line-strong)",
        borderRadius: 16,
        background: "var(--sunk)",
        fontSize: 17,
        color: "var(--fg)",
      }}
    >
      <span aria-hidden="true" style={{ color: "var(--fg)", fontWeight: 700 }}>
        ⚕
      </span>
      <span>This isn&apos;t medical advice. Talk to a doctor about your situation.</span>
    </p>
  );
}
