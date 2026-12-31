// The referral QR as a downloadable file, the same from the panel and the portal.
import "server-only";
import { qrPng, qrSvg } from "@/lib/digital-card-qr";
import { referralQrUrl } from "@/lib/referral-link";

// The standard four modules: it gets pasted onto flyers of any colour.
const QUIET_ZONE = 4;
// The library rounds down, so asking for exactly 1024 can give 1023.
const PNG_WIDTH = 2048;

export async function referralQrResponse(slug: string, format: "png" | "svg"): Promise<Response> {
  const url = referralQrUrl(slug);
  const file = format === "png" ? new Uint8Array(await qrPng(url, QUIET_ZONE, PNG_WIDTH)) : await qrSvg(url, QUIET_ZONE);
  return new Response(file, {
    headers: {
      "Content-Type": format === "png" ? "image/png" : "image/svg+xml",
      "Content-Disposition": `attachment; filename="qr-${slug}.${format}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
