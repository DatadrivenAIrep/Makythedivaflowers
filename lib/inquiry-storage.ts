// lib/inquiry-storage.ts
import path from "node:path";
import { updateJsonList } from "@/lib/json-file";

const FILE = path.join(process.cwd(), "pending-inquiries.json");

export type InquiryRecord = {
  id: string;
  type: "wedding" | "event" | "subscription" | "contact" | "newsletter";
  payload: unknown;
  createdAt: string;
  ip: string;
  locale: "en" | "es";
};

// Newsletter sign-ups and subscription requests are stored ONLY here, so a
// failed write must reach the caller.
export async function saveInquiry(record: InquiryRecord): Promise<void> {
  await updateJsonList<InquiryRecord>(FILE, (all) => { all.push(record); });
}
