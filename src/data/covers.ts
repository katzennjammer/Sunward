/** Cover paintings people can pick for their profile (public-domain works Sunward ships with). */
export type Cover = { key: string; file: string; title: string; artist: string };

const IMG = "/assets/images/";

export const COVERS: Cover[] = [
  { key: "harvesters", file: `${IMG}pieter-bruegel-the-elder-the-harvesters-google-art-project.jpg`, title: "The Harvesters", artist: "Pieter Bruegel the Elder" },
  { key: "starry-night", file: `${IMG}van-gogh-starry-night-google-art-project.jpg`, title: "The Starry Night", artist: "Vincent van Gogh" },
  { key: "icarus", file: `${IMG}pieter-bruegel-de-oude-de-val-van-icarus.jpg`, title: "Landscape with the Fall of Icarus", artist: "after Pieter Bruegel" },
  { key: "babel", file: `${IMG}pieter-bruegel-the-elder-the-tower-of-babel-vienna-google-art-project-.jpg`, title: "The Tower of Babel", artist: "Pieter Bruegel the Elder" },
  { key: "herring-net", file: `${IMG}winslow-homer-the-herring-net.jpg`, title: "The Herring Net", artist: "Winslow Homer" },
  { key: "sower", file: `${IMG}jean-francois-millet-the-sower-google-art-project.jpg`, title: "The Sower", artist: "Jean-François Millet" },
  { key: "gleaners", file: `${IMG}jean-francois-millet-gleaners-google-art-project-2.jpg`, title: "The Gleaners", artist: "Jean-François Millet" },
  { key: "astronomer", file: `${IMG}johannes-vermeer-the-astronomer-1668.jpg`, title: "The Astronomer", artist: "Johannes Vermeer" },
  { key: "geographer", file: `${IMG}johannes-vermeer-the-geographer-google-art-project.jpg`, title: "The Geographer", artist: "Johannes Vermeer" },
  { key: "philosopher", file: `${IMG}rembrandt-the-philosopher-in-meditation.jpg`, title: "Philosopher in Meditation", artist: "Rembrandt" },
  { key: "sun", file: `${IMG}nasa-sdo-sun-filament.jpg`, title: "The Sun", artist: "NASA Solar Dynamics Observatory" },
];

/** The person's chosen cover, or one picked from their id so every profile has one. */
export function coverFor(id: string, key: string | null | undefined): Cover {
  const chosen = key && COVERS.find((c) => c.key === key);
  if (chosen) return chosen;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return COVERS[h % COVERS.length];
}
