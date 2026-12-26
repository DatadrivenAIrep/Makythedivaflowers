import localFont from "next/font/local";

/**
 * The brand's sans for the event screens. The root layout also declares it as
 * `--font-sans`, but `styles/tokens.css` overrides that variable with a family
 * name that no @font-face defines, so everywhere else the text falls back to Helvetica.
 */
export const brandSans = localFont({
  display: "swap",
  preload: false,
  src: [
    { path: "../../../../public/fonts/CabinetGrotesk/Regular.woff2", weight: "400", style: "normal" },
    { path: "../../../../public/fonts/CabinetGrotesk/Medium.woff2", weight: "500", style: "normal" },
    { path: "../../../../public/fonts/CabinetGrotesk/Bold.woff2", weight: "700", style: "normal" },
  ],
});
