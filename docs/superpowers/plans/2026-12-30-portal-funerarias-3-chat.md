# Portal para funerarias, etapa 3B: chat con Maky — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que cada persona de una funeraria escriba a Maky desde el portal y Maky le conteste desde Mensajes.

**Architecture:** Los mensajes del chat viven en su propia tabla y nunca se mezclan con los SMS de clientes. Mensajes los suma a su lista como un hilo aparte, con llave `partner:<homeId>:<teléfono>`; el portal lee solo esa tabla. Solo esos hilos tienen caja para responder.

**Tech Stack:** Next.js 16.4 (App Router), React, TypeScript, `node:sqlite`, zod, next-intl, Tailwind, Twilio, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-portal-funerarias-design.md` («Soporte»). Se construye después de `2026-12-30-portal-funerarias-3-pedidos.md`: usa `textPerson`, `personFor` y `getRequestByCode`.

## Global Constraints

Las de `2026-12-30-portal-funerarias-3-pedidos.md`, y además:

- El hilo es por persona dentro de su funeraria. Un compañero no lee el hilo de otro.
- El portal muestra solo lo escrito en ese chat, nunca SMS de pedidos, campañas ni respuestas por SMS.
- Contestar a clientes que no son de una funeraria queda fuera: el servidor lo rechaza, no solo lo esconde.
- Mensaje de 1 a 1,000 caracteres, solo texto. Se muestra tal cual, sin interpretar HTML ni enlaces.

## Decisiones de este plan

1. **La llave es funeraria y número**, no la persona: si la sacan y la vuelven a agregar, conserva su historia. Quien está en dos funerarias tiene un hilo en cada una.
2. **Maky ve el mensaje nuevo en el panel**, con el mismo aviso de los SMS; no le llega un SMS al celular.
3. **La respuesta por SMS se corta en 300 caracteres** y siempre lleva el link al chat completo.
4. **Si la persona contesta ese SMS**, llega a su conversación normal en Mensajes, con el nombre de la funeraria al lado; no entra al chat del portal.
5. **Funeraria pausada o terminada (12 meses):** puede escribir. Sin acceso, el hilo queda para leer y Maky no puede responder ahí.

## Review Focus

1. **Doble toque o señal perdida al enviar**, en los dos lados: un mensaje y un SMS. → Tareas 1 y 2.
2. **El director es también cliente de la tienda:** el portal no muestra ningún SMS de sus compras, y en Mensajes son dos conversaciones. → Tareas 1 y 2.
3. **Llega un mensaje mientras Maky tiene el hilo abierto o escribe:** aparece sin borrar el borrador ni mover la lectura. → Tarea 4.
4. **Persona con STOP:** la respuesta queda en el portal y Maky ve que el SMS no salió. → Tarea 2.
5. **Teclado abierto en el iPhone:** la caja y el último mensaje siguen a la vista. → Tarea 3.

## Mapa de archivos

| Archivo | Responsabilidad |
|---|---|
| `db/migrations/048_partner_messages.sql` | Mensajes del chat |
| `lib/partner-chat.ts` | Guardar, leer, no leídos; ambos lados |
| `lib/conversation-storage.ts` | Suma los hilos de funerarias a Mensajes |
| `app/api/partners/[slug]/messages/…`, `app/api/admin/messages/[key]/reply/route.ts` | Datos |
| `app/[locale]/partners/[slug]/messages/page.tsx`, `components/partners/PortalChat.tsx` | Pantalla del portal |
| `components/admin/messages/ReplyBox.tsx` | Caja de respuesta del panel |

---

### Task 1: El hilo y las rutas del portal

**Files:**
- Create: `db/migrations/048_partner_messages.sql`, `lib/partner-chat.ts`, `app/api/partners/[slug]/messages/route.ts` (GET, POST), `app/api/partners/[slug]/messages/read/route.ts` (POST)
- Modify: `lib/partner-portal-view.ts` (`PortalSummary.unreadMessages`), `app/api/partners/[slug]/summary/route.ts`
- Test: `tests/unit/partner-chat.test.ts`, `tests/unit/api-partner-messages.test.ts`

**Interfaces — Produces:**

```sql
CREATE TABLE partner_messages (
  id TEXT PRIMARY KEY, client_key TEXT NOT NULL UNIQUE,
  home_id TEXT NOT NULL REFERENCES funeral_homes(id), phone TEXT NOT NULL, -- 10 cifras
  author TEXT NOT NULL,                         -- home | shop
  body TEXT NOT NULL,
  about_order_id TEXT, about_request_id TEXT, about_label TEXT, -- «#4821» o el nombre del arreglo
  sms_status TEXT, sms_error TEXT,              -- solo en las de la tienda
  created_at TEXT NOT NULL, read_at TEXT        -- leído por el otro lado
);
CREATE INDEX idx_partner_messages_thread ON partner_messages(home_id, phone, created_at);
CREATE INDEX idx_partner_messages_unread ON partner_messages(author, read_at);
```

```ts
export type ChatMessage = { id: string; author: "home" | "shop"; body: string; about: string | null; at: string };
export type About = { orderNumber: number } | { requestCode: string };
export type Thread = { homeId: string; phone: string };
export function threadKey(t: Thread): string;                      // `partner:${homeId}:${phone}`
export function parseThreadKey(key: string): Thread | null;
export function addMessage(t: Thread, m: { author: "home" | "shop"; body: string; clientKey: string; about?: About }, now?: Date):
  { message: ChatMessage; created: boolean };                      // ChatError: not_found | empty | too_long
