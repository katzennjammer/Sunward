/**
 * Inline <script> that runs before React hydrates (pattern from Next's
 * "Preventing flash before hydration" guide).
 *
 * suppressHydrationWarning: React keeps whatever the DOM has here. That also
 * covers browser extensions that inject their own <script> into <head> before
 * React loads, which otherwise shows up as a hydration attribute mismatch.
 * The type switch avoids React's dev warning about rendering <script> tags.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
