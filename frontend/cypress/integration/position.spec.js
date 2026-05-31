/**
 * Suite E2E — Página Position Details (/positions/:id)
 *
 * Estructura del archivo:
 *   1. Comandos personalizados de Cypress (rbdDragAndDrop, resetDb)
 *   2. Configuración global (uncaught:exception)
 *   3. Clase PositionDetailsPage (POM inline)
 *   4. Constantes con datos esperados (seed)
 *   5. describe "Carga de página"       → escenarios 1, 2, 3
 *   6. describe "Cambio de fase (D&D)"  → escenarios 4, 5, 6
 *
 * Convención de selectores (kebab-case jerárquica):
 *   position-details-page
 *   position-details-title
 *   position-details-back-button
 *   position-details-board
 *   position-details-stage-column           (+ data-stage-title, data-stage-id)
 *   position-details-stage-column-title
 *   position-details-stage-column-body
 *   position-details-candidate-card         (+ data-candidate-name, data-candidate-id)
 *   position-details-candidate-card-name
 *   position-details-candidate-card-rating
 */

// ────────────────────────────────────────────────────────────────────────────
// Comandos personalizados
// ────────────────────────────────────────────────────────────────────────────

/**
 * Simula un drag & drop sobre componentes de react-beautiful-dnd.
 *
 * rbd usa document.elementsFromPoint() para determinar el Droppable destino,
 * por lo que los eventos deben dispararse directamente sobre el elemento
 * destino (no en body) y con las coordenadas correctas. Se añaden waits
 * para dar tiempo al ciclo de eventos de rbd en modo headless.
 */
Cypress.Commands.add(
    'rbdDragAndDrop',
    { prevSubject: 'element' },
    (subject, targetSelector) => {
        const SLOP = 20;

        // Garantiza que el elemento esté en el viewport antes de leer sus coordenadas;
        // getBoundingClientRect devuelve ceros si el elemento está fuera de la vista.
        subject[0].scrollIntoView();

        const sourceRect = subject[0].getBoundingClientRect();
        const startX = Math.floor(sourceRect.left + sourceRect.width / 2);
        const startY = Math.floor(sourceRect.top + sourceRect.height / 2);

        cy.wrap(subject).trigger('mousedown', {
            button: 0,
            clientX: startX,
            clientY: startY,
            force: true,
        });

        cy.wrap(subject).trigger('mousemove', {
            button: 0,
            clientX: startX + SLOP,
            clientY: startY,
            force: true,
        });

        cy.wait(50);

        return cy.get(targetSelector).then(($target) => {
            const targetRect = $target[0].getBoundingClientRect();
            const endX = Math.floor(targetRect.left + targetRect.width / 2);
            const endY = Math.floor(targetRect.top + targetRect.height / 2);

            cy.wrap($target).trigger('mousemove', {
                button: 0,
                clientX: Math.floor((startX + endX) / 2),
                clientY: Math.floor((startY + endY) / 2),
                force: true,
            });

            cy.wait(50);

            cy.wrap($target).trigger('mousemove', {
                button: 0,
                clientX: endX,
                clientY: endY,
                force: true,
            });

            cy.wait(50);

            cy.wrap($target).trigger('mouseup', {
                button: 0,
                clientX: endX,
                clientY: endY,
                force: true,
            });

            return cy.wrap($target);
        });
    }
);

/**
 * Resetea la BD aplicando migraciones y corre el seed existente directamente,
 * sin depender de ningún script adicional en backend/package.json.
 */
Cypress.Commands.add('resetDb', () => {
    cy.exec('cd ../backend && npx prisma migrate reset --force --skip-seed', { failOnNonZeroExit: true, timeout: 60000 });
    cy.exec('cd ../backend && npx ts-node --transpile-only prisma/seed.ts', { failOnNonZeroExit: true, timeout: 60000 });
});

// ────────────────────────────────────────────────────────────────────────────
// Configuración global
// ────────────────────────────────────────────────────────────────────────────

