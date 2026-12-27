"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Flower, Plus } from "@phosphor-icons/react/dist/ssr";
import AdminButton, { buttonClass } from "@/components/admin/dashboard/AdminButton";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import StatusTag from "@/components/admin/ui/StatusTag";
import { daysUntil } from "@/lib/event-format";
import { classifyEvent } from "@/lib/events";
import type { EventSummary } from "@/lib/event-storage";
import NewEventForm from "./NewEventForm";
import { HEADING, SEARCH } from "./styles";

type Payload = { events: EventSummary[]; usage: { bytes: number; maxBytes: number } };
type Props = { locale: string; initial: Payload & { today: string } };

const SEARCH_DEBOUNCE_MS = 250;

/** "YYYY-MM-DD" read as a local calendar day, so it never shifts with the time zone. */
function localDay(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDay(ymd: string, locale: string, upcoming: boolean): string {
  const options: Intl.DateTimeFormatOptions = upcoming
    ? { weekday: "short", day: "2-digit", month: "short" }
    : { day: "numeric", month: "short", year: "numeric" };
  const text = localDay(ymd).toLocaleDateString(locale === "es" ? "es-ES" : "en-US", options);
  return upcoming ? text.replace(/,/g, "") : text;
}

const gigabytes = (bytes: number) => bytes / 1_000_000_000;

/** Undated events go last. */
const byDate = (a: EventSummary, b: EventSummary) =>
  (a.eventDate ?? "9999-99-99").localeCompare(b.eventDate ?? "9999-99-99");

export default function EventsBoard({ locale, initial }: Props) {
  const t = useTranslations("admin_events");
  // `q` is the search that produced the list, which lags behind the box while typing.
  const [data, setData] = useState<Payload & { q: string }>({ ...initial, q: "" });
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(false);
  const [tries, setTries] = useState(0);
  const searched = useRef(false);

  useEffect(() => {
    if (!searched.current) return; // the server already sent the unfiltered list
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/events?q=${encodeURIComponent(query)}`, {
          cache: "no-store",
          signal: abort.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        setData({ ...((await res.json()) as Payload), q: query });
        setError(false);
      } catch {
        if (!abort.signal.aborted) setError(true);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [query, tries]);

  const upcoming = data.events.filter((e) => classifyEvent(e.eventDate, initial.today) === "upcoming").sort(byDate);
  const archive = data.events.filter((e) => classifyEvent(e.eventDate, initial.today) === "archive").sort((a, b) => byDate(b, a));
  const basesOut = archive.filter((e) => e.pendingBases > 0);
  const nothingYet = data.events.length === 0 && data.q === "";

  const newButton = (variant: "outline" | "primary") => (
    <AdminButton type="button" variant={variant} icon={Plus} onClick={() => setAdding(true)}>{t("new_event")}</AdminButton>
  );

  return (
    <div className="mx-auto max-w-6xl pb-16">
      <div className="mb-6">
        <PageHeading wide title={t("title")} description={t("board_description")} actions={
          <>
            <Link href={`/${locale}/admin/events/materials`} className={buttonClass("secondary")}>{t("materials")}</Link>
            {newButton("outline")}
          </>
        } />
      </div>
      <input type="search" value={query} aria-label={t("search")} placeholder={t("search")}
        onChange={(e) => { searched.current = true; setQuery(e.target.value); }}
        className={`${SEARCH} mb-8`} />

      {error && (
        <div className="mb-6">
          <Notice action={<AdminButton onClick={() => { searched.current = true; setTries((n) => n + 1); }}>{t("retry")}</AdminButton>}>{t("error_load")}</Notice>
        </div>
      )}

      {nothingYet ? (
        <div className="flex flex-col items-center gap-4 rounded-admin-card border border-admin-line bg-white shadow-admin-card px-6 py-16 text-center text-mute-500">
          <p>{t("empty")}</p>
          {newButton("primary")}
        </div>
      ) : data.events.length === 0 ? (
        <p className="rounded-admin-card border border-admin-line bg-white shadow-admin-card px-6 py-12 text-center text-mute-500">{t("no_results")}</p>
      ) : (
        <>
          <Section title={t("upcoming")} events={upcoming} locale={locale} today={initial.today} />
          {basesOut.length > 0 && <Section title={t("bases_out")} events={basesOut} locale={locale} />}
          <Section title={t("archive")} events={archive} locale={locale} gallery />
        </>
      )}

      <p className="mt-10 text-center text-sm text-mute-500">
        {t("usage", {
          used: gigabytes(data.usage.bytes).toFixed(1),
          max: String(Number(gigabytes(data.usage.maxBytes).toFixed(1))),
        })}
      </p>

      {adding && <NewEventForm locale={locale} onClose={() => setAdding(false)} />}
    </div>
  );
}

type SectionProps = {
  title: string;
  events: EventSummary[];
  locale: string;
  /** Set for the upcoming list: big date and countdown. */
  today?: string;
  /** Photo cards instead of rows. */
  gallery?: boolean;
};

function Section({ title, events, locale, today, gallery = false }: SectionProps) {
  const t = useTranslations("admin_events");
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mb-10">
      <h2 id={headingId} className={`${HEADING} mb-3`}>{title}</h2>
      {events.length === 0 ? (
        <p className="text-[15px] text-mute-500">{t("empty_section")}</p>
      ) : (
        <ul className={gallery ? "grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" : "flex flex-col gap-2.5"}>
          {events.map((e) => (
            <li key={e.id}>
              {gallery ? <GalleryCard event={e} locale={locale} /> : <Row event={e} locale={locale} today={today} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PendingBases({ count }: { count: number }) {
  const t = useTranslations("admin_events");
  if (count === 0) return null;
  return <StatusTag tone="attention">{t("pending_bases", { count })}</StatusTag>;
}

function Cover({ token, className }: { token: string | null; className: string }) {
  if (!token) return <span aria-hidden className={`${className} grid place-items-center bg-mute-100 text-mute-300`}><Flower size={28} weight="light" /></span>;
  // Private file behind the admin session: next/image would have to fetch it without the cookie.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/api/admin/event-files/${token}`} alt="" loading="lazy" className={`${className} bg-mute-100 object-cover`} />;
}

const LINK = "transition-[background-color,transform] hover:bg-admin-soft active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rouge";

function Row({ event: e, locale, today }: { event: EventSummary; locale: string; today?: string }) {
  const t = useTranslations("admin_events");
  const upcoming = today !== undefined;
  const day = e.eventDate ? localDay(e.eventDate) : null;
  return (
    <Link href={`/${locale}/admin/events/${e.id}`}
      className={`flex items-center gap-4 rounded-admin-card border border-admin-line bg-white shadow-admin-card p-3 pr-5 ${LINK}`}>
      <Cover token={e.coverToken} className="h-20 w-16 shrink-0 rounded-b-xl rounded-t-[2rem]" />
      <span aria-hidden className="w-14 shrink-0 text-center leading-none">
        <span className="block font-display text-3xl tabular-nums">{day ? day.getDate() : "–"}</span>
        {day && (
          <span className="mt-1 block text-sm text-mute-500">
            {day.toLocaleDateString(locale === "es" ? "es-ES" : "en-US", { month: "short" })}
          </span>
        )}
      </span>
      <span className="sr-only">{e.eventDate ? formatDay(e.eventDate, locale, upcoming) : t("no_date")}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
        <span className="min-w-0 sm:flex-1">
          <span className="line-clamp-2 text-lg font-medium leading-snug">{e.name}</span>
          <span className="line-clamp-2 text-[15px] leading-snug text-mute-500">
            {[e.venue, t("items", { count: e.itemCount })].filter(Boolean).join(", ")}
          </span>
        </span>
        <span className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 sm:flex-col sm:items-end">
          {upcoming && e.eventDate && (
            <span className="text-[15px] font-medium text-rouge">{t("days_left", { count: daysUntil(e.eventDate, today) })}</span>
          )}
          <PendingBases count={e.pendingBases} />
        </span>
      </span>
    </Link>
  );
}

function GalleryCard({ event: e, locale }: { event: EventSummary; locale: string }) {
  const t = useTranslations("admin_events");
  return (
    <Link href={`/${locale}/admin/events/${e.id}`} className={`block h-full rounded-admin-card border border-admin-line bg-white shadow-admin-card p-3 ${LINK}`}>
      <Cover token={e.coverToken} className="aspect-[4/5] w-full rounded-b-2xl rounded-t-[10rem]" />
      <span className="mt-3 block px-1 pb-1">
        <span className="block text-base font-medium leading-snug">{e.name}</span>
        <span className="block text-sm text-mute-500">{e.eventDate && formatDay(e.eventDate, locale, false)}</span>
        <span className="block text-sm text-mute-500">{[e.venue, t("items", { count: e.itemCount })].filter(Boolean).join(", ")}</span>
        {e.pendingBases > 0 && <span className="mt-2 inline-block"><PendingBases count={e.pendingBases} /></span>}
      </span>
    </Link>
  );
}
