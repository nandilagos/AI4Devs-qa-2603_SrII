# Transcripción del chat — Suite E2E con Cypress para AI4Devs-qa-2603_SrII

> **Proyecto:** [`nandilagos/AI4Devs-qa-2603_SrII`](https://github.com/nandilagos/AI4Devs-qa-2603_SrII)
> **Fecha:** 31 de mayo de 2026
> **Objetivo:** Diseñar e implementar una suite E2E en Cypress para la página `/positions/:id` del frontend

---

## Turno 1 — Usuario

> Eres un experto QA tester. Vamos a trabajar en un projecto, descarga el repositorio, revisalo y entiende el proyecto completo, especialmente el frontend <https://github.com/nandilagos/AI4Devs-qa-2603_SrII>
>
> Dentro del frontend realizaremos pruebas con Cypress. Las pruebas serán E2E. Primero debes escribir los casos de prueba con la nomenclatura Given/When/Then en un archivo de tipo markdown. Aquí están los casos:
>
> **Carga de la Página de Position:**
> - Verifica que el título de la posición se muestra correctamente.
> - Verifica que se muestran las columnas correspondientes a cada fase del proceso de contratación.
> - Verifica que las tarjetas de los candidatos se muestran en la columna correcta según su fase actual.
>
> **Cambio de Fase de un Candidato:**
> - Simula el arrastre de una tarjeta de candidato de una columna a otra.
> - Verifica que la tarjeta del candidato se mueve a la nueva columna.
> - Verifica que la fase del candidato se actualiza correctamente en el backend mediante el endpoint `PUT /candidate/:id`.
>
> Para escribir las pruebas sigue estas reglas generales:
> - No uses selectores de clase ni IDs auto-generados. Siempre utiliza IDs o nombres dentro del html.
> - Explora la APP proponme un POM.
> - Los test deben ser escritos en base a ese POM.
> - Para correr las pruebas, debe estar corriendo el backend. Utilizaremos el ambiente de testing para realizarlas.
> - No asumas nada, si tienes dudas me las debes hacer. Se 100% honesto. Los casos de prueba son hacia el frontend

---

## Turno 2 — Claude (análisis del repo + 6 preguntas bloqueantes)

Claude clonó el repositorio (`git clone …`), exploró estructura y código relevante (`frontend/src/components/PositionDetails.js`, `StageColumn.js`, `CandidateCard.js`, `Positions.tsx`, `backend/src/routes/candidateRoutes.ts`, `backend/src/presentation/controllers/candidateController.ts`, `backend/prisma/seed.ts`) y respondió:

### Lo que entendí del proyecto

Es un ATS (LTI). Frontend en React (puerto 3000), backend Express + Prisma + Postgres (puerto 3010). La página relevante para los tests es **`/positions/:id`** (componente `PositionDetails.js`), que:

- Llama `GET /positions/:id/interviewFlow` y pinta el `positionName` en un `<h2>` y una columna por cada `interviewStep`.
- Llama `GET /positions/:id/candidates` y pinta tarjetas con `candidate.fullName` en la columna cuyo `stage.title === candidate.currentInterviewStep`.
- Usa **react-beautiful-dnd** para arrastrar tarjetas. Al soltar, dispara `PUT /candidates/:id` con body `{ applicationId, currentInterviewStep }`.

### Hallazgos / cosas que debes saber antes de seguir

**1. Endpoint: lo que escribiste no coincide con el código.**
Mencionaste `PUT /candidate/:id` (singular), pero el real es `PUT /candidates/:id` (plural). Asumiré que es solo un typo y los tests apuntarán al endpoint plural, ¿confirmas?

**2. Tu regla de selectores es incumplible con el HTML actual.**
Pediste *"no uses clases ni IDs auto-generados; usa IDs o nombres dentro del html"*. Pero revisé los componentes y **el HTML actual no tiene ni un solo `id` ni atributo `name` puesto a mano**. Lo único estable que existe ahora mismo son:

- Texto semántico (el `<h2>` del título, el `<Card.Header>` del nombre de columna, el `<Card.Title>` del nombre del candidato).
- Los atributos que pinta react-beautiful-dnd: `data-rbd-droppable-id="0"`, `data-rbd-droppable-id="1"`… y `data-rbd-draggable-id="<candidateId>"`. **Los valores los ponemos nosotros en el código** (no son hashes auto-generados), pero el atributo lleva el prefijo `data-rbd-*` de la librería.

Necesito que decidas una de estas tres opciones, porque cambia tanto el POM como los tests:

- **A)** Modifico los componentes (`PositionDetails`, `StageColumn`, `CandidateCard`) para añadir `data-testid` con valores semánticos como `position-title`, `stage-column-<nombre>`, `candidate-card-<id>`. Es el estándar de la industria para Cypress y no acopla los tests al markup de Bootstrap/rbd.
- **B)** Modifico los componentes para añadir atributos `id` reales (ej. `<h2 id="position-title">`, `<div id="stage-<nombre>">`, `<div id="candidate-<id>">`). Cumple tu regla al pie de la letra.
- **C)** No tocamos el frontend y usamos lo que hay: `cy.contains()` por texto + `data-rbd-draggable-id` y `data-rbd-droppable-id`. Tests más frágiles y técnicamente los `data-rbd-*` son atributos de la librería, no IDs nuestros.

