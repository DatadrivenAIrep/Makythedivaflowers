"use client";
import { useEffect, useRef, useState } from "react";
import type { EventFile } from "@/lib/event-files";
import type { EventHeaderPatch, EventOp } from "@/lib/event-storage";
import type { EventSheet } from "@/lib/events";
import type { SaveResult, SheetActivity } from "./activity";

const RETRY_WAITS_MS = [700, 2000];
/** How long leaving the sheet waits for a slow save before asking. */
const LEAVE_WAIT_MS = 4000;

/** An op, or how to build it from the newest sheet; null when what it edits is no longer there. */
export type OpInput = EventOp | ((sheet: EventSheet) => EventOp | null);
export type SheetNotice = "save" | "load" | "stale" | "session";

/** Adding or moving twice is not the same as once. */
const isRepeatable = (op: EventOp) => !/\.(add|move)$/.test(op.op);

/** Status 0: no usable answer. Only a repeatable request is tried again. */
async function send(path: string, method: string, body: unknown, repeatable: boolean): Promise<{ status: number; event?: EventSheet }> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) return { status: res.status, event: ((await res.json()) as { event: EventSheet }).event };
      if (res.status < 500) return { status: res.status };
    } catch {
      // Cut off on the way there or back.
    }
    if (!repeatable || attempt === RETRY_WAITS_MS.length) return { status: 0 };
    await new Promise((resolve) => setTimeout(resolve, RETRY_WAITS_MS[attempt]));
  }
}

