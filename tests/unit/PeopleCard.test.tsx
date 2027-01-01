import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import PeopleCard from "@/components/admin/funeral-homes/PeopleCard";
import type { Partner, PartnerPerson } from "@/types/funeral-partner";

const URL_ = "https://x.test/en/partners";
const ana: PartnerPerson = { id: "p1", name: "Ana Director", phone: "5165550101", locale: "en", createdAt: "x" };
const bea: PartnerPerson = { ...ana, id: "p2", name: "Bea", phone: "5165550102", locale: "es" };
const partner = (over: Partial<Partner> = {}) => ({ id: "fh_1", name: "Roslyn", status: "active", endedOn: null, ...over }) as Partner;

type Over = Partial<React.ComponentProps<typeof PeopleCard>>;
function show(over: Over = {}, locale: "en" | "es" = "es") {
  const onAdd = vi.fn(async () => true), onRemove = vi.fn();
  render(
    <NextIntlClientProvider locale={locale} messages={{ en, es }[locale] as Record<string, unknown>}>
      <PeopleCard locale={locale} partner={partner()} people={[ana, bea]} portalUrl={URL_} portalOpen busy={false} outcome={null}
        optedOut={[]} smsOff={false} textsFrom="+15165550188"
        onAdd={onAdd} onRemove={onRemove} {...over} />
    </NextIntlClientProvider>,
  );
  return { onAdd, onRemove };
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => screen.getByRole("button", { name: "Agregar persona" });

describe("personas del portal", () => {
  it("cada una con su nombre, celular e idioma, y se puede quitar", () => {
    const { onRemove } = show();
    const [first, second] = screen.getAllByRole("listitem");
    expect(first).toHaveTextContent("Ana Director");
    expect(first).toHaveTextContent("(516) 555-0101");
    expect(first).toHaveTextContent("Inglés");
    expect(second).toHaveTextContent("Español");
    fireEvent.click(within(second).getByRole("button", { name: "Quitar Bea" }));
    expect(onRemove).toHaveBeenCalledWith(bea);
  });

  it("agrega con el idioma elegido, pide el consentimiento y se vacía solo si quedó", async () => {
    const { onAdd } = show({ people: [] });
    expect(screen.getByText("Nadie tiene acceso todavía.")).toBeInTheDocument();
    expect(screen.getByText("Agrega solo a quien haya aceptado recibir mensajes de Maky.")).toBeInTheDocument();
    expect(submit()).toBeDisabled();
    type("Nombre de la persona", " Luz ");
    type("Celular", "516 555 0103");
    fireEvent.click(screen.getByRole("radio", { name: "Español" }));
    onAdd.mockResolvedValueOnce(false);
    fireEvent.click(submit());
    expect(onAdd).toHaveBeenCalledWith({ name: "Luz", phone: "516 555 0103", locale: "es" });
    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText("Celular")).toHaveValue("516 555 0103");
    fireEvent.click(submit());
    await waitFor(() => expect(screen.getByLabelText("Celular")).toHaveValue(""));
    expect(screen.getByLabelText("Nombre de la persona")).toHaveValue("");
  });

  it("cada una lleva a su hilo de mensajes", () => {
    show();
    expect(screen.getByRole("link", { name: "Mensajes Ana Director" })).toHaveAttribute(
      "href", `/es/admin/messages?c=${encodeURIComponent("partner:fh_1:5165550101")}`,
    );
    expect(screen.getByRole("link", { name: "Mensajes Bea" })).toBeInTheDocument();
  });

  it("copia el link del portal, también sin personas", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    show({ people: [] });
    expect(screen.getByLabelText("Link del portal")).toHaveValue(URL_);
    fireEvent.click(screen.getByRole("button", { name: "Copiar link del portal" }));
    expect(await screen.findByText("Link del portal copiado.")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(URL_);
    writeText.mockRejectedValueOnce(new Error("no"));
    fireEvent.click(screen.getByRole("button", { name: "Copiar link del portal" }));
    expect(await screen.findByText(/Quedó seleccionado/)).toBeInTheDocument();
  });

  it.each([
    [{ status: "none" }, "Primero activa el convenio. Después podrás dar acceso al portal."],
    [{ status: "ended", endedOn: "2027-01-15" }, "El convenio terminó el 15 ene 2027 y el portal ya cerró para esta funeraria: nadie puede entrar."],
  ] as const)("con el portal cerrado explica por qué, no deja agregar y sí quitar (%o)", (over, why) => {
    show({ portalOpen: false, partner: partner(over) });
    expect(screen.getByText(why)).toBeInTheDocument();
    expect(screen.queryByLabelText("Celular")).toBeNull();
    expect(screen.getByRole("button", { name: "Quitar Ana Director" })).toBeEnabled();
  });

  it("ocupada, no deja escribir nada nuevo en el servidor", () => {
    show({ busy: true });
    type("Nombre de la persona", "Luz");
    type("Celular", "5165550103");
    expect(submit()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Quitar Bea" })).toBeDisabled();
  });

  it("quien pidió no recibir mensajes lo lleva en su fila, con cómo volver a recibir los códigos", () => {
    show({ optedOut: ["p2"] });
    const [first, second] = screen.getAllByRole("listitem");
    expect(first).not.toHaveTextContent("mensajes");
    expect(second).toHaveTextContent(
      "Pidió no recibir mensajes. Quien respondió STOP tampoco recibe los códigos para entrar hasta que envíe START al (516) 555-0188.",
    );
  });

  it("sin número propio configurado, dice que responda al último mensaje", () => {
    show({ optedOut: ["p1"], textsFrom: null }, "en");
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent(
      "Asked for no messages. Anyone who replied STOP does not get sign-in codes either until they reply START to our last text.",
    );
  });

  it("con los SMS apagados o en prueba avisa que nadie puede entrar", () => {
    const text = /Los mensajes de texto están apagados o en modo prueba en Ajustes/;
    show({ smsOff: true });
    expect(screen.getByText(text)).toHaveTextContent("no salen los códigos y nadie puede entrar con uno nuevo.");
  });

  it("con los SMS encendidos, o con el portal ya cerrado, no lo dice", () => {
    show();
    show({ smsOff: true, portalOpen: false, partner: partner({ status: "none" }) });
    expect(screen.queryByText(/modo prueba/)).toBeNull();
  });

  it("en inglés", () => {
    show({}, "en");
    expect(screen.getByText("Only add people who agreed to get texts from Maky.")).toBeInTheDocument();
  });
});
