/** Painting crops used as portraits for featured people. [image, CSS object-position] */
const IMG = "/assets/images/";

export const PORTRAIT = {
  lacemaker: [IMG + "johannes-vermeer-the-lacemaker-c-1669-1671.jpg", "48% 22%"],
  mother: [IMG + "whistlers-mother-high-res.jpg", "62% 30%"],
  sower: [IMG + "jean-francois-millet-the-sower-google-art-project.jpg", "50% 20%"],
  fisher: [IMG + "winslow-homer-the-herring-net.jpg", "52% 40%"],
  geographer: [IMG + "johannes-vermeer-the-geographer-google-art-project.jpg", "52% 30%"],
  anatomy: [IMG + "rembrandt-the-anatomy-lesson-of-dr-nicolaes-tulp.jpg", "82% 35%"],
  astronomer: [IMG + "johannes-vermeer-the-astronomer-1668.jpg", "45% 35%"],
  milkmaid: [IMG + "johannes-vermeer-het-melkmeisje-google-art-project.jpg", "50% 35%"],
  philosopher: [IMG + "rembrandt-the-philosopher-in-meditation.jpg", "30% 55%"],
  potato: [IMG + "van-willem-vincent-gogh-die-kartoffelesser-03850.jpg", "50% 45%"],
  gleaners: [IMG + "jean-francois-millet-gleaners-google-art-project-2.jpg", "30% 60%"],
  angelus: [IMG + "jean-francois-millet-el-angelus-museo-de-orsay-1857-1859-oleo-sobre-li.jpg", "65% 40%"],
  harvesters: [IMG + "pieter-bruegel-the-elder-the-harvesters-google-art-project.jpg", "30% 55%"],
} as const;

export type PortraitKey = keyof typeof PORTRAIT;

/** Spreads a portrait into a FeaturedSide's img/pos. */
export const portrait = (k: PortraitKey) => ({ img: PORTRAIT[k][0], pos: PORTRAIT[k][1] });
