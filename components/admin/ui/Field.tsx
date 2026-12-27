"use client";
import { useId } from "react";
import { cn } from "@/lib/cn";

/** 16 px on phones: below that, iOS zooms the page in when the field is touched. */
export const FIELD =
  "min-h-11 w-full min-w-0 rounded-xl border border-ink/15 bg-admin-soft px-3 text-base text-ink placeholder:text-mute-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-rouge sm:text-[15px]";

export const LABEL = "mb-1 block text-[13px] font-medium text-mute-600";

export default function Field({ label, className, error, sign, ...input }: { label: string; error?: string; /** A mark inside the field, before what is typed: «$». */ sign?: string; ref?: React.Ref<HTMLInputElement> } & React.InputHTMLAttributes<HTMLInputElement>) {
  const ownId = useId();
  const id = input.id ?? ownId;
  const errorId = `${id}-error`;
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="relative">
        {sign && <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute-600">{sign}</span>}
        <input {...input} id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
          className={cn(FIELD, sign && "pl-7", error && "border-admin-urgent-ink")} />
      </div>
      {error && <p id={errorId} className="mt-1 text-[13px] text-admin-urgent-ink">{error}</p>}
    </div>
  );
}

/** A list to pick from, with its name above. */
export function Select({ label, className, children, ...select }: { label: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className={LABEL}>{label}</span>
      <select {...select} className={FIELD}>{children}</select>
    </label>
  );
}

export function TextArea({ label, ...textarea }: { label: string } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className">) {
  return (
    <label className="block min-w-0">
      <span className={LABEL}>{label}</span>
      <textarea {...textarea} className={cn(FIELD, "block py-2.5")} />
    </label>
  );
}
