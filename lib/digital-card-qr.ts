import "server-only";
import QRCode from "qrcode";

// Q (25% recovery) survives the fold, ink bleed and the rose photo behind the
// white chip better than the library default (M).
const OPTS = { errorCorrectionLevel: "Q" as const, margin: 2 };

export async function qrSvg(text: string, margin = OPTS.margin): Promise<string> {
  return QRCode.toString(text, { ...OPTS, margin, type: "svg" });
}

export async function qrSvgDataUri(text: string): Promise<string> {
  return `data:image/svg+xml;base64,${Buffer.from(await qrSvg(text), "utf8").toString("base64")}`;
}

export async function qrPng(text: string, margin = OPTS.margin, width = 1024): Promise<Buffer> {
  return QRCode.toBuffer(text, { ...OPTS, margin, type: "png", width });
}
