"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { classifyEvent } from "@/lib/events";
import type { EventSummary } from "@/lib/event-storage";
import NewEventForm from "./NewEventForm";

type Payload = { events: EventSummary[]; usage: { bytes: number; maxBytes: number } };
type Props = { locale: string; initial: Payload & { today: string } };

const SEARCH_DEBOUNCE_MS = 250;

/** "YYYY-MM-DD" read as a local calendar day, so it never shifts with the time zone. */
function formatDay(ymd: string, locale: string, upcoming: boolean): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const options: Intl.DateTimeFormatOptions = upcoming
    ? { weekday: "short", day: "2-digit", month: "short" }
    : { day: "numeric", month: "short", year: "numeric" };
  const text = new Date(y, m - 1, d).toLocaleDateString(locale === "es" ? "es-ES" : "en-US", options);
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
  }, [query]);

  const upcoming = data.events.filter((e) => classifyEvent(e.eventDate, initial.today) === "upcoming").sort(byDate);
  const archive = data.events.filter((e) => classifyEvent(e.eventDate, initial.today) === "archive").sort((a, b) => byDate(b, a));
  const basesOut = archive.filter((e) => e.pendingBases > 0);
  const nothingYet = data.events.length === 0 && data.q === "";

  const newButton = (
    <button type="button" onClick={() => setAdding(true)}
      className="flex min-h-11 items-center gap-1 rounded-lg bg-rouge px-3 text-sm text-bone">
      <Plus size={16} weight="bold" /> {t("new_event")}
    </button>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold">{t("title")}</h1>
        <div className="ml-auto flex items-center gap-2">
          <Link href={`/${locale}/admin/events/materials`}
            className="flex min-h-11 items-center rounded-lg border border-ink/20 px-3 text-sm hover:bg-ink/5">
            {t("materials")}
          </Link>
          {newButton}
        </div>
        <input type="search" value={query} aria-label={t("search")} placeholder={t("search")}
          onChange={(e) => { searched.current = true; setQuery(e.target.value); }}
          className="min-h-11 w-full rounded border border-ink/20 bg-bone px-2 text-sm" />
      </div>

      {error && <div role="alert" className="mb-3 rounded bg-rose-50 p-3 text-sm text-rose-800">{t("error_load")}</div>}

      {nothingYet ? (
        <div className="flex flex-col items-center gap-3 rounded border border-dashed border-ink/15 p-8 text-sm text-ink/60">
          <p>{t("empty")}</p>
          {newButton}
        </div>
      ) : data.events.length === 0 ? (
        <p className="rounded border border-dashed border-ink/15 p-3 text-center text-sm text-ink/60">{t("no_results")}</p>
      ) : (
        <>
          <Section title={t("upcoming")} events={upcoming} locale={locale} upcoming />
          {basesOut.length > 0 && <Section title={t("bases_out")} events={basesOut} locale={locale} />}
          <Section title={t("archive")} events={archive} locale={locale} />
        </>
      )}

      <p className="mt-6 text-center text-xs text-ink/60">
        {t("usage", {
          used: gigabytes(data.usage.bytes).toFixed(1),
          max: String(Number(gigabytes(data.usage.maxBytes).toFixed(1))),
        })}
      </p>

      {adding && <NewEventForm locale={locale} onClose={() => setAdding(false)} />}
    </div>
  );
}

function Section({ title, events, locale, upcoming = false }: {
  title: string; events: EventSummary[]; locale: string; upcoming?: boolean;
}) {
  const t = useTranslations("admin_events");
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mb-5">
      <h2 id={headingId} className="mb-2 text-sm font-semibold">{title}</h2>
      {events.length === 0 ? (
        <p className="rounded border border-dashed border-ink/15 p-3 text-center text-xs text-ink/60">{t("empty_section")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {events.map((e) => (
            <li key={e.id}>
              <Link href={`/${locale}/admin/events/${e.id}`}
                className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-ink/10 bg-bone p-3 text-sm hover:border-ink/30">
                <span className="text-ink/60">{e.eventDate ? formatDay(e.eventDate, locale, upcoming) : t("no_date")}</span>
                <span className="font-semibold">{e.name}</span>
                {e.venue && <span className="text-ink/60">{e.venue}</span>}
                <span className="ml-auto text-xs text-ink/60">{t("items", { count: e.itemCount })}</span>
                {e.pendingBases > 0 && (
                  <span className="rounded-full bg-rouge/10 px-2 text-xs font-medium text-rouge">
                    {t("pending_bases", { count: e.pendingBases })}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