export function readThread(t: Thread): ChatMessage[];              // las últimas 500, en orden
export function markThreadRead(t: Thread, reader: "home" | "shop", now?: Date): number;
export function unreadFor(t: Thread): number;                      // de la tienda, sin leer
```

- `about` se comprueba contra lo que esa funeraria ya ve: un número de orden que no es suya o un código ajeno da `not_found`, igual que uno inexistente.
- Lo que sale al portal no lleva `orderId`, `requestId` ni el estado del SMS.
- Límite: 30 mensajes por persona cada 15 minutos, 429.

- [ ] **Step 1: Pruebas que fallan.** Misma `clientKey` dos veces: una fila; la misma desde otro hilo: `not_found`. Dos personas de la misma funeraria no se leen entre sí. Una persona en A y B ve hilos distintos. Quitar y volver a agregar conserva el hilo. SMS de pedidos, campañas y entrantes del mismo celular no salen en `readThread`. 1,000 caracteres pasan y 1,001 no; solo espacios, `empty`. Pedido ajeno en `about`: 404 idéntico al de uno inventado. Leer marca solo los de la tienda. Sin sesión 401; persona quitada, fuera en la siguiente llamada.
- [ ] **Step 2:** Correr. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(portal): hilos de chat por persona`.

---

### Task 2: Mensajes y la respuesta de Maky

**Files:**
- Create: `app/api/admin/messages/[key]/reply/route.ts` (POST)
- Modify: `lib/conversation-storage.ts`, `lib/attention.ts`, `lib/partner-chat.ts`
- Test: `tests/unit/api-admin-partner-reply.test.ts`; ampliar `conversation-storage.test.ts` y `attention.test.ts`

**Interfaces — Produces:**

```ts
// Conversation y UnreadConversation ganan:
homes?: string[];                                     // funerarias de ese número, para la etiqueta
partner?: { homeId: string; canReply: boolean };      // solo en hilos del portal
// ThreadMessage.kind gana "partner"; ThreadMessage.about?: string
// lib/partner-chat.ts
export async function replyToThread(t: Thread, input: { body: string; clientKey: string }, now?: Date):
  Promise<{ message: ChatMessage; sms: SmsOutcome["result"] | "off" }>; // ChatError: no_access
export function replyText(body: string, slug: string, locale: "en" | "es"): string;
```

- `listConversations`, `conversationThread`, `listUnreadConversations` y `markConversationRead` reconocen la llave `partner:`. El nombre es «{persona} · {funeraria}». Una conversación normal cuyo número es de una persona activa lleva `homes`.
- La fila se guarda antes de mandar el SMS, con `sms_status = 'sending'`. Repetir con la misma `clientKey` no manda otro.
- SMS EN: `Maky The Diva Flowers: {texto} Reply in the portal: {url}`; ES: `Maky The Diva Flowers: {texto} Responda en el portal: {url}`. `{url}` es `/<idioma>/partners/<slug>/messages`; el idioma es el de la persona. `{texto}`: caracteres simples, hasta 300, cortado entre palabras con `...`.
- Aviso: «Funeraria · {persona} · {funeraria}», dentro del contador de SMS que ya existe.
- `reply` con una llave que no es `partner:`: 404.

