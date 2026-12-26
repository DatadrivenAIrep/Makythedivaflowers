import { NextResponse } from "next/server";
import type { UploadError } from "@/lib/event-files";

const STATUS: Partial<Record<UploadError, number>> = {
  too_large: 413,
  event_full: 413,
  storage_full: 413,
  out_of_order: 409,
  not_found: 404,
};

export function uploadError(error: UploadError): Response {
  return NextResponse.json({ error }, { status: STATUS[error] ?? 400 });
}
