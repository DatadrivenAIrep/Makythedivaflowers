import { ImageResponse } from "next/og";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

export const alt =
  "Mother's Day Flowers · Long Island Same-Day Delivery — Diva Flowers";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// No date here: chat apps cache this picture for months.
export default async function Image({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const copy = (locale === "es" ? es : en).mothers_day;

  return new ImageResponse(
    (
      <div
        style={{
          background: "#f5f0eb",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "80px",
        }}
      >
        <div
          style={{
            fontSize: 16,
            letterSpacing: "0.25em",
            textTransform: "uppercase",
            color: "#B8345E",
            marginBottom: 24,
          }}
        >
          {copy.og_badge}
        </div>
        <div
          style={{
            fontSize: 64,
            fontWeight: 700,
            color: "#1a1a1a",
            textAlign: "center",
            lineHeight: 1.1,
          }}
        >
          {copy.og_title}
        </div>
        <div
          style={{
            marginTop: 32,
            fontSize: 22,
            color: "#6b6b6b",
            textAlign: "center",
          }}
        >
          {copy.og_sub}
        </div>
      </div>
    ),
    { ...size },
  );
}
