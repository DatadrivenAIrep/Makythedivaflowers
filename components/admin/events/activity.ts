"use client";
import { createContext, useContext } from "react";

/** "failed": it did not get saved. "stale": the sheet had changed elsewhere and was loaded again. */
export type SaveResult = "saved" | "failed" | "stale";

/** What would be lost by leaving or printing now. Plain sets: handlers read them, nothing renders them. */
export type SheetActivity = {
  /** Fields holding text the server does not have. */
  drafts: Set<string>;
  uploads: Set<AbortController>;
  /** A field that had failed to save got through. */
  recovered: () => void;
};

export const ActivityContext = createContext<SheetActivity | null>(null);

/** Null outside an event's sheet, as in the list of materials. */
export const useActivity = () => useContext(ActivityContext);