// react-beautiful-dnd a veces dispara warnings inocuos
Cypress.on('uncaught:exception', () => false);

// ────────────────────────────────────────────────────────────────────────────
// Page Object Model (inline)
// ────────────────────────────────────────────────────────────────────────────
class PositionDetailsPage {
    // Navegación
    visit(positionId) {
        cy.visit(`/positions/${positionId}`);
        return this;
    }

    // Intercepts
    interceptInitialLoad(positionId) {
        const api = Cypress.env('apiUrl');
        cy.intercept('GET', `${api}/positions/${positionId}/interviewFlow`).as('getInterviewFlow');
        cy.intercept('GET', `${api}/positions/${positionId}/candidates`).as('getCandidates');
        return this;
    }

    interceptUpdate() {
        const api = Cypress.env('apiUrl');
        cy.intercept('PUT', `${api}/candidates/*`).as('updateCandidate');
        return this;
    }

    waitForInitialLoad() {
        cy.wait(['@getInterviewFlow', '@getCandidates']);
        return this;
    }

    // Elementos raíz
    page() {
        return cy.get('[data-testid="position-details-page"]');
    }

    title() {
        return cy.get('[data-testid="position-details-title"]');
    }

    backButton() {
        return cy.get('[data-testid="position-details-back-button"]');
    }

    board() {
        return cy.get('[data-testid="position-details-board"]');
    }

    // Columnas
    stageColumns() {
        return cy.get('[data-testid="position-details-stage-column"]');
    }

    stageColumn(stageTitle) {
        return cy.get(
            `[data-testid="position-details-stage-column"][data-stage-title="${stageTitle}"]`
        );
    }

    stageColumnTitle(stageTitle) {
        return this.stageColumn(stageTitle).find(
            '[data-testid="position-details-stage-column-title"]'
        );
    }

    stageColumnId(stageTitle) {
        return this.stageColumn(stageTitle)
            .invoke('attr', 'data-stage-id')
            .then((id) => Number(id));
    }

    // Tarjetas
    candidateCard(candidateName) {
        return cy.get(
            `[data-testid="position-details-candidate-card"][data-candidate-name="${candidateName}"]`
        );
    }

    candidateCardsInColumn(stageTitle) {
        return this.stageColumn(stageTitle).find(
            '[data-testid="position-details-candidate-card"]'
        );
    }

    // Acciones
    dragCandidateToColumn(candidateName, targetStageTitle) {
        const targetSelector =
            `[data-testid="position-details-stage-column"][data-stage-title="${targetStageTitle}"] ` +
            `[data-testid="position-details-stage-column-body"]`;
        this.candidateCard(candidateName).rbdDragAndDrop(targetSelector);
        return this;
    }
}

const positionPage = new PositionDetailsPage();

// ────────────────────────────────────────────────────────────────────────────
// Datos esperados (definidos por backend/prisma/seed.ts)
// ────────────────────────────────────────────────────────────────────────────
const POSITION_ID = 1;
const POSITION_TITLE = 'Senior Full-Stack Engineer';
const STAGES = ['Initial Screening', 'Technical Interview', 'Manager Interview'];
const CANDIDATES = {
    JOHN: 'John Doe',
    JANE: 'Jane Smith',
    CARLOS: 'Carlos García',
};

