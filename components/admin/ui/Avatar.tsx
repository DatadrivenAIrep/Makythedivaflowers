import { User } from "@phosphor-icons/react/dist/ssr";

/** First letters of the first and last word; a figure when all we have is a phone. */
export default function Avatar({ name }: { name: string }) {
  const words = name.trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return (
    <span aria-hidden className="grid size-[38px] shrink-0 place-items-center rounded-full bg-admin-brand text-sm font-bold uppercase text-admin-brand-ink">
      {ends.length > 0 ? ends.map((w) => [...w][0]).join("") : <User size={18} weight="bold" />}
    </span>
  );
}
