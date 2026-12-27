import type { Icon } from "@phosphor-icons/react";

/** `primary` completes the card or form it sits in: one per block. `outline` is a screen's own action. */
type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "dangerSolid";

const VARIANT: Record<Variant, string> = {
  primary: "bg-rouge font-bold text-white hover:bg-admin-rouge-hover",
  secondary: "border border-ink/15 bg-white font-medium text-ink hover:bg-mute-100/60",
  outline: "border border-rouge/40 bg-white font-medium text-rouge hover:bg-rouge/5",
  ghost: "font-medium text-rouge hover:bg-ink/5",
  danger: "border border-error/40 bg-white font-medium text-error hover:bg-error/10",
  dangerSolid: "bg-error font-bold text-white hover:bg-error/90",
};

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-[15px] leading-tight transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rouge";

/** The button's look for a next/link, which moves around the panel without reloading it. */
export const buttonClass = (variant: Variant, className = "") => `${BASE} ${VARIANT[variant]} ${className}`;

type CommonProps = {
  variant?: Variant;
  icon?: Icon;
  children?: React.ReactNode;
  className?: string;
};

type ButtonProps = CommonProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className"> & { href?: undefined; ref?: React.Ref<HTMLButtonElement> };

type AnchorProps = CommonProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "className"> & { href: string };

export default function AdminButton(props: ButtonProps | AnchorProps) {
  const { variant = "secondary", icon: IconCmp, children, className = "", ...rest } = props;
  const cls = buttonClass(variant, className);
  const inner = (
    <>
      {IconCmp && <IconCmp size={18} weight="bold" />}
      {children}
    </>
  );
  if ("href" in props && props.href !== undefined) {
    return (
      <a className={cls} data-variant={variant} {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {inner}
      </a>
    );
  }
  return (
    <button className={cls} data-variant={variant} {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}>
      {inner}
    </button>
  );
}
