/**
 * Fixed site content (not from the database): links, roles and the paintings
 * on the About page. Topics and answers come from the database; see
 * src/lib/data.ts.
 */

const IMG = "/assets/images/";

/** A topic in menus and pickers. */
export type TopicSummary = {
  slug: string;
  title: string;
  category: string;
  /** Health topics show a short "this isn't medical advice" note. */
  health?: boolean;
};

export const topicHref = (slug: string, group?: number) => `/topic/${slug}${group !== undefined ? `?group=${group}` : ""}`;

/** "health", "money-and-work": a category's part of the address. */
export const categorySlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** A category's own page. */
export const categoryHref = (name: string) => `/topics/${categorySlug(name)}`;

/** Categories with their topic counts, in first-seen order. */
export function topicCategories(topics: TopicSummary[]): { name: string; count: number }[] {
  return [...new Set(topics.map((t) => t.category))].map((name) => ({ name, count: topics.filter((t) => t.category === name).length }));
}

/** "Try:" chips under the home search box, when these topics exist. */
export const EXAMPLE_TOPIC_SLUGS = ["sleep", "coffee", "exams"];

/** "I am a…" choices on the Share form and the account page. */
export const ROLES = [
  "Student",
  "Parent",
  "Grandparent",
  "Teacher",
  "Farmer",
  "Fisherman",
  "Nurse or doctor",
  "Professor",
  "Worker",
  "Other",
];

export type Contributor = { label: string; img: string; pos: string };

/** "Who shares their knowledge" on the About page (paintings, not real people). */
export const CONTRIBUTORS: Contributor[] = [
  { label: "Student", img: IMG + "johannes-vermeer-the-lacemaker-c-1669-1671.jpg", pos: "48% 22%" },
  { label: "Grandmother", img: IMG + "whistlers-mother-high-res.jpg", pos: "62% 30%" },
  { label: "Farmer", img: IMG + "jean-francois-millet-the-sower-google-art-project.jpg", pos: "50% 22%" },
  { label: "Fisherman", img: IMG + "winslow-homer-the-herring-net.jpg", pos: "52% 40%" },
  { label: "Professor", img: IMG + "johannes-vermeer-the-geographer-google-art-project.jpg", pos: "52% 30%" },
];