// ────────────────────────────────────────────────────────────────────────────
// Suite 1 — Carga de la página de Position
// ────────────────────────────────────────────────────────────────────────────
describe('Position Details — Carga de página', () => {
    before(() => {
        cy.resetDb();
    });

    beforeEach(() => {
        positionPage
            .interceptInitialLoad(POSITION_ID)
            .visit(POSITION_ID)
            .waitForInitialLoad();
    });

    it('Escenario 1 — muestra el título de la posición', () => {
        positionPage.title().should('have.text', POSITION_TITLE);
    });

    it('Escenario 2 — muestra una columna por cada fase del interview flow', () => {
        positionPage.stageColumns().should('have.length', STAGES.length);

        STAGES.forEach((stageTitle) => {
            positionPage.stageColumn(stageTitle).should('exist');
            positionPage.stageColumnTitle(stageTitle).should('have.text', stageTitle);
        });
    });

    it('Escenario 3 — coloca cada tarjeta en la columna de su fase actual', () => {
        positionPage.candidateCardsInColumn('Technical Interview')
            .should('have.length', 2)
            .then(($cards) => {
                const names = [...$cards].map((c) => c.getAttribute('data-candidate-name'));
                expect(names).to.include.members([CANDIDATES.JOHN, CANDIDATES.JANE]);
            });

        positionPage.candidateCardsInColumn('Initial Screening').should('have.length', 1);
        positionPage
            .candidateCardsInColumn('Initial Screening')
            .first()
            .should('have.attr', 'data-candidate-name', CANDIDATES.CARLOS);

        positionPage.candidateCardsInColumn('Manager Interview').should('have.length', 0);
    });
});

// ────────────────────────────────────────────────────────────────────────────
// Suite 2 — Cambio de fase de un candidato (Drag & Drop)
// ────────────────────────────────────────────────────────────────────────────
describe('Position Details — Cambio de fase (Drag & Drop)', () => {
    beforeEach(() => {
        cy.resetDb();
        positionPage
            .interceptInitialLoad(POSITION_ID)
            .interceptUpdate()
            .visit(POSITION_ID)
            .waitForInitialLoad();
    });

    it('Escenario 4 — mueve la tarjeta de Technical Interview a Manager Interview en la UI', () => {
        positionPage
            .candidateCardsInColumn('Technical Interview')
            .filter(`[data-candidate-name="${CANDIDATES.JOHN}"]`)
            .should('have.length', 1);
        positionPage.candidateCardsInColumn('Manager Interview').should('have.length', 0);

        positionPage.dragCandidateToColumn(CANDIDATES.JOHN, 'Manager Interview');

        positionPage
            .candidateCardsInColumn('Manager Interview')
            .filter(`[data-candidate-name="${CANDIDATES.JOHN}"]`)
            .should('have.length', 1);
        positionPage
            .candidateCardsInColumn('Technical Interview')
            .filter(`[data-candidate-name="${CANDIDATES.JOHN}"]`)
            .should('have.length', 0);
    });

    it('Escenario 5 — dispara PUT /candidates/:id con el body correcto', () => {
        positionPage.stageColumnId('Manager Interview').then((managerStageId) => {
            positionPage.dragCandidateToColumn(CANDIDATES.JOHN, 'Manager Interview');

            cy.wait('@updateCandidate').then(({ request, response }) => {
                expect(request.method).to.eq('PUT');
                expect(request.url).to.match(/\/candidates\/\d+$/);
                expect(request.body).to.have.property('applicationId').that.is.a('number');
                expect(request.body)
                    .to.have.property('currentInterviewStep')
                    .that.equals(managerStageId);
                expect(response.statusCode).to.eq(200);
                expect(response.body).to.have.property(
                    'message',
                    'Candidate stage updated successfully'
                );
            });
        });
    });

    it('Escenario 6 — el cambio persiste: GET /positions/1/candidates devuelve la nueva fase', () => {
        positionPage.dragCandidateToColumn(CANDIDATES.JOHN, 'Manager Interview');
        cy.wait('@updateCandidate').its('response.statusCode').should('eq', 200);

        cy.request(`${Cypress.env('apiUrl')}/positions/${POSITION_ID}/candidates`).then(
            ({ status, body }) => {
                expect(status).to.eq(200);
                const john = body.find((c) => c.fullName === CANDIDATES.JOHN);
                expect(john, 'John Doe debe existir en la posición').to.exist;
                expect(john.currentInterviewStep).to.eq('Manager Interview');
            }
        );
    });
});
