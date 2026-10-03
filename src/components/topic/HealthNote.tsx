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
        border: "1px solid rgba(242,177,52,.6)",
        borderRadius: 16,
        background: "rgba(242,177,52,.08)",
        fontSize: 17,
        color: "var(--fg)",
      }}
    >
      <span aria-hidden="true" style={{ color: "var(--warn)", fontWeight: 700 }}>
        ⚕
      </span>
      <span>This isn&apos;t medical advice. Talk to a doctor about your situation.</span>
    </p>
  );
}