- [ ] **Step 1: Pruebas que fallan.** El director que también es cliente aparece como dos conversaciones, y leer una no marca la otra. Su SMS entrante cae en la normal, con `homes`. Un mensaje nuevo sube el contador y cambia el id del aviso, para que suene otra vez. `reply` a un cliente común: 404 y Twilio sin llamar. Doble envío: un mensaje, un SMS. STOP: mensaje guardado, `skipped`. Twilio caído: guardado, `failed`. SMS apagado: `off`. Persona sin acceso: 409 `no_access`. Textos exactos y ASCII; 1,000 caracteres salen cortados y con el link entero.
- [ ] **Step 2:** Correr. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr, más `conversation-house-account` y `api-admin-attention`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(mensajes): hilos de funerarias con respuesta`.

---

### Task 3: El chat en el portal

**Files:**
- Create: `app/[locale]/partners/[slug]/messages/page.tsx`, `components/partners/PortalChat.tsx`
- Modify: `components/partners/{PortalShell,PortalOrderRow,PortalWaiting}.tsx`, `lib/partner-page.ts`, `messages/{en,es}.json`
- Test: `tests/unit/partner-chat-page.test.tsx`

- Quinta sección, «Mensajes», con el número de no leídos, que también dice el lector de pantalla. Las cinco caben a 390 px en los dos idiomas.
- Arriba, botón «Llamar a Maky». Vacío: «Escríbanos por cualquier pedido. Le contestamos aquí y por mensaje de texto.»
- «Preguntar por este pedido» en cada pedido con número y en cada uno que espera pago: abre el chat con la etiqueta puesta, que se puede quitar.
- Se actualiza cada 15 segundos a la vista. Un mensaje nuevo baja la pantalla solo si ya estaba abajo; si no, aparece «Mensajes nuevos». Se marcan leídos al verse, no al cargarse en segundo plano.
- Al fallar, el texto sigue en la caja y reintentar usa la misma `clientKey`. Enter hace renglón nuevo en el teléfono y envía en la computadora.

- [ ] **Step 1: Pruebas que fallan.** Doble toque: una llamada. Error: el texto sigue y reintenta con la misma `clientKey`. Un mensaje que llega no borra el borrador. `<b>` se ve como texto. Con la pestaña oculta no se marca leído. «Preguntar por este pedido» manda el `about` correcto.
- [ ] **Step 2:** Correr. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr, más `i18n-parity` y `partner-portal-pages`. Esperado: PASS. Capturas a 390, 820 y 1280, y a 390 × 400 para imitar el teclado abierto.
- [ ] **Step 5:** Commit `feat(portal): chat con Maky`.

---

### Task 4: La respuesta en el panel

**Files:**
- Create: `components/admin/messages/ReplyBox.tsx`
- Modify: `components/admin/messages/{MessagesInbox,ConversationList,ConversationThread,ConversationContext}.tsx`, `components/admin/dashboard/SmsInboxWidget.tsx`, `components/admin/funeral-homes/PeopleCard.tsx`, `messages/{en,es}.json`
- Test: `tests/unit/messages-partner-reply.test.tsx`

- Los hilos de funeraria llevan la etiqueta «Funeraria» en la lista y el pedido del que hablan en cada mensaje.
- La caja sale solo con `partner.canReply`. Debajo: «Se guarda en el portal y se envía por SMS.» Tras enviar, cada mensaje dice Enviado por SMS, No recibe SMS, SMS falló o Sin confirmar.
- Con `canReply: false`: «Esta persona ya no tiene acceso al portal.»
- El hilo abierto se actualiza cada 15 segundos, sin perder lo escrito ni la posición. El borrador se guarda por conversación mientras Mensajes esté abierto.
- En la ficha, cada persona tiene un enlace a su hilo.

- [ ] **Step 1: Pruebas que fallan.** Una conversación de cliente no tiene caja. Un mensaje que llega con el hilo abierto aparece, conserva el borrador y se marca leído. Cambiar de conversación y volver conserva cada borrador. Doble toque: una llamada. `skipped` se ve como «No recibe SMS».
- [ ] **Step 2:** Correr. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr, más las pruebas de Mensajes que ya existen. Esperado: PASS. Capturas a 390, 820 y 1280.
- [ ] **Step 5:** Commit `feat(mensajes): responder a funerarias desde el panel`.

---

### Task 5: Prueba completa

**Files:** Modify: `docs/superpowers/specs/2026-12-28-portal-funerarias-design.md` («Decisiones al construirla», etapa 3), con las cinco decisiones de arriba.

- [ ] **Step 1:** Suite completa en tres partes y `npx tsc --noEmit`. Esperado: solo los 3 fallos de siempre.
- [ ] **Step 2:** `next build` y `next start` con base nueva y con copia. Esperado: 048 aplicada una vez; `/partners` y `/api/partners` con `no-store`.
- [ ] **Step 3:** Recorrido con Playwright y dos navegadores a la vez, en los dos idiomas: el director pregunta por un pedido, Maky ve el aviso, contesta, el director lo lee y baja el contador en ambos lados. Mensajes de un cliente común, igual que antes.
- [ ] **Step 4:** Commit `docs(portal): decisiones del chat`.
