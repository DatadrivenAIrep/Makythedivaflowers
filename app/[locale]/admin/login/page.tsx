"use client";
import { useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";

export default function AdminLoginPage() {
  const t = useTranslations("admin_login");
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? `/${locale}/admin/intake`;
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        router.replace(next);
        return;
      }
      setError(res.status === 401 ? t("error_invalid") : t("error_network"));
    } catch {
      setError(t("error_network"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bone px-5 py-10">
      <span className="size-[72px] overflow-hidden rounded-full border border-admin-line bg-white">
        <Image src="/brand/logo-mark.webp" alt="" width={144} height={144} priority className="size-full scale-[1.35] object-cover" />
      </span>
      <h1 className="mt-4 text-4xl font-medium italic leading-tight tracking-tight [font-family:var(--font-admin-wordmark),var(--font-display)]">Maky the Diva</h1>
      <p className="mt-1 text-[15px] text-mute-500">{t("subtitle")}</p>
      <form onSubmit={onSubmit} className="mt-7 w-full max-w-[400px] rounded-admin-card border border-admin-line bg-white p-6 shadow-admin-card">
        <label htmlFor="admin-password" className="mb-2 block text-[15px] font-medium text-mute-600">{t("password_label")}</label>
        <input
          id="admin-password"
          autoFocus
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-ink/20 bg-admin-soft p-3.5 text-lg text-ink outline-none focus:border-rouge focus:bg-white focus:ring-1 focus:ring-rouge"
          inputMode="text"
          autoComplete="current-password"
        />
        {error && <p role="alert" className="mt-3 text-[15px] text-error">{error}</p>}
        <AdminButton type="submit" variant="primary" disabled={busy || password.length === 0} className="mt-5 min-h-12 w-full">
          {busy ? t("submitting") : t("submit")}
        </AdminButton>
      </form>
    </main>
  );
}