/** The event sheet as the server last gave it, and every way of changing or reloading it. */
export function useSheet(initial: { sheet: EventSheet; files: EventFile[]; today: string }) {
  const [sheet, setSheet] = useState(initial.sheet);
  const [files, setFiles] = useState(initial.files);
  const [today, setToday] = useState(initial.today);
  const [notice, setNotice] = useState<SheetNotice | null>(null);
  const [printBlocked, setPrintBlocked] = useState(false);
  const latest = useRef(initial.sheet);
  /** One request at a time, so an older answer can never overwrite a newer one. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const saving = useRef(0);
  const lastFailed = useRef(false);
  const background = useRef<AbortController | null>(null);
  const reads = useRef({ asked: 0, shown: 0 });
  const [activity] = useState<SheetActivity>(() => ({
    drafts: new Set(),
    uploads: new Set(),
    recovered: () => {
      if (activity.drafts.size > 0) return;
      setPrintBlocked(false);
      setNotice((n) => (n === "save" || n === "session" ? null : n));
    },
  }));
  const url = `/api/admin/events/${initial.sheet.id}`;

  function show(next: EventSheet) {
    latest.current = next;
    setSheet(next);
  }

  /** Shows the files, unless a read asked for later already did, and returns the sheet. */
  async function read(signal?: AbortSignal): Promise<EventSheet> {
    const turn = ++reads.current.asked;
    const res = await fetch(url, { cache: "no-store", signal });
    if (!res.ok) throw new Error(String(res.status));
    const next = (await res.json()) as { event: EventSheet; files: EventFile[]; today: string };
    if (turn > reads.current.shown) {
      reads.current.shown = turn;
      setFiles(next.files);
      // A sheet left open overnight still counts the days right.
      setToday(next.today);
    }
    return next.event;
  }

  /** Only from inside the queue. */
  async function reload(signal?: AbortSignal): Promise<boolean> {
    try {
      show(await read(signal));
      return true;
    } catch {
      return false;
    }
  }

  async function refreshFiles() {
    try {
      await read();
    } catch {
      setNotice("load");
    }
  }

  function fail(why: SheetNotice): SaveResult {
    lastFailed.current = true;
    setNotice(why);
    return "failed";
  }

  /** The sheet is not what the edit was made on: load it and ask for the change again. */
  async function conflict(why: SheetNotice): Promise<SaveResult> {
    if (!(await reload())) return fail("save");
    fail(why);
    return "stale";
  }

  function enqueue(task: () => Promise<SaveResult>): Promise<SaveResult> {
    // The answer to a save brings the whole sheet: a reload in progress must not hold it up.
    background.current?.abort();
    saving.current++;
    const run = queue.current.then(task).finally(() => { saving.current--; });
    queue.current = run.catch(() => {});
    return run;
  }

  async function settle(answer: { status: number; event?: EventSheet }, removes = false): Promise<SaveResult> {
    const { status, event } = answer;
    if (event) {
      lastFailed.current = false;
      show(event);
      // Removing a piece or a block deletes its files on the server too.
      const items = new Set(event.sections.flatMap((s) => s.items.map((i) => i.id)));
      setFiles((list) => list.filter((f) => f.itemId === null || items.has(f.itemId)));
      setNotice((n) => (n === "session" ? null : n));
      return "saved";
    }
    if (status === 401) return fail("session");
    // Already gone, maybe by an earlier try whose answer got lost.
    if (status === 404 && removes && (await reload())) return "saved";
    if (status === 404 || status === 409) return conflict("stale");
    return fail("save");
  }

  const runOp = (input: OpInput) =>
    enqueue(async () => {
      const op = typeof input === "function" ? input(latest.current) : input;
      // After a failed save, the missing line is the one that save should have left.
      if (!op) return conflict(lastFailed.current ? "save" : "stale");
      const answer = await send(`${url}/ops`, "POST", op, isRepeatable(op));
      const result = await settle(answer, op.op.endsWith(".remove"));
      // An addition whose answer got lost may be saved: show it, so nobody adds it again.
      if (answer.status === 0 && !isRepeatable(op)) await reload();
      return result;
    });

  const patchHeader = (patch: EventHeaderPatch) =>
    enqueue(async () => settle(await send(url, "PATCH", patch, true)));

  /** Waits for every save, including those asked for meanwhile. */
  async function idle() {
    background.current?.abort();
    let last: Promise<unknown>;
    do {
      last = queue.current;
      await last;
    } while (last !== queue.current);
  }

  /** For leaving: false when one of the saves it waited for failed or takes too long. */
  async function finishSaving(): Promise<boolean> {
    const failedBefore = lastFailed.current;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const slow = new Promise<false>((resolve) => { timer = setTimeout(() => resolve(false), LEAVE_WAIT_MS); });
    const done = await Promise.race([idle().then(() => true), slow]);
    clearTimeout(timer);
    return done && (failedBefore || !lastFailed.current);
  }

  /** False, with a notice, when paper would not match what was typed. */
  async function readyToPrint(): Promise<boolean> {
    await idle();
    const ready = !lastFailed.current && activity.drafts.size === 0;
    setPrintBlocked(!ready);
    return ready;
  }

  const wouldLoseWork = () => saving.current > 0 || activity.drafts.size > 0 || activity.uploads.size > 0;

  function dismiss() {
    lastFailed.current = false;
    setPrintBlocked(false);
    setNotice(null);
  }

  // The page can come back with an old copy (browser Back) or after another device's changes.
  useEffect(() => {
    function refresh() {
      background.current?.abort();
      const { signal } = (background.current = new AbortController());
      queue.current = queue.current.then(() => (signal.aborted ? undefined : reload(signal)));
    }
    const onVisibility = () => { if (document.visibilityState === "visible") refresh(); };
    const onLeave = (e: BeforeUnloadEvent) => { if (wouldLoseWork()) e.preventDefault(); };
    refresh();
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      background.current?.abort();
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onLeave);
    };
    // Everything used is a ref, a state setter or fixed for the life of the sheet.
  }, []);

  return {
    sheet, files, today, notice, printBlocked, activity, runOp, patchHeader, refreshFiles, readyToPrint, wouldLoseWork, finishSaving, dismiss,
    latestSheet: () => latest.current,
  };
}