**3. "Ambiente de testing" — no existe en el repo.**
Solo hay un `.env` apuntando a la base `LTIdb` local (Docker). No hay `.env.test`, ni una DB de testing separada, ni script tipo `npm run start:test`. ¿Qué quieres que hagamos?
- **a)** Lo creo: un `.env.test`, una segunda DB Postgres (puerto distinto), un script `start:test` en backend y un `cypress.env.json` con la URL.
- **b)** Usamos la misma DB local y solo nos aseguramos de tener el seed corrido antes de los tests.
- **c)** Mockeamos todo el backend con `cy.intercept()` y no necesitamos backend real (contradice tu instrucción "para correr las pruebas debe estar corriendo el backend", pero lo menciono por completitud).

**4. Datos de prueba.**
El seed actual crea datos sin limpiar, así que correrlo dos veces revienta por constraints únicos. Para los tests necesitamos datos predecibles. ¿Hacemos un script de reset+seed que Cypress invoque en `before()`, o asumimos que tú corres el seed manualmente antes y los tests son tolerantes (buscan por nombre conocido como "John Doe", "Jane Smith")?

**5. Drag & drop con react-beautiful-dnd en Cypress — aviso importante.**
`react-beautiful-dnd` **no responde a eventos sintéticos básicos** (`cy.trigger('mousedown')` clásico no funciona bien). Las dos vías que sí funcionan:
- Simular drag con la **API de teclado de rbd** (foco en la tarjeta → `Space` para tomarla → `ArrowRight` para cambiar de columna → `Space` para soltar). Es 100% determinista y no requiere plugin.
- Usar `cypress-real-events` con `realMouseDown`/`realMouseMove`/`realMouseUp`. Más realista pero añade dependencia y es flaky en headless.

Mi recomendación es la primera (teclado), pero quiero que lo apruebes.

**6. Verificación del PUT al backend.**
Para el caso *"verifica que la fase se actualiza en el backend mediante PUT"*, ¿prefieres:
- **i)** Interceptar con `cy.intercept('PUT', '/candidates/*')` y aseverar method, URL y body — verifica la **llamada** que sale del front (es lo más alineado con "pruebas E2E del frontend"), o
- **ii)** Tras el drop, hacer `cy.request('GET', '/positions/1/candidates')` y aseverar que el candidato quedó en el nuevo step — verifica la **persistencia real**.

Yo haría las dos en el mismo test (i para el contrato del front, ii para confirmar el efecto), pero dime.

---

## Turno 3 — Usuario (respuestas)

> 1. El código manda
> 2. A. Utiliza una convención kebab-case, jerárquica
> 3. b
> 4. Realiza el script
> 5. Simula el drag.
> 6. Las dos

---

## Turno 4 — Claude (entrega inicial de archivos)

Tras verificar nombres reales en el seed (John Doe + Jane Smith en *Technical Interview*, Carlos García en *Initial Screening*, *Manager Interview* vacía), Claude generó la siguiente estructura en `/mnt/user-data/outputs/cypress-qa/`:

```
cypress-qa/
├─ README.md
├─ backend/prisma/seed-test.ts
└─ frontend/
   ├─ cypress.config.js
   ├─ cypress/
   │  ├─ e2e/position-details.cy.js
   │  ├─ pages/PositionDetailsPage.js
   │  ├─ support/{commands.js, e2e.js}
   │  └─ test-cases/position-details.md
   └─ src/components/{PositionDetails.js, StageColumn.js, CandidateCard.js}
```

### Resumen de cada archivo

#### `position-details.md` — Casos BDD (Given/When/Then)

Cubre 6 escenarios divididos en dos *features*: **Carga de página** (escenarios 1-3) y **Cambio de fase / Drag & Drop** (escenarios 4-6). Los escenarios apuntan a la posición `id = 1` ("Senior Full-Stack Engineer") con 3 fases y 3 candidatos.

#### Modificaciones a los componentes React

Se añadieron `data-testid` en kebab-case jerárquica:

| Selector                                              | Elemento                          |
| ----------------------------------------------------- | --------------------------------- |
| `position-details-page`                               | Contenedor de la página           |
| `position-details-title`                              | Título `<h2>`                     |
| `position-details-back-button`                        | Botón "Volver"                    |
| `position-details-board`                              | Fila contenedora de columnas      |
| `position-details-stage-column`                       | Cada columna de fase              |
| `position-details-stage-column-title`                 | Header de la columna              |
| `position-details-stage-column-body`                  | Cuerpo droppable                  |
| `position-details-candidate-card`                     | Tarjeta de candidato              |
| `position-details-candidate-card-name`                | Texto del nombre                  |
| `position-details-candidate-card-rating`              | Bullets de rating                 |

Atributos secundarios:
- `data-stage-title`, `data-stage-id` (en columnas)
- `data-candidate-name`, `data-candidate-id`, `data-application-id` (en tarjetas)

#### `seed-test.ts` — Script de reset + seed

