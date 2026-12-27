import { cn } from "@/lib/cn";

type Props = {
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  /** `visible` lets a list of suggestions hang out of the card. */
  overflow?: "hidden" | "visible";
};

export default function Card({ children, footer, className, overflow = "hidden" }: Props) {
  return (
    <div className={cn("rounded-admin-card border border-admin-line bg-white shadow-admin-card", overflow === "hidden" && "overflow-hidden")}>
      <div className={cn("p-4 sm:px-5", className)}>{children}</div>
      {footer && <div className="border-t border-admin-line bg-admin-soft px-4 py-3 sm:px-5">{footer}</div>}
    </div>
  );
}
