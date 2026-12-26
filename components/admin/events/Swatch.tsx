import { materialSwatch } from "@/lib/material-swatch";
import type { Material } from "@/lib/events";

/** The material's colour; round for a flower, vase-shaped for a base, hollow when unknown. */
export default function Swatch({ material }: { material: Material }) {
  const color = materialSwatch(material);
  return (
    <span aria-hidden style={{ backgroundColor: color ?? undefined }}
      className={`inline-block size-3.5 shrink-0 ${material.kind === "base" ? "rounded-b-md rounded-t-[3px]" : "rounded-full"} ${
        color ? "shadow-[inset_0_0_0_1px_rgb(14_13_12/0.18)]" : "border-[1.5px] border-dashed border-current opacity-40"}`} />
  );
}
