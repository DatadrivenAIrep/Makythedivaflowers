"use client";
import { memo, useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { ArrowCounterClockwise, Camera } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import Switch from "@/components/admin/ui/Switch";
import { defaultTvVisible, hasTvQualityCover } from "@/lib/tv-showcase";
import type { Product } from "@/types/product";
import PriceRow from "./PriceRow";

type Props = {
  product: Product;
  locale: "en" | "es";
  initialPrices?: Record<string, number>;
  initialPhoto?: string;
  /** Maky's own choice, if there is one. */
  initialTv?: boolean;
  /** Out of the search, but still there: a price being typed must not be lost. */
  hidden: boolean;
};

/** A product with its photo, its place on the TV and its prices. Memoized: there are over 200 of them. */
function ProductCard({ product, locale, initialPrices, initialPhoto, initialTv, hidden }: Props) {
  const t = useTranslations("admin_products");
  const reasonId = useId();
  const [prices, setPrices] = useState<Record<string, number | undefined>>(initialPrices ?? {});
  const [photo, setPhoto] = useState(initialPhoto);
  const [tv, setTv] = useState(initialTv);
  const [busy, setBusy] = useState<"photo" | "tv" | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const working = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const changeRef = useRef<HTMLButtonElement>(null);
  const restored = useRef(false);

  // «Restaurar» is gone once it worked: the button beside it takes the keyboard.
  useEffect(() => {
    if (busy || !restored.current) return;
    restored.current = false;
    changeRef.current?.focus();
  }, [busy]);

  const name = product.title[locale];
  const src = photo ?? product.images[0]?.src;
  // The TV shows the cover the shop shows, including Maky's uploaded one.
  const shown = photo ? { ...product, images: product.images.map((img, i) => (i === 0 ? { ...img, src: photo } : img)) } : product;
  const tvReady = hasTvQualityCover(shown);
  const onTv = tvReady && (tv ?? defaultTvVisible(product));

  /** One change at a time; `action` gives what to say when it goes well, or throws. */
  async function run(kind: "photo" | "tv", failure: string, action: () => Promise<string | null>) {
    if (working.current) return;
    working.current = true;
    setBusy(kind); setOutcome(null);
    try {
      const text = await action();
      setOutcome(text ? { ok: true, text } : null);
    } catch {
      setOutcome({ ok: false, text: failure });
    }
    working.current = false;
    setBusy(null);
  }

  async function request(url: string, init: RequestInit): Promise<Response> {
    const res = await fetch(url, init);
    if (!res.ok) throw new Error(String(res.status));
    return res;
  }
  const json = (method: string, body: object): RequestInit =>
    ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  const changePhoto = (file: File) => run("photo", t("photo_error"), async () => {
    const form = new FormData();
    form.append("productId", product.id);
    form.append("file", file);
    const res = await request("/api/admin/product-images", { method: "POST", body: form });
    setPhoto(((await res.json()) as { src: string }).src);
    return t("photo_saved");
  });

  const restorePhoto = () => run("photo", t("photo_reset_error"), async () => {
    await request("/api/admin/product-images", json("DELETE", { productId: product.id }));
    setPhoto(undefined);
    restored.current = true;
    return t("photo_restored");
  });

  const changeTv = (visible: boolean) => run("tv", t("tv_error"), async () => {
    await request("/api/admin/tv-showcase", json("PUT", { productId: product.id, visible }));
    setTv(visible);
    return null;
  });

  return (
    <li aria-label={name} hidden={hidden} className="overflow-hidden rounded-admin-card border border-admin-line bg-white shadow-admin-card">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 flex-1 basis-60 items-center gap-3.5">
          {src && (
            <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-mute-100">
              <Image src={src} alt="" fill sizes="56px" className="object-cover" unoptimized={!!photo} />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-lg font-medium leading-tight text-ink [overflow-wrap:anywhere]">{name}</h2>
            <p className="text-sm capitalize text-mute-600">{product.category}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Switch label={`${t("tv_label")} — ${name}`} checked={onTv} busy={busy === "tv"} disabled={!tvReady} describedBy={tvReady ? undefined : reasonId}
            onChange={(next) => void changeTv(next)} onText={t("tv_label")} offText={t("tv_off")} />
          {!tvReady && <span id={reasonId} className="text-sm text-mute-600">{t("tv_low_res")}</span>}
        </div>
        <div className="flex w-full flex-wrap gap-2">
          <AdminButton ref={changeRef} type="button" icon={Camera} disabled={busy === "photo"} aria-label={t("change_photo_label", { name })} onClick={() => fileRef.current?.click()}>
            {busy === "photo" ? t("photo_saving") : t("change_photo")}
          </AdminButton>
          {photo && (
            <AdminButton type="button" variant="ghost" icon={ArrowCounterClockwise} disabled={busy === "photo"} aria-label={t("reset_photo_label", { name })} onClick={() => void restorePhoto()}>
              {t("reset_photo")}
            </AdminButton>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" tabIndex={-1} aria-hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void changePhoto(file);
              e.target.value = ""; // so the same file can be picked again
            }} />
        </div>
        {outcome && <div className="w-full"><Result outcome={outcome} className="" /></div>}
      </div>
      <ul>
        {product.variants.map((v) => (
          <PriceRow key={v.id} productId={product.id} productName={name} variantId={v.id} size={v.label[locale]} subtitle={v.subtitle?.[locale]}
            baseCents={v.priceCents} overrideCents={prices[v.id]} onSaved={(cents) => setPrices((p) => ({ ...p, [v.id]: cents }))} />
        ))}
      </ul>
    </li>
  );
}

export default memo(ProductCard);
