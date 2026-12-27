import { cn } from "@/lib/cn";

/** 16 px on phones: below that, iOS zooms the page in when the field is touched. */
export const FIELD =
  "min-h-11 w-full min-w-0 rounded-xl border border-ink/15 bg-admin-soft px-3 text-base text-ink placeholder:text-mute-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-rouge sm:text-[15px]";

export default function Field({ label, className, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1 block text-[13px] font-medium text-mute-600">{label}</span>
      <input {...input} className={FIELD} />
    </label>
  );
}