```ts
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';

const prisma = new PrismaClient();

(async () => {
    try {
        const tablenames = await prisma.$queryRaw<Array<{ tablename: string }>>`
            SELECT tablename FROM pg_tables
            WHERE schemaname='public' AND tablename != '_prisma_migrations'
        `;
        if (tablenames.length > 0) {
            const tables = tablenames.map((t) => `"public"."${t.tablename}"`).join(', ');
            await prisma.$executeRawUnsafe(
                `TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`
            );
        }
    } finally {
        await prisma.$disconnect();
    }
    execSync('npx ts-node prisma/seed.ts', { stdio: 'inherit' });
})();
```

Se añadiría `"db:reset": "ts-node prisma/seed-test.ts"` a `backend/package.json`.

#### `cypress.config.js`

```js
const { defineConfig } = require('cypress');

module.exports = defineConfig({
    e2e: {
        baseUrl: 'http://localhost:3000',
        env: { apiUrl: 'http://localhost:3010' },
        viewportWidth: 1440,
        viewportHeight: 900,
        video: false,
        defaultCommandTimeout: 8000,
        retries: { runMode: 1, openMode: 0 },
        specPattern: 'cypress/e2e/**/*.cy.{js,jsx,ts,tsx}',
        supportFile: 'cypress/support/e2e.js',
    },
});
```

#### `support/commands.js` — Comandos personalizados

- `rbdDragAndDrop` — simula drag & drop sobre react-beautiful-dnd con el patrón *sloppy click threshold* + multimove + drop. Variable `SLOP = 12px` para superar el umbral interno de rbd.
- `resetDb` — ejecuta `cd ../backend && npm run db:reset` con `cy.exec()`.

#### `PositionDetailsPage.js` — POM

Clase con métodos: `visit()`, `interceptInitialLoad()`, `interceptUpdate()`, `waitForInitialLoad()`, `title()`, `stageColumns()`, `stageColumn(stageTitle)`, `stageColumnTitle()`, `stageColumnId()`, `candidateCard(name)`, `candidateCardsInColumn()`, `dragCandidateToColumn()`.

#### `position-details.cy.js` — Spec con 6 tests

Dos `describe`:
1. **Carga de página** (escenarios 1-3) — título, columnas, tarjetas en su columna correcta.
2. **Cambio de fase (D&D)** (escenarios 4-6) — drag en UI, intercept del PUT, persistencia vía GET.

### Avisos honestos al final del turno

1. **El drag con react-beautiful-dnd es la parte frágil.** El comando `rbdDragAndDrop` aplica el patrón estándar pero rbd depende de `requestAnimationFrame`. Si falla, migrar a `cypress-real-events`.
2. **No pude ejecutar las pruebas yo mismo** (no hay Docker/Postgres/Node corriendo en el ambiente de Claude), están escritas con base en lectura del código.

Pregunta final del turno: ¿reset por `describe` o uno global compartido?

---

## Turno 5 — Usuario

> Genera un archivo markdown para ejecutarlo en claude code. Toda la suite de pruebas debe estar dentro de la carpeta `frontend/cypress/integration/position.spec.js`

---

## Turno 6 — Claude (prompt para Claude Code)

Claude generó `/mnt/user-data/outputs/claude-code-prompt.md`. **Cambios respecto a la entrega anterior:**

- **Una sola suite, un solo archivo.** Toda la lógica vive en `frontend/cypress/integration/position.spec.js`. El POM (`PositionDetailsPage`) se define como una clase al inicio del mismo archivo en lugar de en un módulo separado.
- **Carpeta `integration/` en vez de `e2e/`.** Como pediste el layout legacy (Cypress ≤9), ajusté `cypress.config.js` con `specPattern: 'cypress/integration/**/*.spec.{js,jsx,ts,tsx}'` para que Cypress 12+ siga reconociendo esa carpeta.
- **El BDD doc sigue separado** en `cypress/test-cases/position-details.md` porque es documentación.
- **`support/commands.js` se mantiene aparte** porque define comandos globales (no son tests).

### Estructura del prompt entregado

El archivo `claude-code-prompt.md` contiene 6 tareas:

1. **Tarea 1** — Instalar Cypress (`npm install --save-dev cypress`) y añadir scripts `cy:open` / `cy:run`.
2. **Tarea 2** — Reemplazar el contenido de los 3 componentes React con las versiones que incluyen `data-testid`.
3. **Tarea 3** — Crear `backend/prisma/seed-test.ts` y añadir el script `db:reset` a `backend/package.json`.
4. **Tarea 4** — Configurar Cypress (`cypress.config.js`, `support/e2e.js`, `support/commands.js`).
5. **Tarea 5** — Crear `cypress/test-cases/position-details.md` con los 6 escenarios Given/When/Then.
6. **Tarea 6** — Crear `cypress/integration/position.spec.js` con POM inline + las 2 suites (6 tests).

Más una sección de **Verificación final** con la estructura final esperada y avisos sobre fragilidad del drag con rbd.

### Decisiones de diseño no negociables marcadas en el prompt

