import "server-only";
import { getPendingQueue } from "@/lib/order-queue";
import { listUnacknowledged, type Inquiry } from "@/lib/inquiry-storage-db";
import { listUnreadConversations } from "@/lib/conversation-storage";
import { formatClock } from "@/lib/format";
import { dueSoon, waitingRequests } from "@/lib/partner-requests";
import { errorCode } from "@/lib/partner-sms";
import { addDaysStr, shopDateStr } from "@/lib/tv-slots";
import type { Order } from "@/types/order";

export type AttentionKind = "order" | "inquiry" | "contact" | "sms" | "partner_request";

export type AttentionItem = {
  kind: AttentionKind;
  id: string;
  createdAt: string;
  label: string;
  reason?: string; // order PendingReason, when kind === "order"
  // kind === "sms" only:
  preview?: string; // newest unread reply
  count?: number; // unread replies in the conversation
  conversationKey?: string; // opens /admin/messages?c=<key>
  href?: string; // kind === "partner_request" only: the home's page, without the language
};

export type AttentionSnapshot = {
  items: AttentionItem[]; // unpaid requests by due time, then newest first
  counts: { orders: number; inquiries: number; contacts: number; sms: number; partnerRequests: number; total: number };
  generatedAt: string;
};

const SOURCE_LABEL_ES: Record<string, string> = {
  web: "Orden web",
  phone: "Orden teléfono",
  whatsapp: "Orden WhatsApp",
  "walk-in": "Orden en tienda",
  event: "Orden evento",
  "funeral-home": "Orden funeraria",
};

function orderLabel(o: Order): string {
  const src = SOURCE_LABEL_ES[o.source] ?? "Orden";
  return `${src} · ${o.fulfillment.recipient.name}`;
}

function inquiryLabel(i: Inquiry): string {
  const prefix = i.type === "wedding" ? "Boda" : i.type === "event" ? "Evento" : "Contacto";
  return `${prefix} · ${i.contactName}`;
}

const SOON_ES = { today: "hoy", tomorrow: "mañana" } as const;

/** What a family has not paid and is due today or tomorrow. */
function unpaidRequestItems(): AttentionItem[] {
  const now = new Date();
  return waitingRequests(now, addDaysStr(shopDateStr(now), 1)).flatMap((r): AttentionItem[] => {
    const soon = dueSoon(r, now);
    return soon ? [{
      kind: "partner_request",
      id: `partner_request:${r.id}`,
      createdAt: r.createdAt,
      label: `Sin pagar · ${r.homeName} · ${SOON_ES[soon]} ${formatClock(r.fulfillment.window.time, "es")}`,
      href: `/admin/funeral-homes/${r.homeId}`,
    }] : [];
  });
}

/** One that cannot be read must not hide the shop's own orders and messages. */
function safeUnpaidRequestItems(): AttentionItem[] {
  try {
    return unpaidRequestItems();
  } catch (e) {
    console.error(JSON.stringify({ event: "attention_partner_requests_failed", error: errorCode(e) }));
    return [];
  }
}

/** The workshop's TV asks without `partnerRequests`: unpaid, they are not work yet. */
export async function getAttention({ partnerRequests = true } = {}): Promise<AttentionSnapshot> {
  const queue = await getPendingQueue();
  const inquiries = listUnacknowledged(["wedding", "event"]);
  const contacts = listUnacknowledged(["contact"]);

  const orderItems: AttentionItem[] = queue.map((q) => ({
    kind: "order",
    id: q.orderId,
    createdAt: q.order.createdAt,
    label: orderLabel(q.order),
    reason: q.reason,
  }));
  const inquiryItems: AttentionItem[] = inquiries.map((i) => ({
    kind: "inquiry",
    id: i.id,
    createdAt: i.createdAt,
    label: inquiryLabel(i),
  }));
  const contactItems: AttentionItem[] = contacts.map((c) => ({
    kind: "contact",
    id: c.id,
    createdAt: c.createdAt,
    label: inquiryLabel(c),
  }));

  // One item per conversation, a funeral home's chat included, id'd on its newest reply so each new text
  // looks "new" to the pollers and rings again.
  const smsItems: AttentionItem[] = listUnreadConversations().map((c) => ({
    kind: "sms",
    id: `sms:${c.lastId}`,
    createdAt: c.lastAt,
    label: `${c.partner ? "Funeraria" : "SMS"} · ${c.name}`,
    preview: c.lastPreview,
    count: c.unread,
    conversationKey: c.key,
  }));

  const requestItems = partnerRequests ? safeUnpaidRequestItems() : [];

  const items = [...orderItems, ...inquiryItems, ...contactItems, ...smsItems].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  // These run out: what is due first goes on top.
  items.unshift(...requestItems);

  return {
    items,
    counts: {
      orders: orderItems.length,
      inquiries: inquiryItems.length,
      contacts: contactItems.length,
      sms: smsItems.length,
      partnerRequests: requestItems.length,
      total: items.length,
    },
    generatedAt: new Date().toISOString(),
  };
}
