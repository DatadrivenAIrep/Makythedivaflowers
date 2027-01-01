// data/vitrina-reviews.ts
//
// Google reviews for the shop's vertical screen, word for word and in the
// language they were written in. Each slide shows one long review and one
// short; `useGoogleWidget` puts the newest short ones from the live widget first.
import { REVIEWS } from "@/data/reviews";

/** The shop's Google listing, in a link short enough for a readable QR. */
export const LISTING_URL = "https://www.google.com/maps?cid=18069234769216505325";

export type ScreenReview = { author: string; text: string };

/** Longest text that fits a small card, and the big one, at reading size from the counter. */
export const SHORT_MAX = 190;
export const LONG_MAX = 360;

/** Read off the widget on 2026-12-31. */
export const SHORT_REVIEWS: ScreenReview[] = [
  { author: "Varun Goyal", text: "maky is an exceptional florist. very sweet and accommodating! i will definitely be back for more flowers!" },
  { author: "Goga Georgiano", text: "Increible trabajo, espectacular el trato con el cliente y el trabajo" },
  { author: "Azariy Yusupov", text: "This is my go to flower shop for all my special needs. Maky is incredibly talented with her creations. Flowers are always fresh and prices are reasonable. Highly recommend" },
  { author: "Roseann Zakovic", text: "Absolutely stunning flowers!!!" },
  { author: "Angelina Costello", text: "I’m lost for words an amazing place makey was nice to talk Too, Got for me exactly what I was needed so happy with my flowers Thank you DIVA flowers 💕💕" },
  { author: "T.J Gorman", text: "Very helpful staff and pretty selection" },
];

/** The site's own selection, those that fit whole: a review is never cut. */
export const LONG_REVIEWS: ScreenReview[] = REVIEWS
  .filter((r) => r.text[r.originalLang].length <= LONG_MAX)
  .map((r) => ({ author: r.author, text: r.text[r.originalLang] }));