1. Endpoint: `PUT /candidates/:id` (plural, lo que el código realmente expone).
2. Selectores: solo `data-testid` en kebab-case jerárquica + atributos `data-*` secundarios.
3. Ambiente: misma BD local, reset con script antes de cada `describe`.
4. Drag: simular con eventos de mouse (no API de teclado).
5. Verificación del PUT: ambas vías (`cy.intercept` + `cy.request('GET',…)`).
6. Toda la suite en un solo archivo, POM inline.

Pregunta final del turno: ¿Claude Code debería también levantar backend + frontend, o asumimos que están corriendo en otras terminales?

---

## Turno 7 — Usuario

> Dame un archivo markdown en donde se expongan todas las interacciones que hemos tenido en este chat

---

## Turno 8 — Usuario (sesión Claude Code)

> Corre el plan del archivo plan.md No asumas nada, preguntame lo que necesites. Antes de avanzar en cada paso, dame un resumen de lo realizado y pídeme mi confirmación para continuar

---

## Turno 9 — Claude (auditoría del estado del repositorio)

Claude leyó `plan.md` y auditó el estado actual del repositorio antes de comenzar. Resultado:

| Tarea | Estado encontrado |
|-------|-------------------|
| T1: Cypress instalado + scripts en package.json | ✅ Ya hecho (cypress presente, scripts `cy:open` y `cy:run` ya existían) |
| T2: `data-testid` en 3 componentes | ❌ Pendiente |
| T3: `backend/prisma/seed-test.ts` + script `db:reset` | ❌ Pendiente |
| T4: `cypress.config.js` + archivos de soporte | ❌ Pendiente |
| T5: `cypress/test-cases/position-details.md` | ❌ Pendiente |
| T6: `cypress/integration/position.spec.js` | ❌ Pendiente |

Claude propuso comenzar por T2 y solicitó confirmación.

---

## Turno 10 — Usuario

> Comienza por T2

---

## Turno 11 — Claude (Tarea 2 — componentes React)

Claude reemplazó el contenido de los 3 componentes añadiendo los `data-testid` en kebab-case jerárquica:

**`PositionDetails.js`** — `data-testid` añadidos:
- `position-details-page` en `<Container>`
- `position-details-back-button` en `<Button>`
- `position-details-title` en `<h2>`
- `position-details-board` en `<Row>`

**`StageColumn.js`** — atributos añadidos en `<Col>`:
- `data-testid="position-details-stage-column"`
- `data-stage-title={stage.title}` · `data-stage-id={stage.id}` · `data-stage-index={index}`
- `data-testid="position-details-stage-column-title"` en `<Card.Header>`
- `data-testid="position-details-stage-column-body"` en `<Card.Body>`

**`CandidateCard.js`** — atributos añadidos en `<Card>`:
- `data-testid="position-details-candidate-card"`
- `data-candidate-id` · `data-candidate-name` · `data-application-id`
- `data-testid="position-details-candidate-card-name"` en `<Card.Title>`
- `data-testid="position-details-candidate-card-rating"` en `<div>`

La lógica de los componentes no fue modificada. Claude pidió confirmación para continuar con T3.

---

## Turno 12 — Usuario

> continuar

---

## Turno 13 — Claude (Tarea 3 — seed-test.ts y script db:reset)

Claude creó `backend/prisma/seed-test.ts`: trunca todas las tablas públicas con `TRUNCATE … RESTART IDENTITY CASCADE` y luego llama a `npx ts-node prisma/seed.ts`.

Añadió al bloque `"scripts"` de `backend/package.json`:
```json
"db:reset": "ts-node prisma/seed-test.ts"
```

Claude pidió confirmación para continuar con T4.

---

## Turno 14 — Usuario

> continuar

---

## Turno 15 — Claude (Tarea 4 — configuración de Cypress)

Claude creó los 3 archivos de configuración en paralelo:

**`frontend/cypress.config.js`** — `baseUrl: localhost:3000`, `env.apiUrl: localhost:3010`, `specPattern: cypress/integration/**/*.spec.{js,jsx,ts,tsx}`, `supportFile: cypress/support/e2e.js`, `video: false`, `retries: { runMode: 1 }`.

**`frontend/cypress/support/e2e.js`** — importa `commands.js` y suprime excepciones no capturadas de react-beautiful-dnd con `Cypress.on('uncaught:exception', () => false)`.

**`frontend/cypress/support/commands.js`** — define dos comandos:
- `rbdDragAndDrop` — simula drag & drop con eventos de mouse (sloppy threshold + multimove + drop sobre `body`).
- `resetDb` — ejecuta `cd ../backend && npm run db:reset` con `cy.exec()` y valida `code === 0`.

Claude pidió confirmación para continuar con T5.

---

## Turno 16 — Usuario

> continuar

---

## Turno 17 — Claude (Tarea 5 — documentación BDD)

Claude creó `frontend/cypress/test-cases/position-details.md` con los 6 escenarios Given/When/Then:

- **Feature 1 — Carga de página**: Escenarios 1 (título), 2 (columnas), 3 (tarjetas en columna correcta).
- **Feature 2 — Cambio de fase (Drag & Drop)**: Escenarios 4 (UI), 5 (PUT con body correcto), 6 (persistencia en GET).

