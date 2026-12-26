import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import PrintOnMount from "@/components/admin/events/PrintOnMount";
import { formatAmount, formatBreakdown, formatDollars, formatExact, materialLabel } from "@/lib/event-format";
import { getEvent } from "@/lib/event-storage";
import { computeEventTotals, specialChargesTotalCents, type EventItem, type MaterialTotal } from "@/lib/events";

export const dynamic = "force-dynamic";

// The page replaces the panel's cream background so the paper stays white.
const CSS = `
@page { size: letter; margin: 0.5in; }
html, body, body div { background: #fff; }
.print-sheet { max-width: 7.5in; margin: 0 auto; padding: 16px; color: #000; font-size: 11pt; line-height: 1.35; }
.print-sheet h1 { font-size: 18pt; font-weight: 700; }
.print-sheet h2 { font-size: 13pt; font-weight: 700; margin: 16px 0 6px; border-bottom: 1px solid #000; }
.print-sheet h3 { font-size: 11pt; font-weight: 700; margin: 8px 0 4px; }
.print-sheet article { break-inside: avoid; margin-bottom: 12px; }
.print-sheet table { width: 100%; border-collapse: collapse; margin: 4px 0; }
.print-sheet th, .print-sheet td { border: 1px solid #000; padding: 2px 6px; text-align: left; vertical-align: top; }
.print-sheet tr { break-inside: avoid; }
.print-sheet dl { display: grid; grid-template-columns: max-content 1fr; column-gap: 12px; }
.print-sheet dt { font-weight: 700; }
.print-sheet p, .print-sheet dd { white-space: pre-wrap; }
.print-sheet .totals { break-before: page; }
@media print { .print-sheet { max-width: none; padding: 0; } }
`;

function formatDate(date: string, locale: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale === "es" ? "es-ES" : "en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}

export default async function AdminEventPrintPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const sheet = getEvent(id);
  if (!sheet) notFound();
  const t = await getTranslations({ locale, namespace: "admin_events" });
  const { flowers, bases } = computeEventTotals(sheet.sections, sheet.materials);
  const charges = specialChargesTotalCents(sheet.sections);

  const details = [
    [t("form_type"), t(sheet.type === "wedding" ? "type_wedding" : "type_event")],
    [t("form_date"), sheet.eventDate ? formatDate(sheet.eventDate, locale) : t("no_date")],
    [t("time"), sheet.eventTime],
    [t("form_venue"), sheet.venue],
    [t("venue_address"), sheet.venueAddress],
    [t("guests"), sheet.guests],
    [t("contact_name"), sheet.contactName],
    [t("contact_phone"), sheet.contactPhone],
    [t("contact_email"), sheet.contactEmail],
    [t("notes"), sheet.notes],
  ].filter(([, value]) => value !== null && value !== "");

  function piece(item: EventItem) {
    const title = `${item.quantity} × ${item.name}`;
    return (
      <article key={item.id} aria-label={title}>
        <h3>{title}</h3>
        {item.recipe.length > 0 && (
          <table>
            <thead>
              <tr><th>{t("recipe")}</th><th>{t("col_qty")}</th></tr>
            </thead>
            <tbody>
              {item.recipe.map((line) => {
                const material = sheet!.materials[line.materialId];
                return (
                  <tr key={line.id}>
                    <td>{materialLabel(material)}{material.kind === "base" && line.rented ? ` (${t("rented")})` : ""}</td>
                    <td>{formatAmount(t, material.unit, line.qtyPerItem)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {item.description && <p><strong>{t("description")}:</strong> {item.description}</p>}
        {item.instructions && <p><strong>{t("instructions")}:</strong> {item.instructions}</p>}
        {item.charges.map((c) => (
          <p key={c.id}>{`${c.label}: ${formatDollars(c.amountCents)} (${t(c.per === "item" ? "per_item" : "per_once")})`}</p>
        ))}
      </article>
    );
  }

  function totals(title: string, rows: MaterialTotal[]) {
    if (rows.length === 0) return null;
    return (
      <>
        <h3>{title}</h3>
        <table>
          <thead>
            <tr><th>{t("col_material")}</th><th>{t("col_total")}</th><th>{t("col_breakdown")}</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const material = sheet!.materials[row.materialId];
              const amount = formatAmount(t, material.unit, row.display);
              const exact = formatExact(row);
              return (
                <tr key={`${row.materialId}|${row.rented}`}>
                  <td>
                    {materialLabel(material)}
                    {row.rented && <div><strong>{t("rented_return")}</strong></div>}
                  </td>
                  <td>{amount}</td>
                  <td>
                    {formatBreakdown(row.breakdown)}
                    {exact !== null && <div>{`${exact} → ${amount}`}</div>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </>
    );
  }

  return (
    <main className="print-sheet">
      <style>{CSS}</style>
      <PrintOnMount />
      <h1>{sheet.name}</h1>
      <dl>
        {details.map(([label, value]) => (
          <div key={String(label)} style={{ display: "contents" }}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {sheet.people.length > 0 && (
        <>
          <h2>{t("people")}</h2>
          <table>
            <thead>
              <tr><th>{t("person_role")}</th><th>{t("person_name")}</th><th>{t("person_note")}</th></tr>
            </thead>
            <tbody>
              {sheet.people.map((p) => (
                <tr key={p.id}><td>{p.role}</td><td>{p.name}</td><td>{p.note}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {sheet.sections.map((section) => (
        <section key={section.id} aria-label={section.name}>
          <h2>{section.name}</h2>
          {section.items.map(piece)}
        </section>
      ))}
      <section aria-label={t("totals_title")} className="totals">
        <h2>{t("totals_title")}</h2>
        {flowers.length + bases.length === 0 && <p>{t("totals_empty")}</p>}
        {totals(t("totals_flowers"), flowers)}
        {totals(t("totals_bases"), bases)}
        {charges > 0 && <p><strong>{t("charges_total", { total: formatDollars(charges) })}</strong></p>}
      </section>
    </main>
  );
}
