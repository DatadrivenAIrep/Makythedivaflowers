import { useTranslations } from "next-intl";
import type { OrderField as Name, OrderProblem } from "@/lib/partner-order-draft";
import { SITE } from "@/data/site";

export const fieldId = (name: string) => `order-${name}`;

type Attributes = { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };
type Props = {
  name: Name | "placeName" | "street2" | "cardMessage";
  label: string;
  optional?: boolean;
  help?: string;
  problem?: OrderProblem;
  className?: string;
  children: (attributes: Attributes) => React.ReactNode;
};

/** A label, its field, and what is wrong with it, read together by a screen reader. */
export function OrderField({ name, label, optional, help, problem, className, children }: Props) {
  const t = useTranslations("partner_portal.order");
  const id = fieldId(name);
  const about = [help && `${id}-help`, problem && `${id}-problem`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-base font-medium">
        {label}
        {optional && <span className="font-normal text-ink/75"> ({t("optional")})</span>}
      </label>
      {children({ id, "aria-invalid": problem !== undefined, "aria-describedby": about })}
      {help && <p id={`${id}-help`} className="mt-1.5 text-base leading-snug text-ink/75">{help}</p>}
      <Problem name={name} problem={problem} />
    </div>
  );
}

export function Problem({ name, problem }: { name: string; problem?: OrderProblem }) {
  const t = useTranslations("partner_portal.order");
  if (!problem) return null;
  return (
    <p id={`${fieldId(name)}-problem`} className="mt-1.5 text-base font-medium leading-snug text-error">
      {t(problem, { phone: SITE.phoneDisplay })}
    </p>
  );
}