Claude pidió confirmación para continuar con T6.

---

## Turno 18 — Usuario

> continuar

---

## Turno 19 — Claude (Tarea 6 — suite completa position.spec.js)

Claude creó `frontend/cypress/integration/position.spec.js` con:

1. **Clase `PositionDetailsPage` (POM inline)** — métodos: `visit()`, `interceptInitialLoad()`, `interceptUpdate()`, `waitForInitialLoad()`, `title()`, `backButton()`, `board()`, `stageColumns()`, `stageColumn()`, `stageColumnTitle()`, `stageColumnId()`, `candidateCard()`, `candidateCardsInColumn()`, `dragCandidateToColumn()`.

2. **Constantes de datos del seed** — `POSITION_ID = 1`, `POSITION_TITLE`, `STAGES`, `CANDIDATES`.

3. **Suite 1 — Carga de página** (`describe`): escenarios 1, 2, 3 con `before(() => cy.resetDb())` y `beforeEach` con intercepts + `waitForInitialLoad`.

4. **Suite 2 — Drag & Drop** (`describe`): escenarios 4, 5, 6 con reset antes y `interceptUpdate()` en cada `beforeEach`.

Estructura final verificada contra el plan. Claude reportó que todas las tareas estaban completas y preguntó si debía levantar los servidores y correr Cypress.

---

## Turno 20 — Usuario

> run the seed.ts in backend

---

## Turno 21 — Claude (ejecución del seed — corrección de compatibilidad)

Claude verificó que Docker estaba corriendo (`ai4devs-qa-2603_srii-db-1` en estado `Up`). Al ejecutar `npx ts-node prisma/seed.ts` obtuvo error de incompatibilidad:

```
Error: Non-string value passed to ts.resolveTypeReferenceDirective
```

Causa: `ts-node@9` es incompatible con `typescript@4.9.5` en Node 24. Solución: `--transpile-only` omite el type-checking y permite la ejecución.

```bash
npx ts-node --transpile-only prisma/seed.ts  # OK — sin output ni error
```

Verificación de datos seeded:
- Positions: `{id:1, title:"Senior Full-Stack Engineer"}`, `{id:2, title:"Data Scientist"}`
- Candidates: John Doe (1), Jane Smith (2), Carlos García (3)

---

## Turno 22 — Usuario

> si

---

## Turno 23 — Claude (ejecución de Cypress — 3 iteraciones hasta 6/6)

Claude levantó backend (`npm run dev`) y frontend (`BROWSER=none npm start`) en background, esperó a que ambos respondieran en sus puertos y ejecutó `npx cypress run` desde `frontend/`.

### Iteración 1 — fallo en `before all` (ambas suites)

```
CypressError: cy.exec('cd ../backend && npm run db:reset') failed — exit code 1
```

**Causa:** el script `db:reset` llamaba a `ts-node` sin `--transpile-only`, mismo error de compatibilidad del turno anterior.

**Correcciones aplicadas:**
1. `backend/package.json`: `"db:reset": "ts-node --transpile-only prisma/seed-test.ts"`
2. `backend/prisma/seed-test.ts`: el `execSync` interno cambió a `npx ts-node --transpile-only prisma/seed.ts`

### Iteración 2 — 3/6 pasan, 3 fallan (drag & drop)

Escenarios 1, 2 y 3 pasaron. Escenarios 4, 5 y 6 fallaron:

- Escenario 4: la tarjeta no aparecía en `Manager Interview` tras el drag.
- Escenario 5: `expected 2 to equal 3` — el PUT enviaba `currentInterviewStep: 2` (Technical Interview) en vez de `3` (Manager Interview).
- Escenario 6: John Doe seguía en `Technical Interview`.

**Causa raíz:** `cy.get('body').trigger('mousemove', …)` no mueve el cursor virtual; react-beautiful-dnd usa `document.elementsFromPoint()` para detectar el Droppable destino, así que los eventos deben dispararse *directamente sobre el elemento destino*.

**Corrección en `commands.js`:**
- Se eliminó `.its('code').should('eq', 0)` (propiedad inexistente en Cypress 15).
- Se reescribió `rbdDragAndDrop`: `mousemove` y `mouseup` se disparan con `cy.wrap($target).trigger(…)` en vez de en `body`. Se añadió `SLOP = 20` y `cy.wait(50)` entre pasos clave.

### Iteración 3 — 6/6 pasan ✔

```
  6 passing (4s)
  ✔  All specs passed!
```

---

## Turno 24 — Usuario

> en el archivo frontend/prompts/prompts-ALJ.md desde el ## Turno 8 — Claude agrega todas las interacciones que hemos tenido en este chat. Sigue el mismo formato que ya tiene el documento. Al final del documento, agregar un step by step para correr las pruebas

---

## Turno 25 — Claude

Este archivo, actualizado con todos los turnos de la sesión en Claude Code.

---

## Anexo — Resumen de decisiones tomadas en la conversación

