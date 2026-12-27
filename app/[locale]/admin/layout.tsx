import { Fraunces } from "next/font/google";

export const dynamic = "force-dynamic";

// Fraunces' real italic, for the brand name in the panel's header and sign-in.
// Loaded here and not in the root layout so the public site doesn't change or download it.
const wordmark = Fraunces({
  style: "italic",
  subsets: ["latin"],
  variable: "--font-admin-wordmark",
  display: "swap",
  preload: false,
});

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${wordmark.variable} min-h-screen bg-bone text-ink`}>{children}</div>;
}
