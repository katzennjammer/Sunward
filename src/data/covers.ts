import { COVER_SCENES } from "@/components/art/scenes";

/**
 * Cover drawings people can pick for their profile (Sunward's own line
 * drawings). The keys are the ones saved on profiles, kept from when the
 * covers were paintings.
 */
export type Cover = { key: string; title: string };

export const COVERS: Cover[] = Object.entries(COVER_SCENES).map(([key, c]) => ({ key, title: c.title }));

/** The person's chosen cover, or one picked from their id so every profile has one. */
export function coverFor(id: string, key: string | null | undefined): Cover {
  const chosen = key && COVERS.find((c) => c.key === key);
  if (chosen) return chosen;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return COVERS[h % COVERS.length];
}