| # | Tema                              | Decisión                                                          |
| - | --------------------------------- | ----------------------------------------------------------------- |
| 1 | Endpoint a probar                 | `PUT /candidates/:id` (plural — lo que el código expone)          |
| 2 | Selectores                        | `data-testid` en kebab-case jerárquica (Opción A)                 |
| 3 | Ambiente de testing               | Misma BD local + script de reset (Opción b)                       |
| 4 | Datos de prueba                   | Script `db:reset` que Cypress invoca en `before()`                |
| 5 | Simulación de drag                | Eventos de mouse con `rbdDragAndDrop` (no API de teclado de rbd)  |
| 6 | Verificación del PUT              | `cy.intercept()` + `cy.request('GET',…)` (ambas)                  |
| 7 | Ubicación de la suite             | Todo en `frontend/cypress/integration/position.spec.js` (POM inline) |

## Anexo — Archivos entregados durante la conversación

| Ruta destino                                                    | Origen                                                |
| --------------------------------------------------------------- | ----------------------------------------------------- |
| `frontend/src/components/PositionDetails.js`                    | Modificación — añadir `data-testid`                   |
| `frontend/src/components/StageColumn.js`                        | Modificación — añadir `data-testid`                   |
| `frontend/src/components/CandidateCard.js`                      | Modificación — añadir `data-testid`                   |
| `frontend/cypress.config.js`                                    | Nuevo                                                 |
| `frontend/cypress/support/e2e.js`                               | Nuevo                                                 |
| `frontend/cypress/support/commands.js`                          | Nuevo (`rbdDragAndDrop`, `resetDb`)                   |
| `frontend/cypress/test-cases/position-details.md`               | Nuevo (BDD Given/When/Then)                           |
| `frontend/cypress/integration/position.spec.js`                 | Nuevo (POM inline + 6 tests, todo en un archivo)      |
| `backend/prisma/seed-test.ts`                                   | Nuevo (TRUNCATE + RESTART IDENTITY + seed)            |
| `backend/package.json`                                          | Modificación — añadir script `db:reset`               |
| `frontend/package.json`                                         | Modificación — añadir Cypress + scripts `cy:open/run` |
| `claude-code-prompt.md` (en `/mnt/user-data/outputs/`)          | Prompt único para ejecutar todo en Claude Code        |

---

## Cómo correr las pruebas — Step by Step

### Requisitos previos

- Node.js instalado (≥ 18)
- Docker Desktop corriendo
- Repositorio clonado localmente

---

### Paso 1 — Levantar la base de datos

```bash
# Desde la raíz del repositorio
docker-compose up -d
```

Verifica que el contenedor esté corriendo:

```bash
docker-compose ps
# Debe mostrar: ai4devs-qa-2603_srii-db-1  Up  0.0.0.0:5432->5432/tcp
```

---

### Paso 2 — Instalar dependencias

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

---

### Paso 3 — Generar el cliente Prisma y aplicar migraciones

```bash
cd backend
npx prisma generate
npx prisma migrate dev
```

---

### Paso 4 — Levantar el backend

Abre una terminal dedicada y déjala corriendo:

```bash
cd backend
npm run dev
# Debe mostrar: Server is running on port 3010
```

---

### Paso 5 — Levantar el frontend

Abre otra terminal dedicada y déjala corriendo:

```bash
cd frontend
npm start
# Abre automáticamente http://localhost:3000
# Si no abre el navegador, eso es esperado (BROWSER=none en CI)
```

---

### Paso 6 — Correr las pruebas E2E

Con backend y frontend corriendo, abre una tercera terminal:

```bash
cd frontend

# Opción A — modo headless (CI / reporte en consola)
npx cypress run

# Opción B — modo interactivo (ver el navegador en tiempo real)
npx cypress open
# Selecciona "E2E Testing" → "Electron" → "position.spec.js"
```

El resultado esperado en modo headless:

```
  6 passing (≈4s)
  ✔  All specs passed!
```

---

### Notas importantes

| Tema | Detalle |
|------|---------|
| Reset de BD | Cypress llama `npm run db:reset` automáticamente en el `before()` de cada suite. No hace falta correrlo manualmente antes de los tests. |
| Puerto backend | El backend debe escuchar en `http://localhost:3010`. Si cambias el puerto, actualiza `cypress.config.js` → `env.apiUrl`. |
| Puerto frontend | El frontend debe escuchar en `http://localhost:3000`. Si cambias el puerto, actualiza `cypress.config.js` → `baseUrl`. |
| Compatibilidad ts-node | Los scripts de seed usan `--transpile-only` por incompatibilidad entre `ts-node@9` y `typescript@4.9` en Node ≥ 18. No elimines ese flag. |
| Spec location | La suite vive en `frontend/cypress/integration/position.spec.js`. Cypress la encuentra por `specPattern: 'cypress/integration/**/*.spec.{js,jsx,ts,tsx}'` en `cypress.config.js`. |

---

## Casos de prueba E2E — Página Position Details

Suite: `frontend/cypress/integration/position.spec.js`
Página bajo prueba: `/positions/:id`
Datos: tras `npm run db:reset --prefix backend`, la posición `id = 1` es
**"Senior Full-Stack Engineer"** con tres fases (Initial Screening, Technical
Interview, Manager Interview) y tres candidatos asignados (John Doe y Jane
Smith en Technical Interview, Carlos García en Initial Screening).

