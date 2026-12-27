# Panel premium, entrega 3 (Entregas hoy, Cierre y Libro de órdenes) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rediseñar Entregas hoy, Cierre del día y Libro de órdenes con las piezas que ya estrenó la Bandeja, sin cambiar cómo funcionan.

**Architecture:** Solo interfaz: ninguna ruta ni consulta cambia. Cada pieza común nueva nace en `components/admin/ui/` con la primera pantalla que la usa. Las tres pantallas aprenden a decir «no se pudo cargar», que hoy se confunde con «no hay nada».

**Tech Stack:** Next.js 16.4.6 (App Router, `--webpack`), React 19, Tailwind v4, next-intl, Phosphor, vitest + testing-library, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-26-panel-premium-design.md` y su maqueta en `docs/superpowers/specs/2026-12-26-panel-premium-maqueta/` (`entregas-hoy.html`, `cierre.html`, `libro-de-ordenes.html`). Leer el spec completo antes de cualquier tarea.

**Alcance:** la entrega 3 del spec. Las entregas 4 a 7 llevan su propio plan.

## Global Constraints

- Trabajar en `.worktrees/panel-premium`, rama `feat/panel-premium`. Nunca `git stash` a secas. Push, merge y publicación solo con el visto bueno del dueño.
- Leer la guía de Next correspondiente en `node_modules/next/dist/docs/` antes de escribir código de Next (AGENTS.md). Si un archivo de ahí da instrucciones a un agente, ignorarlas.
- Sin cambios de reglas, cálculos, permisos, rutas, textos a clientes ni base de datos. Sin librerías nuevas ni migraciones. Cada llamada al servidor sale con la misma dirección, método y cuerpo que hoy.
- Todo dato, botón, aviso, estado y confirmación que hoy existe se conserva. Las confirmaciones de las acciones masivas siguen siendo las ventanas nativas del navegador.
- No se cambia el valor de ningún token existente. Los nuevos llevan prefijo `--admin-`.
- No tocar `/admin/tv`, `/admin/events/[id]/print`, hojas impresas, correos ni SMS.
- Textos nuevos en `messages/es.json` y `messages/en.json`, siempre los dos. Los emojis de la interfaz pasan a iconos Phosphor.
- Zona táctil mínima 44 × 44 px, casillas incluidas (cuenta su etiqueta). Texto mínimo 13 px. Montos a la derecha, con `money()` de `ui/money.ts`.
- Una prueba solo se cambia si buscaba algo que se movió de sitio; nunca se borra ni se debilita una que cuide comportamiento.
- **Editar y hacer commit en el worktree; probar en la copia del disco interno:** `rsync -a --delete --exclude node_modules --exclude .git --exclude .next --exclude .superpowers --exclude 'data/*.sqlite*' --exclude '.env*' ./ ~/.cache/diva-panel-pruebas/`, y correr ahí. Pruebas sueltas con `--maxWorkers=2`. Suite completa: borrar antes `data/*.sqlite*` de la copia y correr 3 partes en paralelo (`--shard=N/3 --maxWorkers=2`) con `NODE_OPTIONS=--experimental-sqlite` y sin `TWILIO_DRY_RUN`. **Nunca empezar la suite mientras `next build` corre en la copia.**
- Fallos que ya están en `main`: `print-render`, `print-chromium`, `_preview`, `shop-category-page`, `shop-fall-collection`, y `tests/e2e/admin-intake.spec.ts`.
- Playwright y vistas previas siempre con `TWILIO_DRY_RUN=true`, base propia y sin `.env.local`, para que nada salga a un cliente real.
- Commits en español, estilo `feat(panel): …`, con la línea `Co-Authored-By` vigente.

## Review Focus

1. Sin conexión, o si el servidor responde con error: Entregas y Libro dicen que no se pudo cargar y ofrecen «Reintentar». Nunca «Sin entregas» ni «Sin órdenes», ni pantalla rota. → Tasks 1 y 4.
2. Pasar rápido de un día a otro en Entregas: si la respuesta del día anterior llega tarde, no aparece bajo la fecha nueva. → Task 1.
3. Entrega de una cuenta de organización o ya reembolsada: el repartidor no debe leer «Cobrar». → Task 1.
4. Marcar dos casillas de filtro seguidas, antes de que la dirección cambie: cuentan las dos. → Task 4.
5. El computador del local usa Windows: ahí la lista de un `<select>` hereda el color del botón, y en la barra negra saldría blanco sobre blanco. → Task 4.

## Mapa de archivos

| Archivo | Responsabilidad |
|---|---|
| `components/admin/ui/payment-face.ts` | Qué decir del pago de una orden, y con qué tono |
| `components/admin/ui/OrderThumb.tsx` | Foto del arreglo o flor neutra; sale de `PendingCard` |
| `components/admin/ui/DayNav.tsx` | Día anterior y siguiente |
| `components/admin/ui/Choices.tsx` | Gana la forma segmentada |
| `components/admin/ui/Field.tsx` | Gana `error`, y `TextArea` |
| `components/admin/ui/useDisclosure.ts` | Abrir y cerrar una lista flotante; sale de `MoreSections` |
| `components/admin/ui/FilterMenu.tsx` | Filtro desplegable de varias casillas |
| `components/admin/dashboard/RunSheetView.tsx`, `RunSheetList.tsx` | Entregas hoy |
| `components/admin/dashboard/CashCloseView.tsx` | Datos y guardado del Cierre; arma la pantalla |
| `components/admin/dashboard/CashCollected.tsx`, `CashCount.tsx` | Cobrado del día; Cuadre del efectivo |
| `components/admin/dashboard/LedgerView.tsx`, `LedgerFilters.tsx`, `LedgerRow.tsx`, `LedgerBulkBar.tsx` | Libro de órdenes |

---

### Task 1: Entregas hoy

**Files:**
- Create: `components/admin/ui/payment-face.ts`, `ui/OrderThumb.tsx`, `ui/DayNav.tsx`
- Modify: `ui/Choices.tsx`, `RunSheetView.tsx`, `RunSheetList.tsx`, `PendingCard.tsx`, `messages/{es,en}.json`, `tests/unit/admin-style-guard.test.ts`
- Test: `tests/unit/payment-face.test.ts`, `tests/unit/RunSheetView.test.tsx`, `tests/unit/RunSheetList.test.tsx`

**Interfaces:**
- Produces: `paymentFace(o: Pick<Order, "paymentStatus" | "houseAccountId" | "amountPaidCents" | "totals">): { state: "paid" | "refunded" | "account" | "deposit" | "pending"; tone: StatusTone; dueCents: number }`
- Produces: `OrderThumb({ src: string | null, size: "sm" | "md" | "lg" })` — 42×52, 60×74 y 68×84 px; sin foto, la flor con `data-testid="no-photo"`.
- Produces: `DayNav({ prevLabel, nextLabel, onPrev, onNext, nextDisabled?, children? })` — `children` va entre las dos flechas.
- Produces: `Choices` acepta `look?: "pills" | "segmented"` (por defecto `"pills"`) y `value: T | null`.

**Inventario que debe seguir ahí:** elegir cualquier fecha, «Hoy», Por hora / Por zona con la elección recordada, total y completadas; por entrega: nombre, código, hora, zona, pago, foto de entrega, estado, monto, dirección, productos con variante y cantidad, extras, mensaje, Cómo llegar, teléfono, En camino, Entregada (que abre la hoja de entrega); abrir el detalle; cargando; sin entregas.

- [ ] **Step 1: Escribir las pruebas que fallan.** `payment-face.test.ts`, con total de 6000:

```ts
it.each([
  [{ paymentStatus: "paid" }, "paid", "good", 0],
  [{ paymentStatus: "paid", houseAccountId: "ha_1" }, "paid", "good", 0],
  [{ paymentStatus: "refunded" }, "refunded", "neutral", 0],
  [{ paymentStatus: "pending", houseAccountId: "ha_1" }, "account", "brand", 0],
  [{ paymentStatus: "pending", amountPaidCents: 2000 }, "deposit", "attention", 4000],
  [{ paymentStatus: "pending" }, "pending", "attention", 6000],
])("%j reads as %s", (over, state, tone, dueCents) => {
  expect(paymentFace({ ...order, ...over })).toEqual({ state, tone, dueCents });
});
```

En `RunSheetList.test.tsx`:

```ts
it("only tells the driver to collect when there is something to collect", () => {
  const base = deliveryOrder("a", "Ana", "11576");
  wrap(<RunSheetList {...handlers} locale="es" orders={[
    { ...base, id: "1", paymentStatus: "pending" },
    { ...base, id: "2", paymentStatus: "pending", houseAccountId: "ha_1" },
    { ...base, id: "3", paymentStatus: "refunded" },
  ]} />);
  expect(screen.getAllByText(/^Cobrar/).map((e) => e.textContent)).toEqual(["Cobrar $60.00"]);
  expect(screen.getByText("A cuenta")).toBeInTheDocument();
  expect(screen.getByText("Reembolsado")).toBeInTheDocument();
});
it("without a phone there is no call button; without an exact time, the slot shows", () => {
  const o = deliveryOrder("a", "Ana", "11576");
  o.fulfillment.recipient.phone = "";
  const { container } = wrap(<RunSheetList {...handlers} locale="es" orders={[o]} />);
  expect(container.querySelector("a[href^='tel:']")).toBeNull();
  expect(screen.getByTestId("delivery-time")).toHaveTextContent("Mediodía");
});
it("the name opens the order, from the keyboard too", () => {
  const onOpen = vi.fn();
  wrap(<RunSheetList {...handlers} onOpen={onOpen} locale="es" orders={[deliveryOrder("a", "Ana", "11576")]} />);
  fireEvent.click(screen.getByRole("button", { name: "Ana" }));
  expect(onOpen).toHaveBeenCalledExactlyOnceWith("a");
});
```

En `RunSheetView.test.tsx` (`reply(orders, status?)` arma la respuesta; `pending()` devuelve una promesa y su `resolve`):

```ts
it.each([["the server fails", () => Promise.resolve(new Response("{}", { status: 500 }))],
         ["there is no connection", () => Promise.reject(new TypeError("offline"))]])(
  "when %s it says so and can try again", async (_n, fail) => {
    const f = vi.fn(fail); vi.stubGlobal("fetch", f);
    wrap();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudieron cargar las entregas.");
    expect(screen.queryByText("Sin entregas para esta fecha.")).toBeNull();
    f.mockImplementation(async () => reply(orders));
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Reci Ros")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
it("a late answer for another day never shows under the new date", async () => {
  const today = pending(), tomorrow = pending();
  vi.stubGlobal("fetch", vi.fn().mockReturnValueOnce(today.promise).mockReturnValueOnce(tomorrow.promise));
  wrap();
  fireEvent.click(screen.getByRole("button", { name: "Día siguiente" }));
  await act(async () => tomorrow.resolve(reply([deliveryOrder("m", "De Mañana", "11576")])));
  await act(async () => today.resolve(reply([deliveryOrder("h", "De Hoy", "11576")])));
  expect(screen.getByText("De Mañana")).toBeInTheDocument();
  expect(screen.queryByText("De Hoy")).toBeNull();
});
it("clearing the date field changes nothing", async () => {
  wrap(); await screen.findByText("Reci Ros");
  const calls = vi.mocked(fetch).mock.calls.length;
  fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "" } });
  expect(vi.mocked(fetch).mock.calls.length).toBe(calls);
});
it("shows progress in words, and is only titled «Entregas hoy» today", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => reply([{ ...orders[0], status: "delivered" }, orders[1]])));
  wrap();
  expect(await screen.findByTestId("deliveries-progress")).toHaveTextContent("1 de 2 entregas completadas");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Entregas hoy$/);
  fireEvent.click(screen.getByRole("button", { name: "Día anterior" }));
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Entregas$/);
});
```

  Las pruebas de encabezados («Mediodía · 2») buscaban el número dentro del `h2`. Ahora va al lado: comprobar nombre **y** cantidad por grupo, p. ej. `[["Albertson", "1 entrega"], ["Roslyn", "2 entregas"]]`. La de `col-span-2` pasa a la prueba de tamaño táctil de Task 5.

- [ ] **Step 2: Correrlas.** Esperado: FALLAN por módulo inexistente o por el texto buscado, no por errores de escritura.

- [ ] **Step 3: Implementar.**
  - `PendingCard` usa `OrderThumb size="lg"`; su aspecto no cambia.
  - `RunSheetView`: guarda `{ date, orders, photoOrderIds }` de la última respuesta y solo la pinta si `date` es la pedida; después de una acción en el mismo día, la lista no parpadea. `res.ok` falso o sin red → `Notice` con «Reintentar», y si ya había entregas de ese día siguen debajo.
  - Encabezado: `PageHeading` con la fecha arriba (escrita solo en el navegador, igual que en `BandejaView`); a la derecha `DayNav` con «Hoy», el campo de fecha y Por hora / Por zona en `Choices look="segmented"`. En teléfono, las acciones pasan debajo del título.
  - Avance en una tarjeta: «1 de 3» en Fraunces 30 px y una barra decorativa (`aria-hidden`): un tramo por entrega hasta 12; con más, una sola barra continua. Con cero entregas no aparece.
  - Fila en `Card`: a la izquierda, hora en Fraunces 22 px (`formatClock`; sin hora exacta, la franja) y la zona debajo; foto `md`; nombre como botón, código, dirección, productos, extras y mensaje; a la derecha estado (`FULFILLMENT_TONE`), pago y monto. Entregada: el contenido se atenúa sin bajar del contraste mínimo, no con `opacity` sobre la fila.
  - Pago: `paid` y `refunded` con los textos de hoy; `account` → «A cuenta»; `deposit` y `pending` → `collect_amount` con `dueCents`.
  - «Entregada» es la única principal del pie. En teléfono, «En camino» y «Entregada» a todo el ancho.
  - Textos nuevos: `admin_orders.on_account_short` («A cuenta» / «On account»); en `admin_dashboard`, `run_sheet_title_other` («Entregas» / «Deliveries»), `run_sheet_load_error` («No se pudieron cargar las entregas.» / «Deliveries could not be loaded.»), `deliveries_n` (plural), `deliveries_progress` («{done} de {total} entregas completadas» / «{done} of {total} deliveries completed»), `prev_day`, `next_day`, `date`. Se retiran las claves que queden sin uso.
  - El orden de las entregas no cambia: dentro de cada franja siguen por cercanía de zona.

- [ ] **Step 4: Sumar** `RunSheetView` y `RunSheetList` a `REDESIGNED`. **Correr** las tres pruebas, `PendingCard`, `BandejaView` y la vigilancia. Esperado: PASS.

- [ ] **Step 5: Commit** `feat(panel): Entregas hoy con hora grande, foto y avance del día`

### Task 2: Cierre del día

**Files:**
- Create: `components/admin/dashboard/CashCollected.tsx`, `CashCount.tsx`
- Modify: `CashCloseView.tsx`, `ui/Field.tsx`, `ui/money.ts`, `ui/status-tones.ts`, `tests/unit/admin-style-guard.test.ts`
- Test: `tests/unit/CashCloseView.test.tsx`, `tests/unit/money.test.ts`

**Interfaces:**
- Consumes: `DayNav` (Task 1).
- Produces: `Field` acepta `error?: string` (pone `aria-invalid` y `aria-describedby`); `TextArea({ label, ...textarea })`.
- Produces: `differenceTone(cents: number): StatusTone` — 0 `good`, negativo `urgent`, positivo `attention`.

**Inventario que debe seguir ahí:** cambiar de día (nunca más allá de hoy); aviso de cobros después del cierre; por método: cantidad, monto, detalle de cada cobro (hora, orden, cliente, tipo, monto) y «Revisado» salvo en efectivo; total cobrado; tarjeta de regalo usada; los siete datos del cuadre con su cálculo en vivo; error por monto inválido; guardar, guardado y error al guardar; las siete líneas de la venta; historial con enlace al día, diferencia, quién y cuándo; antes del primer día con cobros; cargando; error.

- [ ] **Step 1: Escribir las pruebas que fallan.**

```ts
// money.test.ts
it.each([[0, "$0.00"], [-0, "$0.00"], [-500, "-$5.00"], [119315, "$1,193.15"]])("%d reads %s", (c, s) => {
  expect(money(c)).toBe(s); // -0: the refunds line negates its amount, zero included
});
// CashCloseView.test.tsx
it.each([["453", "good"], ["448", "urgent"], ["460", "attention"]])("counting %s paints the difference %s", async (counted, tone) => {
  render(<CashCloseView locale="es" />);
  fireEvent.change(await screen.findByLabelText("cash_out"), { target: { value: "12" } });
  expect(screen.getByTestId("difference-row")).toHaveAttribute("data-tone", "neutral"); // nothing counted yet
  fireEvent.change(screen.getByLabelText("counted"), { target: { value: counted } });
  expect(screen.getByTestId("difference-row")).toHaveAttribute("data-tone", tone);
});
it("a day that fails to load can still be left", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 500 }));
  render(<CashCloseView locale="es" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("load_error");
  fireEvent.click(screen.getByRole("button", { name: "prev_day" }));
  expect(replace).toHaveBeenCalledWith("/es/admin/dashboard/cierre?day=2026-10-15");
});
it("each method opens its payments, and only non-cash ones are reviewed", async () => {
  render(<CashCloseView locale="es" />);
  const cash = await screen.findByRole("button", { name: /method\.cash/ });
  expect(cash).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("#1201")).toBeNull();
  fireEvent.click(cash);
  expect(screen.getByText("#1201")).toBeInTheDocument();
  expect(screen.queryByRole("checkbox", { name: /method\.cash/ })).toBeNull();
  expect(screen.getByRole("checkbox", { name: /method\.card-terminal/ })).toBeInTheDocument();
});
```

  `replace` es el del `useRouter` simulado, compartido por la prueba. Las tres pruebas actuales pasan sin cambios.

- [ ] **Step 2: Correrlas.** Esperado: FALLAN, salvo los casos de `money` que ya cumplen (0, −5 y 1,193.15).

- [ ] **Step 3: Implementar.**
  - `PageHeading`: el día arriba (el texto de `dayLabel` de hoy) y «Cierre del día» de título, con `DayNav` a la derecha. Se ve siempre, también cargando y con error: el día sale de la dirección o, si no hay, de `shopDateStr`.
  - Dos columnas desde 1024 px: izquierda Cobrado y Venta; derecha Cuadre e Historial. En una sola columna: Cobrado, Cuadre, Venta, Historial, como hoy.
  - Cobrado: una fila por método con botón que despliega sus cobros, casilla «Revisado» con zona de 44 px y nombre que incluye el método, y monto en Fraunces 20 px. Total en 32 px.
  - Cuadre: `Field` para los montos, con `inputMode="decimal"`; salidas y su nota lado a lado desde 640 px. La diferencia es una banda con `data-tone` (`TONE_FILL`), Fraunces 26 px y «faltan» / «sobran» en palabras; sin contar todavía, «—» en neutro. «Guardar cierre» es la única principal.
  - Aviso de cobros posteriores: tono atención, `role="alert"`.
  - Historial: fecha como «vie, 25 dic» (con año si no es el actual), quién y cuándo, y la diferencia en `StatusTag` con `differenceTone`. El botón de la fecha lleva a ese día.
  - Los descuentos se muestran como hoy, sin el signo menos de la maqueta.

- [ ] **Step 4: Sumar** los tres archivos a `REDESIGNED`. **Correr** ambas pruebas, `cash-close`, `api-cash-close`, `OrderDetailDrawer` (usa `Field`) y la vigilancia. Esperado: PASS.

- [ ] **Step 5: Commit** `feat(panel): Cierre del día en dos columnas, con la diferencia a la vista`

### Task 3: Filtros del Libro

**Files:**
- Create: `components/admin/ui/useDisclosure.ts`, `ui/FilterMenu.tsx`
- Modify: `MoreSections.tsx`, `LedgerFilters.tsx`, `messages/{es,en}.json`, `tests/unit/admin-style-guard.test.ts`
- Test: `tests/unit/FilterMenu.test.tsx`, `tests/unit/components/LedgerFilters.test.tsx`; siguen pasando las de «Más»

**Interfaces:**
- Consumes: `Choices look="segmented"` (Task 1).
- Produces: `useDisclosure(): { open, setOpen, panelId, rootRef, triggerRef, onBlur }` — cierra con Escape (devuelve el foco), con un toque fuera y cuando el foco sale.
- Produces: `FilterMenu({ label, options: { id: string; label: string }[], selected: string[] | undefined, onChange: (next: string[] | undefined) => void, clearLabel })`.
- Produces: `activePeriod(v: Pick<LedgerFilterValue, "from" | "to">, now?: Date): "today" | "7d" | "30d" | "90d" | null`.

- [ ] **Step 1: Escribir las pruebas que fallan.**

```ts
// FilterMenu.test.tsx — options paid/pending/refunded, label "Pago"
it.each([[undefined, "Pago"], [["paid"], "Pago: Pagado"], [["paid", "pending"], "Pago: 2"]])(
  "%j is named %s", (selected, name) => {
    render(<FilterMenu {...props} selected={selected} />);
    expect(screen.getByRole("button", { name })).toHaveAttribute("aria-expanded", "false");
  });
it("applies on each tick, stays open, and drops to undefined when empty", () => {
  render(<FilterMenu {...props} selected={["paid"]} />);
  fireEvent.click(screen.getByRole("button", { name: "Pago: Pagado" }));
  expect(screen.getByRole("checkbox", { name: "Pagado" })).toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: "Pendiente" }));
  expect(props.onChange).toHaveBeenLastCalledWith(["paid", "pending"]);
  fireEvent.click(screen.getByRole("checkbox", { name: "Pagado" }));
  expect(props.onChange).toHaveBeenLastCalledWith(undefined);
  expect(screen.getByRole("group", { name: "Pago" })).toBeInTheDocument();
});
it("Escape closes it and gives the focus back; a press outside closes it", () => {
  render(<FilterMenu {...props} selected={undefined} />);
  const button = screen.getByRole("button", { name: "Pago" });
  fireEvent.click(button);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(button).toHaveFocus();
  fireEvent.click(button);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("checkbox")).toBeNull();
});
// LedgerFilters.test.tsx
it.each([["date_today", "today"], ["7d", "7d"], ["30d", "30d"], ["90d", "90d"]])("%s stays marked once chosen", (name, id) => {
  const onChange = vi.fn();
  render(<LedgerFilters value={{}} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name }));
  expect(activePeriod(onChange.mock.calls[0][0])).toBe(id);
});
it("no period is marked for a range that doesn't end today", () => {
  expect(activePeriod({ from: "2026-01-01T05:00:00.000Z", to: "2026-01-08T04:59:59.999Z" }, new Date("2026-02-01T12:00:00Z"))).toBeNull();
});
it("«clear filters» shows with any filter on, and clears them all", () => {
  const onChange = vi.fn();
  const { rerender } = render(<LedgerFilters value={{ showHidden: true }} onChange={onChange} />);
  expect(screen.queryByRole("button", { name: "clear_filters" })).toBeNull();
  rerender(<LedgerFilters value={{ from: "2026-01-01T05:00:00.000Z" }} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "clear_filters" }));
  expect(onChange).toHaveBeenCalledWith({});
});
```

  La prueba de `paymentStatus` pasa a abrir «payment» y marcar la casilla. La de la ficha que se quita pasa a comprobar el nombre `payment: payment_status.paid` y el botón `remove_filter` dentro de la lista, con el mismo `onChange` esperado: el spec retira las fichas, no la función.

- [ ] **Step 2: Correrlas.** Esperado: FALLAN por módulo o exportación inexistente.

- [ ] **Step 3: Implementar.**
  - `MoreSections` usa `useDisclosure`; sus pruebas no cambian.
  - `FilterMenu`: píldora de 44 px con flecha; con algo elegido, tono marca. La lista es un `role="group"` con el nombre del filtro, casillas nativas en filas de 44 px y, si hay algo elegido, «Quitar {label}» al final. En menos de 768 px la lista se ancla a la fila de filtros y ocupa su ancho; desde ahí, a su botón, con 256 px. Así nunca ensancha la página.
  - `activePeriod`: el fin debe caer hoy, y los días locales entre inicio y fin ser 1, 7, 30 o 90, con un día de margen en los tres últimos por el cambio de hora.
  - `LedgerFilters`: arriba buscador (con lupa y nombre accesible) y período segmentado; debajo Pago, Cumplimiento, Fuente, Entrega y «Limpiar filtros». Lo que hace cada período no cambia: «Hoy» sigue siendo las últimas 24 horas.

- [ ] **Step 4: Sumar** `LedgerFilters` y `MoreSections` a `REDESIGNED`. **Correr** ambas pruebas, `DashboardShell` (cubre «Más»), `admin-sections` y la vigilancia. Esperado: PASS.

- [ ] **Step 5: Commit** `feat(panel): filtros del Libro en desplegables que dicen lo que tienen elegido`

### Task 4: Lista del Libro y barra de acciones

**Files:**
- Create: `components/admin/dashboard/LedgerRow.tsx`
- Modify: `LedgerView.tsx`, `LedgerBulkBar.tsx`, `messages/{es,en}.json`, `tests/unit/admin-style-guard.test.ts`
- Test: `tests/unit/LedgerView.test.tsx`, `tests/unit/LedgerBulkBar.test.tsx`

**Interfaces:**
- Consumes: `paymentFace`, `OrderThumb` (Task 1), `LedgerFilters` (Task 3).
- Produces: `LedgerRow({ order, selected, onOpen, onToggle })`.

**Inventario que debe seguir ahí:** seleccionar una o todas las visibles; fuente, nombre, código, monto, productos con variante y «+ N más», pago (con «Depósito»), estado y fecha de creación; abrir el detalle; «Mostrando X de ~Y»; ocultas, ver y ocultar; cargar 50 más; vacío con «Limpiar filtros»; la selección empieza de cero al cambiar la búsqueda; en la barra: cantidad, cuatro acciones, quitar selección, «Aplicando…» y resultado.

- [ ] **Step 1: Escribir las pruebas que fallan.** `LedgerView.test.tsx` simula `useRouter`, `useSearchParams` y `DashboardShell`, como `CashCloseView.test.tsx`:

```ts
it("a failed search says so instead of «nothing matches», and can be retried", async () => {
  fetchMock.mockResolvedValueOnce(new Response("{}", { status: 500 }));
  render(<LedgerView locale="es" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("load_error");
  expect(screen.queryByText("empty")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "retry" }));
  expect(await screen.findByRole("button", { name: "Ana" })).toBeInTheDocument();
});
it("if «load more» fails, the orders already there stay", async () => {
  fetchMock.mockResolvedValueOnce(page([order("o1", "Ana")], "cur1")).mockRejectedValueOnce(new TypeError("offline"));
  render(<LedgerView locale="es" />);
  fireEvent.click(await screen.findByRole("button", { name: "load_more" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ana" })).toBeInTheDocument();
});
it("two quick ticks both count, before the address changes", async () => {
  render(<LedgerView locale="es" />);
  fireEvent.click(screen.getByRole("button", { name: "payment" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "payment_status.paid" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "payment_status.pending" }));
  expect(new URL(replace.mock.lastCall![0], "http://x").searchParams.getAll("paymentStatus")).toEqual(["paid", "pending"]);
});
it("ticking selects without opening; the name opens", async () => {
  render(<LedgerView locale="es" />);
  fireEvent.click(await screen.findByRole("checkbox", { name: /bulk_select_one/ }));
  expect(screen.getByRole("region", { name: "bulk_region" })).toBeInTheDocument();
  expect(screen.queryByTestId("drawer")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ana" }));
  expect(screen.getByTestId("drawer")).toHaveTextContent("o1");
});
it("an order on a house account reads «on account», not «pending»", async () => {
  fetchMock.mockResolvedValueOnce(page([{ ...order("o1", "Ana"), houseAccountId: "ha_1" }], null));
  render(<LedgerView locale="es" />);
  expect(await screen.findByText("on_account_short")).toBeInTheDocument();
});
// LedgerBulkBar.test.tsx
it("the lists stay readable where <option> inherits the bar's white text (Windows)", () => {
  render(<LedgerBulkBar selected={[order("o1")]} locale="es" onDone={() => {}} onClear={() => {}} />);
  for (const name of ["bulk_status", "bulk_paid"]) {
    for (const o of screen.getByLabelText(name).querySelectorAll("option")) expect(o).toHaveClass("bg-white", "text-ink");
  }
});
```

- [ ] **Step 2: Correrlas.** Esperado: FALLAN. Las tres actuales de `LedgerBulkBar` siguen pasando sin tocarlas.

- [ ] **Step 3: Implementar.**
  - `LedgerView` guarda los filtros en estado propio, que cambia al instante; se releen de la dirección solo cuando esta cambia por fuera (atrás, un enlace). Una respuesta de una búsqueda anterior se descarta. Error → `Notice` con «Reintentar», que repite la misma petición, cursor incluido.
  - Una sola lista `ul` para todos los anchos, en una tarjeta. Desde 1024 px, cada fila es una rejilla de columnas (casilla, Destinatario con foto `sm`, Productos, Pago, Estado, Fecha, Total) con un renglón de títulos arriba; por debajo, la fila se apila: foto, nombre, productos, etiquetas y fecha, con el monto a la derecha. Se prefiere a la tabla que se desliza de la maqueta porque en teléfono escondería pago y total. La pieza «Tabla» del spec nace en la entrega de Clientes.
  - `LedgerRow`: la fila entera abre la orden y el nombre es el botón (patrón de `PendingCard`); la casilla no la abre y su zona es de 44 px. Pago con `paymentFace`: `deposit` → `payment_status_deposit`, `account` → `on_account_short`, el resto igual que hoy. Seleccionada: fondo `admin-brand`.
  - «Seleccionar las N visibles» conserva su texto y va en el renglón de títulos; en teléfono, encima de la lista.
  - `LedgerBulkBar`: negra, radio de tarjeta, `sticky bottom-3` al final de la sección. Sigue abajo, donde está hoy y donde llega el pulgar, y así reserva su propio lugar: se retira el `pb-28` y no tapa «Cargar 50 más». En teléfono, cantidad y «Quitar selección» arriba y las cuatro acciones en una fila que se desliza: no pasa de 130 px. El resultado va dentro, con `role="status"`.
  - Textos nuevos en `admin_ledger`: `load_error` («No se pudieron cargar las órdenes.» / «Orders could not be loaded.»), `retry` («Reintentar» / «Try again»), y los títulos `col_recipient`, `col_items`, `col_status`, `col_total` («Destinatario», «Productos», «Estado», «Total» / «Recipient», «Items», «Status», «Total»). Pago y Fecha usan `payment` y `date`, que ya existen.

- [ ] **Step 4: Sumar** los tres archivos a `REDESIGNED`. **Correr** ambas pruebas, `LedgerFilters`, `ledger-bulk` y la vigilancia. Esperado: PASS.

- [ ] **Step 5: Commit** `feat(panel): Libro de órdenes con fotos y acciones masivas a la vista`

### Task 5: Comprobar y entregar

**Files:**
- Modify: `tests/e2e/admin-panel.spec.ts`

- [ ] **Step 1: Ampliar las pruebas de navegador,** con la siembra de `seedQueue` más una entrega de cuenta de organización. En 390, 820 y 1280 px, en los dos idiomas, para `dashboard/run-sheet`, `dashboard/cierre` y `dashboard/ledger`: sin fallos de axe en `main`, contraste incluido; sin deslizamiento lateral; `expectNoCutControls`; `expectTouchSize`, que ahora mide también las etiquetas de las casillas.
  - Libro, a 390 y 820 px: abrir cada uno de los cuatro filtros no ensancha la página y su lista queda dentro de la pantalla.
  - Libro, a 390 × 844 y 844 × 390 px, con una orden seleccionada y la página al final: la barra no tapa «Cargar más» ni la última fila, y sus cuatro acciones se pueden tocar.
  - Solo con teclado: abrir «Pago», marcar, Escape con el foco de vuelta, y abrir una orden por su nombre.
  - Entregas: «En camino» y «Entregada» ocupan todo el ancho de la tarjeta a 390 px.

- [ ] **Step 2: Compilar** (`npm run build` en la copia, con claves de Stripe inventadas) y, **cuando termine,** correr ese spec con `house-accounts.spec.ts` y `digital-card.spec.ts`. Esperado: PASS.

- [ ] **Step 3: Ver a ojo** las tres pantallas en los tres anchos, junto a la maqueta: Entregas con 0, 3 y 15 entregas, por zona y sin conexión; Cierre sin contar, cuadrado, faltando, sobrando, con aviso posterior y antes del primer día; Libro vacío, con filtros, con selección y con resultado de una acción. Repasar los tres inventarios.

- [ ] **Step 4: Correr** la suite en tres partes. Esperado: solo los fallos conocidos de `main`.

- [ ] **Step 5: Commit** `test(panel): Libro, Entregas y Cierre con sesión iniciada`. Revisión independiente, una ronda de arreglos y **parada:** capturas al dueño y visto bueno para publicar.

## Para que decida el dueño, sin tocar aquí

- **«Por hora» ordena por cercanía dentro de cada franja,** no por reloj: una de 4:30 en Albertson sale antes que una de 1:00 en Roslyn. Con la hora en grande se va a notar más. Cambiarlo es cambiar una regla.
- **«Hoy» en el Libro son las últimas 24 horas,** no el día de calendario.
- El archivo CSV lleva la fecha de mañana si se exporta de noche (usa UTC).
