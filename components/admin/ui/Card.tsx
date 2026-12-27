import { cn } from "@/lib/cn";

export default function Card({ children, footer, className }: { children: React.ReactNode; footer?: React.ReactNode; className?: string }) {
  return (
    <div className="overflow-hidden rounded-admin-card border border-admin-line bg-white shadow-admin-card">
      <div className={cn("p-4 sm:px-5", className)}>{children}</div>
      {footer && <div className="border-t border-admin-line bg-admin-soft px-4 py-3 sm:px-5">{footer}</div>}
    </div>
  );
}