### Feature: Carga de la página de Position

#### Escenario 1 — El título de la posición se muestra correctamente
- **Given** el backend corre en `http://localhost:3010` y la BD fue reseteada
- **And** la posición `id = 1` tiene `title = "Senior Full-Stack Engineer"`
- **When** el usuario navega a `/positions/1`
- **And** `GET /positions/1/interviewFlow` y `GET /positions/1/candidates` responden `200`
- **Then** `[data-testid="position-details-title"]` contiene `"Senior Full-Stack Engineer"`

#### Escenario 2 — Se muestra una columna por cada fase
- **Given** el interviewFlow tiene 3 interviewSteps: Initial Screening, Technical Interview, Manager Interview
- **When** el usuario navega a `/positions/1`
- **Then** hay exactamente 3 elementos `[data-testid="position-details-stage-column"]`
- **And** existen columnas con `data-stage-title` igual a cada nombre de fase
- **And** cada `[data-testid="position-details-stage-column-title"]` muestra el nombre correcto

#### Escenario 3 — Las tarjetas están en la columna de su fase actual
- **Given** los candidatos:
  | candidato     | fase actual         |
  |---------------|---------------------|
  | John Doe      | Technical Interview |
  | Jane Smith    | Technical Interview |
  | Carlos García | Initial Screening   |
- **When** el usuario navega a `/positions/1`
- **Then** la columna `Technical Interview` contiene 2 tarjetas con `data-candidate-name` John Doe y Jane Smith
- **And** la columna `Initial Screening` contiene 1 tarjeta con `data-candidate-name="Carlos García"`
- **And** la columna `Manager Interview` no contiene tarjetas

### Feature: Cambio de fase de un candidato (Drag & Drop)

#### Escenario 4 — Mover una tarjeta a otra columna (UI)
- **Given** el usuario está en `/positions/1` con la página cargada
- **And** la tarjeta de John Doe está en `Technical Interview`
- **When** el usuario arrastra la tarjeta de John Doe sobre la columna `Manager Interview`
- **Then** la tarjeta deja de estar en `Technical Interview`
- **And** la tarjeta aparece en `Manager Interview`

#### Escenario 5 — Se dispara PUT /candidates/:id con el body correcto
- **Given** el usuario está en `/positions/1`
- **And** existe un intercept sobre `PUT /candidates/*` con alias `@updateCandidate`
- **When** el usuario arrastra John Doe desde Technical Interview hasta Manager Interview
- **Then** la request `request.method` es `PUT`
- **And** `request.url` matchea `/candidates/\d+$/`
- **And** `request.body.applicationId` es un número
- **And** `request.body.currentInterviewStep` coincide con el `data-stage-id` de la columna Manager Interview
- **And** `response.statusCode` es `200`
- **And** `response.body.message` es `"Candidate stage updated successfully"`

#### Escenario 6 — La fase persiste en el backend
- **Given** se completó el drag de John Doe a Manager Interview
- **When** se hace `GET /positions/1/candidates`
- **Then** la respuesta es `200`
- **And** el candidato `John Doe` tiene `currentInterviewStep` igual a `"Manager Interview"`

---

## Turno 26 — Usuario

> de que sirven los archivos commands.js y e2e.js?

---

## Turno 27 — Claude (explicación de archivos de soporte)

Claude explicó el propósito de cada archivo:

**`commands.js`** — define comandos personalizados que extienden la API de Cypress:
- `rbdDragAndDrop` — simula drag & drop con eventos de mouse sobre react-beautiful-dnd.
- `resetDb` — ejecuta `npm run db:reset` en el backend vía `cy.exec()`, disponible globalmente en todos los specs.

**`e2e.js`** — archivo de soporte que Cypress carga antes de cualquier spec:
- `import './commands'` — registra los comandos personalizados globalmente.
- `Cypress.on('uncaught:exception', () => false)` — suprime errores no capturados de react-beautiful-dnd que Cypress interpretaría como fallos.

---

## Turno 28 — Usuario

> Debemos eliminar esos archivos y llevar el contenido al archivo position.spec.js

---

## Turno 29 — Claude (consolidación en un único archivo)

Claude movió todo el contenido al inicio de `position.spec.js`:

1. Los dos `Cypress.Commands.add` (`rbdDragAndDrop` y `resetDb`) se insertaron al inicio del spec.
2. El handler `Cypress.on('uncaught:exception', () => false)` se añadió a continuación.
3. `cypress.config.js` se actualizó: `supportFile: false`.
4. `cypress/support/commands.js` y `cypress/support/e2e.js` fueron eliminados.

Resultado: 6/6 tests pasando. Toda la suite vive en un único archivo.

---

## Turno 30 — Usuario

> Necesitamos el archivo backend/prisma/seed-test.ts?

---

## Turno 31 — Claude (análisis de seed-test.ts)

Claude explicó que `seed-test.ts` era necesario mientras `db:reset` lo referenciara, pero que podía eliminarse si se reemplazaba el script por `npx prisma migrate reset --force`, que hace el truncado y el seed en un solo comando. Preguntó si realizar el cambio.

