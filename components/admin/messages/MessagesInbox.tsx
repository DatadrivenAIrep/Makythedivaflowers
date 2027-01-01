"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Avatar from "@/components/admin/ui/Avatar";
import PageHeading from "@/components/admin/ui/PageHeading";
import { formatPhoneUS, whatsappHref } from "@/lib/format";
import { parseThreadKey } from "@/lib/partner-thread";
import { unlockChime } from "@/components/admin/dashboard/chime";
import { SMS_READ_EVENT } from "@/components/admin/dashboard/useUnreadSmsCount";
import ConversationContext from "./ConversationContext";
import ConversationList from "./ConversationList";
import ConversationThread from "./ConversationThread";
import PartnerChat, { type Stale } from "./PartnerChat";
import type { Conversation, ThreadMessage } from "@/lib/conversation-storage";

const REFRESH_MS = 15_000;
/** Below the time between refreshes: a line that never answers must end up saying so. */
const GIVE_UP_MS = 12_000;

export default function MessagesInbox({ locale }: { locale: string }) {
  const t = useTranslations("admin_messages");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [listFailed, setListFailed] = useState(false);
  const [search, setSearch] = useState("");

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [thread, setThread] = useState<ThreadMessage[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadFailed, setThreadFailed] = useState(false);
  const [smsOff, setSmsOff] = useState(false);
  const [stale, setStale] = useState<Stale | null>(null);

  // Only the newest list request may write state: a slow first load must not
  // land after a mark-read and bring the unread dot back.
  const loadSeqRef = useRef(0);
  const loadList = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    try {
      const res = await fetch("/api/admin/messages", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (seq !== loadSeqRef.current) return;
      setConversations(data.conversations ?? []);
      setLoaded(true);
      setListFailed(false);
    } catch {
      // Once there is a list it stays on screen; only having none to show is worth a notice.
      if (seq === loadSeqRef.current) setListFailed(true);
    }
  }, []);

  // Load the list, then keep it fresh so a new reply shows up while the tab is open.
  useEffect(() => {
    void loadList();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void loadList();
    }, 30_000);
    return () => {
      loadSeqRef.current++; // drop any in-flight response after unmount
      clearInterval(timer);
    };
  }, [loadList]);

  const markRead = useCallback((key: string) => {
    loadSeqRef.current++; // whatever list load is in flight predates this read
    setConversations((list) => list.map((c) => (c.key === key ? { ...c, unread: 0 } : c)));
    fetch(`/api/admin/messages/${encodeURIComponent(key)}/read`, { method: "POST" })
      .then(() => window.dispatchEvent(new Event(SMS_READ_EVENT)), () => {})
      // Either way: the load dropped above may have been the first one.
      .then(loadList);
  }, [loadList]);

  // Read through a ref so selecting doesn't re-create the callback (and re-run the deep link) on every list poll.
  const conversationsRef = useRef<Conversation[]>([]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // Same for the open conversation: a slow answer must not land on the one opened after it.
  const threadSeqRef = useRef(0);
  const selectedRef = useRef<string | null>(null);
  const threadRef = useRef<ThreadMessage[]>([]);
  useEffect(() => {
    threadRef.current = thread;
  }, [thread]);
  const selectConversation = useCallback((key: string, unread = 0) => {
    const seq = ++threadSeqRef.current;
    selectedRef.current = key;
    setSelectedKey(key);
    // Show the list's copy right away so the header and context never belong to the previous conversation.
    setSelectedConv(conversationsRef.current.find((c) => c.key === key) ?? null);
    setThreadLoading(true);
    setThreadFailed(false);
    setThread([]);
    setStale(null);
    // A funeral home's thread is marked by what is seen of it, once it is on the screen.
    if (unread > 0 && !parseThreadKey(key)) markRead(key);
    (async () => {
      try {
        const res = await fetch(`/api/admin/messages/${encodeURIComponent(key)}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (seq !== threadSeqRef.current) return;
        if (data.conversation) setSelectedConv(data.conversation);
        setThread(data.thread ?? []);
        setSmsOff(data.smsOff === true);
      } catch {
        if (seq === threadSeqRef.current) setThreadFailed(true);
      } finally {
        if (seq === threadSeqRef.current) setThreadLoading(false);
      }
    })();
  }, [markRead]);

  // Only a funeral home's thread is answered from here, so only it is kept up to date while open.
  const openThread = selectedKey && parseThreadKey(selectedKey) ? selectedKey : null;
  const refreshThread = useCallback(async () => {
    if (!openThread || openThread !== selectedRef.current) return;
    const seq = ++threadSeqRef.current;
    const mine = new AbortController();
    const giveUp = setTimeout(() => mine.abort(), GIVE_UP_MS);
    let why: Stale = "offline";
    try {
      const res = await fetch(`/api/admin/messages/${encodeURIComponent(openThread)}`, { signal: mine.signal, cache: "no-store" });
      if (res.status === 401) why = "session";
      // Removed before anybody wrote: nothing is left of them. With messages, it is the chat that cannot be read.
      if (res.status === 404 && threadRef.current.length === 0 && seq === threadSeqRef.current) {
        setSelectedConv((c) => c?.partner ? { ...c, partner: { ...c.partner, canReply: false } } : c);
        setStale(null);
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (seq !== threadSeqRef.current) return;
      if (data.conversation) setSelectedConv(data.conversation);
      setThread(data.thread ?? []);
      setSmsOff(data.smsOff === true);
      setThreadFailed(false);
      setStale(null);
    } catch {
      if (seq === threadSeqRef.current) setStale(why);
    } finally {
      clearTimeout(giveUp);
    }
  }, [openThread]);

  useEffect(() => {
    // While it loads, that answer is the one to wait for.
    if (!openThread || threadLoading) return;
    const update = () => {
      if (document.visibilityState === "visible") void refreshThread();
    };
    const timer = setInterval(update, REFRESH_MS);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
    };
  }, [openThread, threadLoading, refreshThread]);

  const onChatChanged = useCallback((what: "read" | "sent") => {
    loadSeqRef.current++; // whatever list load is in flight predates this
    if (what === "read") window.dispatchEvent(new Event(SMS_READ_EVENT));
    void loadList();
  }, [loadList]);

  // Deep link from the dashboard widget: /admin/messages?c=<key>. Opening it
  // marks it read even before the list has loaded.
  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("c");
    if (key) selectConversation(key, 1);
  }, [selectConversation]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q),
    );
  }, [conversations, search]);

  // A linked conversation can fail to load while the list still knows who it is.
  const open = selectedConv ?? conversations.find((c) => c.key === selectedKey) ?? null;
  const title = open?.name ?? t("conversation");

  return (
    // Not on the way down: for a finger, Safari only takes its lifting as permission for sound.
    <div onPointerUp={unlockChime} className="mx-auto max-w-[1152px] pt-2 sm:pt-4">
      <PageHeading title={t("title")} description={t("intro")} />

      <div className="mt-5 flex h-[calc(100dvh-16.5rem)] min-h-[420px] overflow-hidden rounded-admin-card border border-admin-line bg-white shadow-admin-card [[data-keyboard]_&]:fixed [[data-keyboard]_&]:inset-x-0 [[data-keyboard]_&]:bottom-(--keyboard) [[data-keyboard]_&]:top-(--view-top) [[data-keyboard]_&]:z-40 [[data-keyboard]_&]:mt-0 [[data-keyboard]_&]:h-auto [[data-keyboard]_&]:min-h-0 [[data-keyboard]_&]:rounded-none">
        {/* With the keyboard of a phone or a tablet open (see useKeyboard), all of it fits in what is left. */}
        {/* On phones it's one or the other: the list, or the open conversation. */}
        <div className={`w-full flex-col border-admin-line md:flex md:w-[300px] md:shrink-0 md:border-r ${selectedKey ? "hidden" : "flex"}`}>
          <ConversationList conversations={filtered} selectedKey={selectedKey} loaded={loaded} failed={listFailed && !loaded}
            search={search} onSearch={setSearch} onSelect={(c) => selectConversation(c.key, c.unread)} onRetry={() => void loadList()} locale={locale} />
        </div>

        <div className={`min-w-0 flex-1 flex-col ${selectedKey ? "flex" : "hidden md:flex"}`}>
          {!selectedKey ? (
            <div className="flex flex-1 items-center justify-center bg-admin-soft px-6 text-center text-[15px] text-mute-600">{t("no_selection")}</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-admin-line px-3 py-2.5 sm:px-5">
                <button type="button" onClick={() => { selectedRef.current = null; setSelectedKey(null); }} aria-label={t("back")}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-ink hover:bg-admin-neutral focus-visible:outline-2 focus-visible:outline-rouge md:hidden">
                  <ArrowLeft size={20} weight="bold" />
                </button>
                <span className="hidden sm:block">{/* Of the person, without the funeral home. */}<Avatar name={openThread ? title.split(" · ")[0] : title} /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[15px] font-bold text-ink">{title}</h2>
                  {open?.phone && <div className="truncate text-[13px] text-mute-600">{openThread ? formatPhoneUS(open.phone) : open.phone}</div>}
                </div>
                {open?.phone && (
                  <AdminButton icon={WhatsappLogo} href={whatsappHref(open.phone)} target="_blank" rel="noreferrer">
                    {/* On phones the room goes to the name. */}
                    <span className="sr-only sm:not-sr-only">{t("reply_whatsapp")}</span>
                  </AdminButton>
                )}
              </div>
              {/* Context sits above the thread on narrow screens and to its right on wide ones. */}
              <div className="flex min-h-0 flex-1 flex-col xl:flex-row-reverse">
                {open?.phone && (
                  <ConversationContext key={open.phone} locale={locale} phone={open.phone} partner={open.partner} homes={open.homes} onOpen={selectConversation} />
                )}
                {openThread ? (
                  <PartnerChat key={openThread} conversationKey={openThread} canReply={open?.partner?.canReply ?? false} smsOff={smsOff}
                    thread={thread} loading={threadLoading} failed={threadFailed} stale={stale} label={title} locale={locale}
                    onRetry={() => selectConversation(openThread)} onRefresh={() => void refreshThread()} onChanged={onChatChanged} />
                ) : (
                  <ConversationThread key={selectedKey} thread={thread} loading={threadLoading} failed={threadFailed}
                    onRetry={() => selectConversation(selectedKey, open?.unread ?? 0)} label={title} locale={locale} />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