---

## Turno 32 — Usuario

> si

---

## Turno 33 — Claude (reemplazo de db:reset con prisma migrate reset)

Claude realizó los cambios:

1. `backend/package.json`: `"db:reset": "npx prisma migrate reset --force"`.
2. `backend/package.json`: añadió bloque `"prisma": { "seed": "ts-node --transpile-only prisma/seed.ts" }` para que Prisma sepa qué seed ejecutar.
3. `backend/prisma/seed-test.ts`: eliminado.

Tests: 6/6 pasando.

---

## Turno 34 — Usuario

> en vez de modificar el package.json, se debe utilizar el seed ya existente, para no agregar nuevos comandos al backend

---

## Turno 35 — Claude (reversión de package.json — llamada directa al seed)

Claude revirtió `backend/package.json` a su estado original (sin `db:reset`, sin `prisma.seed`) y actualizó el comando `resetDb` en `position.spec.js` para llamar directamente sin pasar por scripts del backend:

```js
Cypress.Commands.add('resetDb', () => {
    cy.exec('cd ../backend && npx prisma migrate reset --force --skip-seed', { failOnNonZeroExit: true, timeout: 60000 });
    cy.exec('cd ../backend && npx ts-node --transpile-only prisma/seed.ts', { failOnNonZeroExit: true, timeout: 60000 });
});
```

Tests: 6/6 pasando. `backend/package.json` sin modificaciones.

---

## Turno 36 — Usuario

> revisa los test para ver si siguen funcionando luego de los cambios

---

## Turno 37 — Claude (verificación de tests)

Claude ejecutó `npx cypress run`. Resultado: 6/6 pasando, sin retries, en ~5 segundos. Sin cambios necesarios.

---

## Turno 38 — Usuario

> /code-review medium solo en los test de cypress

---

## Turno 39 — Claude (code review de position.spec.js)

Claude ejecutó un review de 2 fases (finder + verifier) sobre `position.spec.js`. Hallazgos:

### 🔴 CONFIRMED — Severidad alta

**Suite 2: `before()` resetea una vez; Escenarios 5 y 6 prueban un drag no-op** (línea 269)

`before()` en Suite 2 ejecuta `resetDb()` una sola vez antes de todos los tests. Escenario 4 arrastra a John Doe a "Manager Interview" y hace el PUT real al backend (el intercept es passthrough). Cuando Escenario 5 corre, la BD ya tiene a John en Manager Interview — la página lo carga ahí y el drag es una operación sobre la misma columna. El test pasa coincidentemente, pero no verifica un cambio real de fase.

### 🟡 PLAUSIBLE — Severidad media

**`getBoundingClientRect()` puede devolver ceros** (línea 43): si la tarjeta está fuera del viewport, todas las coordenadas son 0 y el drag silenciosamente no hace nada.

### 🔵 Cleanup

**Escenario 3: doble query al mismo DOM** (línea 249): dos llamadas independientes a `candidateCardsInColumn('Technical Interview')` pueden capturar snapshots distintos si hay un re-render entre ellas.

**Hallazgos refutados:** la ordenación `interceptUpdate → visit` no tiene race. Los dos `cy.exec` en `resetDb` son secuenciales por diseño de Cypress. La aserción de string `'Manager Interview'` es correcta (el backend devuelve nombre, no ID).

---

## Turno 40 — Usuario

> Soluciona 1, 2 y 3

---

## Turno 41 — Claude (aplicación de los 3 fixes)

Claude aplicó los tres fixes en `position.spec.js`:

**Fix 1 — `before()` → `beforeEach()` en Suite 2:**
```js
// Antes
describe('...Drag & Drop', () => {
    before(() => { cy.resetDb(); });
    beforeEach(() => { positionPage.interceptInitialLoad... });

// Después
describe('...Drag & Drop', () => {
    beforeEach(() => {
        cy.resetDb();
        positionPage.interceptInitialLoad...
    });
```
Ahora cada test de Suite 2 parte de una BD limpia con el estado del seed.

**Fix 2 — `scrollIntoView()` antes de `getBoundingClientRect()`:**
```js
subject[0].scrollIntoView();
const sourceRect = subject[0].getBoundingClientRect();
```
Garantiza que el elemento esté en el viewport y las coordenadas no sean cero.

**Fix 3 — Query al DOM colapsada en una cadena:**
```js
// Antes: dos queries independientes
positionPage.candidateCardsInColumn('Technical Interview').should('have.length', 2);
positionPage.candidateCardsInColumn('Technical Interview').then(($cards) => { ... });

// Después: una sola query encadenada
positionPage.candidateCardsInColumn('Technical Interview')
    .should('have.length', 2)
    .then(($cards) => { ... });
```

Resultado: 6/6 tests pasando. Los escenarios 5 y 6 ahora tardan ~2s cada uno (vs ~600ms antes) porque cada test resetea la BD y el drag es un cambio real de fase.

---

## Turno 42 — Usuario

> agrega el resto de interacciones al archivo prompts-ALJ.md

---

## Turno 43 — Claude

Este archivo, actualizado con los turnos 26 al 43.