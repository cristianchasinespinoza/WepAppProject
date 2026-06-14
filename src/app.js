const apiBase = "";
const sessionKey = "campo360-session";
const pendingKey = "campo360-pending-submissions";
const panelOrderKey = "campo360-panel-order";
const metricOrderKey = "campo360-metric-order";
const choiceFieldTypes = ["select", "multiselect", "radio", "checklist"];
const matrixFieldTypes = ["matrix_product", "matrix_inventory", "matrix_prices", "matrix_competition", "matrix_custom"];
const jsonFieldTypes = ["multiselect", "checklist", "gps", "gps_map", "coordinates", "photo", "photos", "video", "audio", "signature", "qr", "barcode", ...matrixFieldTypes];

let session = JSON.parse(localStorage.getItem(sessionKey) || "null");
let templates = [];
let submissions = [];
let users = [];
let analyticsLinks = [];
let masterLists = [];
let trainingItems = [];
let sqlTables = [];
let messages = [];
let monitorData = { users: [], recent: [] };
let draftFields = [];
let currentLocation = null;
let pendingSubmissions = loadPendingSubmissions();

const nodes = {
  loginScreen: document.querySelector("#login-screen"),
  loginForm: document.querySelector("#login-form"),
  loginEmail: document.querySelector("#login-email"),
  loginPin: document.querySelector("#login-pin"),
  appShell: document.querySelector("#app-shell"),
  loginHelp: document.querySelector("#login-help"),
  sessionLabel: document.querySelector("#session-label"),
  sidebarToggle: document.querySelector("#sidebar-toggle"),
  sidebarUserName: document.querySelector("#sidebar-user-name"),
  sidebarUserRole: document.querySelector("#sidebar-user-role"),
  sidebarUserEmail: document.querySelector("#sidebar-user-email"),
  connectionStatus: document.querySelector("#connection-status"),
  navItems: document.querySelectorAll(".nav-item"),
  shortcuts: document.querySelectorAll("[data-view-shortcut]"),
  views: document.querySelectorAll(".view"),
  viewTitle: document.querySelector("#view-title"),
  formsCount: document.querySelector("#forms-count"),
  recordsCount: document.querySelector("#records-count"),
  usersCount: document.querySelector("#users-count"),
  todayCount: document.querySelector("#today-count"),
  recentRecords: document.querySelector("#recent-records"),
  opsSummary: document.querySelector("#ops-summary"),
  formsLibrary: document.querySelector("#forms-library"),
  formsLibraryCount: document.querySelector("#forms-library-count"),
  builder: document.querySelector("#form-builder"),
  templateId: document.querySelector("#template-id"),
  templateName: document.querySelector("#template-name"),
  templateDescription: document.querySelector("#template-description"),
  fieldLabel: document.querySelector("#field-label"),
  fieldType: document.querySelector("#field-type"),
  fieldOptions: document.querySelector("#field-options"),
  fieldCondition: document.querySelector("#field-condition"),
  fieldRequired: document.querySelector("#field-required"),
  optionsRow: document.querySelector("#options-row"),
  addField: document.querySelector("#add-field"),
  builderFields: document.querySelector("#builder-fields"),
  resetBuilder: document.querySelector("#reset-form-builder"),
  captureTemplate: document.querySelector("#capture-template"),
  captureTitle: document.querySelector("#capture-form-title"),
  captureForm: document.querySelector("#capture-form"),
  locationPill: document.querySelector("#location-pill"),
  locationBox: document.querySelector("#location-box"),
  syncLocation: document.querySelector("#sync-location"),
  syncPending: document.querySelector("#sync-pending"),
  clearPending: document.querySelector("#clear-pending"),
  recordsList: document.querySelector("#records-list"),
  refreshRecords: document.querySelector("#refresh-records"),
  refreshMonitor: document.querySelector("#refresh-monitor"),
  monitorRecords: document.querySelector("#monitor-records"),
  userMap: document.querySelector("#user-map"),
  userForm: document.querySelector("#user-form"),
  userId: document.querySelector("#user-id"),
  userName: document.querySelector("#user-name"),
  userEmail: document.querySelector("#user-email"),
  userRole: document.querySelector("#user-role"),
  userPin: document.querySelector("#user-pin"),
  userActive: document.querySelector("#user-active"),
  usersList: document.querySelector("#users-list"),
  usersLibraryCount: document.querySelector("#users-library-count"),
  analyticsForm: document.querySelector("#analytics-form"),
  analyticsId: document.querySelector("#analytics-id"),
  analyticsTitle: document.querySelector("#analytics-title"),
  analyticsDescription: document.querySelector("#analytics-description"),
  analyticsUrl: document.querySelector("#analytics-url"),
  analyticsAudience: document.querySelector("#analytics-audience"),
  analyticsActive: document.querySelector("#analytics-active"),
  analyticsList: document.querySelector("#analytics-list"),
  masterForm: document.querySelector("#master-form"),
  masterId: document.querySelector("#master-id"),
  masterName: document.querySelector("#master-name"),
  masterDescription: document.querySelector("#master-description"),
  masterItems: document.querySelector("#master-items"),
  mastersList: document.querySelector("#masters-list"),
  trainingForm: document.querySelector("#training-form"),
  trainingId: document.querySelector("#training-id"),
  trainingTitle: document.querySelector("#training-title"),
  trainingCategory: document.querySelector("#training-category"),
  trainingDescription: document.querySelector("#training-description"),
  trainingFile: document.querySelector("#training-file"),
  trainingUrl: document.querySelector("#training-url"),
  trainingRequired: document.querySelector("#training-required"),
  trainingActive: document.querySelector("#training-active"),
  trainingCount: document.querySelector("#training-count"),
  trainingList: document.querySelector("#training-list"),
  sqlTableForm: document.querySelector("#sql-table-form"),
  sqlTableName: document.querySelector("#sql-table-name"),
  sqlTableColumns: document.querySelector("#sql-table-columns"),
  sqlTablesList: document.querySelector("#sql-tables-list"),
  refreshSqlTables: document.querySelector("#refresh-sql-tables"),
  brandingForm: document.querySelector("#branding-form"),
  brandClientName: document.querySelector("#brand-client-name"),
  brandLogoUrl: document.querySelector("#brand-logo-url"),
  brandPrimaryColor: document.querySelector("#brand-primary-color"),
  brandWelcomeText: document.querySelector("#brand-welcome-text"),
  messageForm: document.querySelector("#message-form"),
  messageId: document.querySelector("#message-id"),
  messageSubject: document.querySelector("#message-subject"),
  messageBody: document.querySelector("#message-body"),
  messagesList: document.querySelector("#messages-list"),
  refreshMessages: document.querySelector("#refresh-messages"),
  exportData: document.querySelector("#export-data"),
  logoutButton: document.querySelector("#logout-button"),
  permissionInputs: document.querySelectorAll("[data-user-permission]"),
  metricsGrid: document.querySelector("#metrics-grid"),
  dashboardPanels: document.querySelector("#dashboard-panels"),
  confirmDialog: document.querySelector("#confirm-dialog"),
  confirmTitle: document.querySelector("#confirm-title"),
  confirmMessage: document.querySelector("#confirm-message"),
  confirmCancel: document.querySelector("#confirm-cancel"),
  confirmAccept: document.querySelector("#confirm-accept"),
  toast: document.querySelector("#toast")
};

boot();

async function boot() {
  bindEvents();
  restorePanelOrder(nodes.metricsGrid, metricOrderKey);
  restorePanelOrder(nodes.dashboardPanels, panelOrderKey);
  initDraggablePanels(nodes.metricsGrid, metricOrderKey);
  initDraggablePanels(nodes.dashboardPanels, panelOrderKey);
  updateOptionsRow();
  try {
    await refreshBranding();
  } catch {
    // Branding is optional when the API is not available yet.
  }

  if (session?.user && session?.token) {
    showApp();
    try {
      await refreshAll();
    } catch {
      logout("Sesion vencida. Ingresa nuevamente.");
    }
  } else {
    logout();
  }
}

function bindEvents() {
  nodes.loginForm.addEventListener("submit", login);
  nodes.sidebarToggle.addEventListener("click", toggleSidebar);
  nodes.navItems.forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
  nodes.shortcuts.forEach((button) => button.addEventListener("click", () => setView(button.dataset.viewShortcut)));
  nodes.addField.addEventListener("click", addDraftField);
  nodes.builder.addEventListener("submit", saveTemplate);
  nodes.resetBuilder.addEventListener("click", resetBuilder);
  nodes.captureTemplate.addEventListener("change", renderCaptureForm);
  nodes.captureForm.addEventListener("submit", saveSubmission);
  nodes.captureForm.addEventListener("click", handleMatrixAction);
  nodes.captureForm.addEventListener("input", refreshConditionalFields);
  nodes.captureForm.addEventListener("change", refreshConditionalFields);
  nodes.refreshRecords.addEventListener("click", refreshSubmissions);
  nodes.refreshMonitor.addEventListener("click", refreshMonitor);
  nodes.userForm.addEventListener("submit", saveUser);
  nodes.analyticsForm.addEventListener("submit", saveAnalytics);
  nodes.masterForm.addEventListener("submit", saveMaster);
  nodes.trainingForm.addEventListener("submit", saveTraining);
  nodes.brandingForm.addEventListener("submit", saveBranding);
  nodes.messageForm.addEventListener("submit", saveMessage);
  nodes.refreshMessages.addEventListener("click", refreshMessages);
  nodes.syncLocation.addEventListener("click", captureLocation);
  nodes.syncPending.addEventListener("click", async () => {
    setButtonLoading(nodes.syncPending, true);
    try {
      await syncPendingSubmissions();
      await refreshSubmissions();
    } finally {
      setButtonLoading(nodes.syncPending, false);
    }
  });
  nodes.clearPending.addEventListener("click", clearPendingSubmissions);
  nodes.logoutButton.addEventListener("click", () => logout("Sesion cerrada."));
  nodes.sqlTableForm.addEventListener("submit", saveSqlTable);
  nodes.refreshSqlTables.addEventListener("click", refreshSqlTables);
  nodes.exportData.addEventListener("click", exportData);
  nodes.userRole.addEventListener("change", () => setPermissionForm(defaultPermissions(nodes.userRole.value)));
  nodes.fieldType.addEventListener("change", updateOptionsRow);
}

async function login(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  try {
    setButtonLoading(submitButton, true);
    const user = await api("/api/login", {
      method: "POST",
      body: {
        email: nodes.loginEmail.value.trim(),
        pin: nodes.loginPin.value.trim()
      }
    });
    session = user;
    localStorage.setItem(sessionKey, JSON.stringify(session));
    showApp();
    await refreshAll();
    showToast("Sesion iniciada correctamente.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo iniciar sesion.", "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

function showApp() {
  nodes.loginScreen.classList.add("is-hidden");
  nodes.appShell.classList.remove("is-hidden");
  nodes.sessionLabel.textContent = `${session.user.fullName} - ${roleLabel(session.user.role)}`;
  nodes.sidebarUserName.textContent = session.user.fullName;
  nodes.sidebarUserRole.textContent = roleLabel(session.user.role);
  nodes.sidebarUserEmail.textContent = session.user.email;
  applyAccess();
  updatePendingState();
}

function logout(message) {
  session = null;
  localStorage.removeItem(sessionKey);
  nodes.appShell.classList.add("is-hidden");
  nodes.loginScreen.classList.remove("is-hidden");
  if (message) showToast(message, "info");
}

async function refreshAll() {
  await syncPendingSubmissions({ silent: true });
  await Promise.all([refreshBranding(), refreshDashboard(), refreshTemplates(), refreshSubmissions(), refreshUsers(), refreshMonitor(), refreshAnalytics(), refreshMasters(), refreshTraining(), refreshSqlTables(), refreshMessages()]);
  nodes.connectionStatus.textContent = "Conectado a SQLite";
}

async function refreshDashboard() {
  const data = await api("/api/dashboard");
  nodes.formsCount.textContent = data.forms;
  nodes.recordsCount.textContent = data.records;
  nodes.usersCount.textContent = data.users;
  nodes.todayCount.textContent = data.today;
  renderOps(data);
}

async function refreshTemplates() {
  templates = await api("/api/templates");
  renderTemplateLists();
  renderCaptureTemplateSelector();
  renderCaptureForm();
}

async function refreshSubmissions() {
  const saved = await api("/api/submissions");
  submissions = [...pendingSubmissionCards(), ...saved];
  renderRecords();
  await refreshDashboard();
}

async function refreshUsers() {
  users = await api("/api/users");
  renderUsers();
}

async function refreshMonitor() {
  monitorData = await api("/api/monitor");
  renderMonitor();
}

async function refreshBranding() {
  const data = await api("/api/branding");
  nodes.brandClientName.value = data.clientName || "";
  nodes.brandLogoUrl.value = data.logoUrl || "";
  nodes.brandPrimaryColor.value = data.primaryColor || "#1d4ed8";
  nodes.brandWelcomeText.value = data.welcomeText || "";
  document.documentElement.style.setProperty("--primary", data.primaryColor || "#1d4ed8");
  document.querySelectorAll(".brand strong").forEach((node) => {
    node.textContent = data.clientName || "Campo360";
  });
  document.querySelectorAll(".brand-mark").forEach((node) => {
    node.innerHTML = data.logoUrl ? `<img src="${escapeHtml(data.logoUrl)}" alt="" />` : "C";
  });
  nodes.loginHelp.textContent = data.welcomeText || "Usuario inicial: admin@campo360.local / PIN 1234";
}

async function refreshAnalytics() {
  if (!hasAccess("analytics")) return;
  analyticsLinks = await api("/api/analytics");
  renderAnalytics();
}

async function refreshMasters() {
  if (!hasAccess("masters")) return;
  masterLists = await api("/api/masters");
  renderMasters();
}

async function refreshTraining() {
  if (!hasAccess("training")) return;
  trainingItems = await api("/api/training");
  renderTraining();
}

async function refreshSqlTables() {
  if (!hasAccess("settings")) return;
  sqlTables = await api("/api/sql/tables");
  renderSqlTables();
}

async function refreshMessages() {
  if (!hasAccess("chat")) return;
  messages = await api("/api/messages");
  renderMessages();
}

function setView(viewName) {
  if (!hasAccess(viewName)) {
    showToast("No tienes acceso a este modulo.", "error");
    return;
  }
  nodes.views.forEach((view) => view.classList.toggle("active", view.id === `${viewName}-view`));
  nodes.navItems.forEach((item) => {
    const active = item.dataset.view === viewName;
    item.classList.toggle("active", active);
    item.setAttribute("aria-current", active ? "page" : "false");
  });
  nodes.viewTitle.textContent = {
    dashboard: "Panel",
    capture: "Relevar",
    records: "Registros",
    forms: "Formularios",
    monitor: "Monitor",
    users: "Usuarios",
    analytics: "Analisis",
    masters: "Maestros",
    training: "Capacitacion",
    sql: "Tablas SQL",
    branding: "Cliente",
    chat: "Mensajes",
    settings: "Ajustes"
  }[viewName];
}

function renderOps(data) {
  nodes.opsSummary.innerHTML = `
    <div class="ops-item"><strong>${data.fields}</strong><span>Campos configurados</span></div>
    <div class="ops-item"><strong>${data.today}</strong><span>Relevos cargados hoy</span></div>
    <div class="ops-item"><strong>${users.filter((user) => user.lastSeenAt).length}</strong><span>Usuarios con actividad</span></div>
  `;
}

function renderTemplateLists() {
  nodes.formsLibraryCount.textContent = `${templates.length} creados`;
  nodes.formsLibrary.innerHTML = templates.length ? templates.map(templateCard).join("") : emptyState("No hay formularios creados.");

  document.querySelectorAll("[data-edit-template]").forEach((button) => {
    button.addEventListener("click", () => editTemplate(button.dataset.editTemplate));
  });
  document.querySelectorAll("[data-delete-template]").forEach((button) => {
    button.addEventListener("click", () => deleteTemplate(button.dataset.deleteTemplate));
  });
  document.querySelectorAll("[data-use-template]").forEach((button) => {
    button.addEventListener("click", () => {
      nodes.captureTemplate.value = button.dataset.useTemplate;
      setView("capture");
      renderCaptureForm();
    });
  });
}

function templateCard(template) {
  return `
    <article class="item-card">
      <header>
        <div>
          <h3>${escapeHtml(template.name)}</h3>
          <p>${escapeHtml(template.description || "Sin descripcion")}</p>
        </div>
        <span class="status-pill">${template.fields.length} campos</span>
      </header>
      <div class="item-actions">
        <button class="ghost-button small" data-edit-template="${template.id}" type="button">Editar</button>
        <button class="secondary-button small" data-use-template="${template.id}" type="button">Relevar</button>
        <button class="danger-button" data-delete-template="${template.id}" type="button">Archivar</button>
      </div>
    </article>
  `;
}

function renderBuilderFields() {
  if (!draftFields.length) {
    nodes.builderFields.innerHTML = emptyState("Agrega campos para construir el formulario.");
    return;
  }

  nodes.builderFields.innerHTML = draftFields.map((field) => `
    <div class="field-chip">
      <div>
        <strong>${escapeHtml(field.label)}</strong>
        <span>${fieldTypeLabel(field.type)}${field.required ? " - obligatorio" : ""}${field.condition ? ` - si ${escapeHtml(field.condition)}` : ""}</span>
      </div>
      <button class="danger-button" data-remove-field="${field.id}" type="button">Quitar</button>
    </div>
  `).join("");

  document.querySelectorAll("[data-remove-field]").forEach((button) => {
    button.addEventListener("click", () => {
      draftFields = draftFields.filter((field) => field.id !== button.dataset.removeField);
      renderBuilderFields();
    });
  });
}

function renderCaptureTemplateSelector() {
  const selectedTemplateId = nodes.captureTemplate.value || templates[0]?.id || "";
  nodes.captureTemplate.innerHTML = templates.map((template) => `<option value="${template.id}">${escapeHtml(template.name)}</option>`).join("");
  if (templates.some((template) => template.id === selectedTemplateId)) nodes.captureTemplate.value = selectedTemplateId;
}

function renderCaptureForm() {
  const template = currentTemplate();
  if (!template) {
    nodes.captureTitle.textContent = "Relevo";
    nodes.captureForm.innerHTML = emptyState("Primero crea un formulario.");
    return;
  }

  nodes.captureTitle.textContent = template.name;
  nodes.captureForm.innerHTML = `
    ${template.fields.map(renderCaptureField).join("")}
    <button class="primary-button full" type="submit">Guardar relevo</button>
  `;
  refreshConditionalFields();
}

function renderCaptureField(field) {
  const required = field.required ? "required" : "";
  const name = `field-${field.id}`;
  const label = `${escapeHtml(field.label)}${field.required ? " *" : ""}`;
  const condition = field.condition ? ` data-condition="${escapeHtml(field.condition)}"` : "";
  const wrap = (content) => `<div class="dynamic-field" data-field-id="${field.id}" data-field-key="${escapeHtml(field.fieldKey || "")}" data-field-type="${field.type}"${condition}>${content}</div>`;

  if (field.type === "textarea") return wrap(`<label>${label}<textarea name="${name}" rows="4" ${required}></textarea></label>`);
  if (field.type === "select") {
    return wrap(`
      <label>${label}
        <select name="${name}" ${required}>
          <option value="">Seleccionar</option>
          ${fieldOptionsList(field).map((option) => `<option value="${escapeHtml(option)}">${escapeHtml(option)}</option>`).join("")}
        </select>
      </label>
    `);
  }
  if (field.type === "multiselect" || field.type === "checklist") {
    return wrap(`
      <fieldset class="choice-group">
        <legend>${label}</legend>
        ${fieldOptionsList(field).map((option) => `
          <label class="check-row"><input name="${name}" type="checkbox" value="${escapeHtml(option)}" />${escapeHtml(option)}</label>
        `).join("")}
      </fieldset>
    `);
  }
  if (field.type === "radio") {
    return wrap(`
      <fieldset class="choice-group">
        <legend>${label}</legend>
        ${fieldOptionsList(field).map((option) => `
          <label class="check-row"><input name="${name}" type="radio" value="${escapeHtml(option)}" ${required} />${escapeHtml(option)}</label>
        `).join("")}
      </fieldset>
    `);
  }
  if (field.type === "checkbox") return wrap(`<label class="check-row"><input name="${name}" type="checkbox" />${label}</label>`);
  if (field.type === "phone") return wrap(`<label>${label}<input name="${name}" type="tel" ${required} /></label>`);
  if (field.type === "currency") return wrap(`<label>${label}<input name="${name}" type="number" step="0.01" inputmode="decimal" ${required} /></label>`);
  if (field.type === "percentage") return wrap(`<label>${label}<input name="${name}" type="number" step="0.01" min="0" max="100" inputmode="decimal" ${required} /></label>`);
  if (["photo", "photos", "video", "audio"].includes(field.type)) {
    const accept = field.type === "video" ? "video/*" : field.type === "audio" ? "audio/*" : "image/*";
    const multiple = field.type === "photos" ? "multiple" : "";
    return wrap(`<label>${label}<input name="${name}" type="file" accept="${accept}" ${multiple} ${required} /></label>`);
  }
  if (field.type === "signature") return wrap(`<label>${label}<textarea name="${name}" rows="3" placeholder="Nombre, documento o confirmacion de firma" ${required}></textarea></label>`);
  if (field.type === "qr" || field.type === "barcode") return wrap(`<label>${label}<input name="${name}" type="text" placeholder="Escanea o escribe el codigo" ${required} /></label>`);
  if (["gps", "gps_map", "coordinates"].includes(field.type)) {
    const value = currentLocation ? `${currentLocation.latitude}, ${currentLocation.longitude}` : "";
    return wrap(`<label>${label}<input name="${name}" type="text" value="${escapeHtml(value)}" placeholder="Usa GPS activo o escribe coordenadas" ${required} /></label>`);
  }
  if (matrixFieldTypes.includes(field.type)) return wrap(renderMatrixField(field, name, label));
  return wrap(`<label>${label}<input name="${name}" type="${field.type}" ${required} /></label>`);
}

function renderMatrixField(field, name, label) {
  const columns = matrixColumns(field);
  return `
    <div class="matrix-field" data-matrix-name="${name}" data-columns="${escapeHtml(JSON.stringify(columns))}">
      <div class="matrix-heading">
        <strong>${label}</strong>
        <button class="ghost-button small" data-add-matrix-row="${name}" type="button">Agregar fila</button>
      </div>
      <div class="matrix-table">
        <div class="matrix-row matrix-header" style="--matrix-columns: ${columns.length}">
          ${columns.map((column) => `<span>${escapeHtml(column)}</span>`).join("")}
          <span>Accion</span>
        </div>
        ${matrixRow(name, columns)}
      </div>
    </div>
  `;
}

function matrixRow(name, columns) {
  return `
    <div class="matrix-row" data-matrix-row style="--matrix-columns: ${columns.length}">
      ${columns.map((column) => `<input data-matrix-column="${escapeHtml(column)}" name="${name}-${slugify(column)}" type="${matrixInputType(column)}" placeholder="${escapeHtml(column)}" />`).join("")}
      <button class="danger-button small" data-remove-matrix-row type="button">Eliminar</button>
    </div>
  `;
}

function matrixColumns(field) {
  const configured = fieldOptionsList(field);
  if (configured.length) return configured;
  return {
    matrix_product: ["Producto", "Marca", "Precio", "Stock", "Observacion"],
    matrix_inventory: ["Producto", "Stock Inicial", "Ingreso", "Venta", "Stock Final"],
    matrix_prices: ["Producto", "Precio Anterior", "Precio Actual", "Competencia"],
    matrix_competition: ["Marca", "Producto", "Precio", "Promocion", "Observaciones"],
    matrix_custom: ["Codigo", "Descripcion", "Cantidad", "Precio", "Total"]
  }[field.type] || ["Descripcion", "Cantidad", "Observacion"];
}

function matrixInputType(column) {
  return /precio|stock|cantidad|ingreso|venta|total|porcentaje/i.test(column) ? "number" : "text";
}

function handleMatrixAction(event) {
  const addButton = event.target.closest("[data-add-matrix-row]");
  if (addButton) {
    const matrix = addButton.closest(".matrix-field");
    const table = matrix.querySelector(".matrix-table");
    const columns = JSON.parse(matrix.dataset.columns || "[]");
    table.insertAdjacentHTML("beforeend", matrixRow(addButton.dataset.addMatrixRow, columns));
    return;
  }

  const removeButton = event.target.closest("[data-remove-matrix-row]");
  if (removeButton) {
    const rows = removeButton.closest(".matrix-table").querySelectorAll("[data-matrix-row]");
    if (rows.length > 1) removeButton.closest("[data-matrix-row]").remove();
  }
}

function renderRecords() {
  nodes.recordsList.innerHTML = recordCards(submissions);
  nodes.recentRecords.innerHTML = recordCards(submissions.slice(0, 5), true);
}

function recordCards(records, compact = false) {
  if (!records.length) return emptyState("Todavia no hay registros guardados.");

  return records.map((record) => {
    const values = Object.entries(record.values || {})
      .map(([label, value]) => `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(formatValue(value))}</strong></div>`)
      .join("");
    const maps = record.latitude && record.longitude
      ? `<a class="text-link" href="https://www.google.com/maps?q=${record.latitude},${record.longitude}" target="_blank" rel="noreferrer">Ver ubicacion</a>`
      : "";
    const pending = record.isPending ? `<span class="status-pill">Pendiente</span>` : "";

    return `
      <article class="item-card">
        <header>
          <div>
            <h3>${escapeHtml(record.templateName || "Formulario")}</h3>
            <p>${formatDate(record.submittedAt)} - ${escapeHtml(record.submittedBy || "Sin usuario")}</p>
          </div>
          ${pending || maps}
        </header>
        ${compact ? "" : `<div class="record-values">${values}</div>`}
      </article>
    `;
  }).join("");
}

function renderUsers() {
  nodes.usersLibraryCount.textContent = `${users.length} usuarios`;
  nodes.usersList.innerHTML = users.length ? users.map((user) => `
    <article class="item-card">
      <header>
        <div>
          <h3>${escapeHtml(user.fullName)}</h3>
          <p>${escapeHtml(user.email)} - ${roleLabel(user.role)}</p>
          <p>${permissionSummary(user.permissions)}</p>
        </div>
        <span class="status-pill">${user.isActive ? "Activo" : "Inactivo"}</span>
      </header>
      <div class="item-actions">
        <button class="ghost-button small" data-edit-user="${user.id}" type="button">Editar</button>
      </div>
    </article>
  `).join("") : emptyState("No hay usuarios.");

  document.querySelectorAll("[data-edit-user]").forEach((button) => {
    button.addEventListener("click", () => editUser(button.dataset.editUser));
  });
}

function renderMonitor() {
  nodes.userMap.innerHTML = monitorData.users.length ? monitorData.users.map((user) => {
    const hasLocation = user.latitude && user.longitude;
    return `
      <article class="map-row">
        <div>
          <strong>${escapeHtml(user.fullName)}</strong>
          <span>${roleLabel(user.role)} - ${user.lastSeenAt ? formatDate(user.lastSeenAt) : "Sin actividad"}</span>
        </div>
        ${hasLocation ? `<a class="ghost-button small" href="https://www.google.com/maps?q=${user.latitude},${user.longitude}" target="_blank" rel="noreferrer">Mapa</a>` : `<span class="muted">Sin GPS</span>`}
      </article>
    `;
  }).join("") : emptyState("No hay usuarios activos.");
  nodes.monitorRecords.innerHTML = monitorData.recent.length ? monitorData.recent.map((record) => `
    <article class="item-card">
      <h3>${escapeHtml(record.templateName)}</h3>
      <p>${formatDate(record.submittedAt)} - ${escapeHtml(record.submittedBy || "Sin usuario")}</p>
    </article>
  `).join("") : emptyState("Sin actividad reciente.");
}

function renderAnalytics() {
  nodes.analyticsList.innerHTML = analyticsLinks.length ? analyticsLinks.map((item) => `
    <article class="item-card">
      <header>
        <div>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.description || "Sin descripcion")} - ${item.audience === "client" ? "Cliente" : "Interno"}</p>
        </div>
        <span class="status-pill">${item.isActive ? "Activo" : "Inactivo"}</span>
      </header>
      <div class="item-actions">
        <a class="ghost-button small" href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer">Abrir dashboard</a>
        <button class="ghost-button small" data-edit-analytics="${item.id}" type="button">Editar</button>
      </div>
    </article>
  `).join("") : emptyState("No hay dashboards cargados.");
  document.querySelectorAll("[data-edit-analytics]").forEach((button) => {
    button.addEventListener("click", () => editAnalytics(button.dataset.editAnalytics));
  });
}

function renderMasters() {
  nodes.mastersList.innerHTML = masterLists.length ? masterLists.map((list) => `
    <article class="item-card">
      <header>
        <div>
          <h3>${escapeHtml(list.name)}</h3>
          <p>${escapeHtml(list.description || "Sin descripcion")} - ${list.items.length} items</p>
        </div>
        <span class="status-pill">${list.isActive ? "Activo" : "Inactivo"}</span>
      </header>
      <div class="record-values">
        ${list.items.slice(0, 8).map((item) => `<div><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(item.value)}</strong></div>`).join("")}
      </div>
      <div class="item-actions">
        <button class="ghost-button small" data-edit-master="${list.id}" type="button">Editar</button>
      </div>
    </article>
  `).join("") : emptyState("No hay listas maestras.");
  document.querySelectorAll("[data-edit-master]").forEach((button) => {
    button.addEventListener("click", () => editMaster(button.dataset.editMaster));
  });
}

function renderTraining() {
  nodes.trainingCount.textContent = `${trainingItems.length} materiales`;
  nodes.trainingList.innerHTML = trainingItems.length ? trainingItems.map((item) => {
    const completed = Boolean(item.completedAt);
    const fileAction = item.hasFile ? `<button class="ghost-button small" data-download-training="${item.id}" type="button">Abrir archivo</button>` : "";
    const linkAction = item.url ? `<a class="ghost-button small" href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer">Abrir link</a>` : "";
    const completeAction = item.requiresAck && !completed
      ? `<button class="secondary-button small" data-complete-training="${item.id}" type="button">Marcar visto</button>`
      : "";
    return `
      <article class="item-card">
        <header>
          <div>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.category || "General")} - ${escapeHtml(item.fileName || "Sin archivo")}</p>
          </div>
          <span class="status-pill">${completed ? "Completado" : item.requiresAck ? "Pendiente" : item.isActive ? "Activo" : "Inactivo"}</span>
        </header>
        <p>${escapeHtml(item.description || "Sin descripcion")}</p>
        <div class="record-values">
          <div><span>Cargado por</span><strong>${escapeHtml(item.createdByName || "Sistema")}</strong></div>
          <div><span>Fecha</span><strong>${formatDate(item.createdAt)}</strong></div>
        </div>
        <div class="item-actions">
          ${fileAction}
          ${linkAction}
          ${completeAction}
          ${hasAccess("training_manage") ? `<button class="ghost-button small" data-edit-training="${item.id}" type="button">Editar</button>` : ""}
        </div>
      </article>
    `;
  }).join("") : emptyState("No hay materiales de capacitacion.");

  document.querySelectorAll("[data-edit-training]").forEach((button) => {
    button.addEventListener("click", () => editTraining(button.dataset.editTraining));
  });
  document.querySelectorAll("[data-complete-training]").forEach((button) => {
    button.addEventListener("click", () => completeTraining(button.dataset.completeTraining));
  });
  document.querySelectorAll("[data-download-training]").forEach((button) => {
    button.addEventListener("click", () => downloadTrainingFile(button.dataset.downloadTraining));
  });
}

function renderSqlTables() {
  nodes.sqlTablesList.innerHTML = sqlTables.length ? sqlTables.map((table) => `
    <article class="item-card">
      <header>
        <div>
          <h3>${escapeHtml(table.name)}</h3>
          <p>${table.kind === "form" ? "Tabla generada por formulario" : "Tabla del sistema o personalizada"}</p>
        </div>
        <span class="status-pill">${table.columns} columnas</span>
      </header>
      <div class="record-values">
        <div><span>Registros</span><strong>${table.rows}</strong></div>
        <div><span>Origen</span><strong>${escapeHtml(table.kind)}</strong></div>
      </div>
    </article>
  `).join("") : emptyState("No hay tablas para mostrar.");
}

function renderMessages() {
  nodes.messagesList.innerHTML = messages.length ? messages.map((message) => `
    <article class="item-card">
      <header>
        <div>
          <h3>${escapeHtml(message.subject)}</h3>
          <p>${escapeHtml(message.senderName)} - ${formatDate(message.createdAt)}</p>
        </div>
        <span class="status-pill">${message.status}</span>
      </header>
      <p>${escapeHtml(message.message)}</p>
      ${message.adminNote ? `<div class="location-box">Respuesta: ${escapeHtml(message.adminNote)}</div>` : ""}
      ${session.user.role !== "operator" ? `<div class="item-actions"><button class="ghost-button small" data-reply-message="${message.id}" type="button">Responder</button></div>` : ""}
    </article>
  `).join("") : emptyState("No hay mensajes.");
  document.querySelectorAll("[data-reply-message]").forEach((button) => {
    button.addEventListener("click", () => replyMessage(button.dataset.replyMessage));
  });
}

async function saveAnalytics(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  try {
    setButtonLoading(submitButton, true);
    await api("/api/analytics", {
      method: "POST",
      body: {
        id: nodes.analyticsId.value || undefined,
        title: nodes.analyticsTitle.value.trim(),
        description: nodes.analyticsDescription.value.trim(),
        url: nodes.analyticsUrl.value.trim(),
        audience: nodes.analyticsAudience.value,
        isActive: nodes.analyticsActive.checked
      }
    });
    nodes.analyticsForm.reset();
    nodes.analyticsActive.checked = true;
    nodes.analyticsId.value = "";
    await refreshAnalytics();
    showToast("Dashboard guardado correctamente.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo guardar el dashboard.", "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

function editAnalytics(id) {
  const item = analyticsLinks.find((link) => link.id === id);
  if (!item) return;
  nodes.analyticsId.value = item.id;
  nodes.analyticsTitle.value = item.title;
  nodes.analyticsDescription.value = item.description || "";
  nodes.analyticsUrl.value = item.url;
  nodes.analyticsAudience.value = item.audience;
  nodes.analyticsActive.checked = item.isActive;
}

async function saveMaster(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  const items = nodes.masterItems.value.split("\n").map((line) => {
    const [label, value] = line.split("|").map((part) => part?.trim());
    return { label, value: value || label, isActive: true };
  }).filter((item) => item.label);
  try {
    setButtonLoading(submitButton, true);
    await api("/api/masters", {
      method: "POST",
      body: {
        id: nodes.masterId.value || undefined,
        name: nodes.masterName.value.trim(),
        description: nodes.masterDescription.value.trim(),
        items
      }
    });
    nodes.masterForm.reset();
    nodes.masterId.value = "";
    await refreshMasters();
    showToast("Lista maestra guardada.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo guardar la lista.", "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

function editMaster(id) {
  const list = masterLists.find((item) => item.id === id);
  if (!list) return;
  nodes.masterId.value = list.id;
  nodes.masterName.value = list.name;
  nodes.masterDescription.value = list.description || "";
  nodes.masterItems.value = list.items.map((item) => `${item.label} | ${item.value}`).join("\n");
}

async function saveSqlTable(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  const columns = nodes.sqlTableColumns.value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, type = "texto"] = line.split("|").map((item) => item.trim());
      return { name, type };
    });

  if (!columns.length) return showToast("Agrega al menos una columna.", "error");

  const confirmed = await askConfirm({
    title: "Crear tabla SQLite",
    message: `Se creara la tabla "${nodes.sqlTableName.value.trim()}" con ${columns.length} columnas.`
  });
  if (!confirmed) return;

  try {
    setButtonLoading(submitButton, true);
    await api("/api/sql/tables", {
      method: "POST",
      body: {
        name: nodes.sqlTableName.value.trim(),
        columns
      }
    });
    nodes.sqlTableForm.reset();
    await refreshSqlTables();
    showToast("Tabla creada correctamente.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo crear la tabla.", "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

async function saveTraining(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  try {
    setButtonLoading(submitButton, true);
    const file = nodes.trainingFile.files[0];
    const filePayload = file ? await fileToPayload(file) : null;
    await api("/api/training", {
      method: "POST",
      body: {
        id: nodes.trainingId.value || undefined,
        title: nodes.trainingTitle.value.trim(),
        category: nodes.trainingCategory.value.trim(),
        description: nodes.trainingDescription.value.trim(),
        url: nodes.trainingUrl.value.trim(),
        requiresAck: nodes.trainingRequired.checked,
        isActive: nodes.trainingActive.checked,
        file: filePayload
      }
    });
    nodes.trainingForm.reset();
    nodes.trainingId.value = "";
    nodes.trainingRequired.checked = true;
    nodes.trainingActive.checked = true;
    await refreshTraining();
    showToast("Capacitacion guardada correctamente.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo guardar la capacitacion.", "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

function editTraining(id) {
  const item = trainingItems.find((training) => training.id === id);
  if (!item) return;
  nodes.trainingId.value = item.id;
  nodes.trainingTitle.value = item.title;
  nodes.trainingCategory.value = item.category || "";
  nodes.trainingDescription.value = item.description || "";
  nodes.trainingUrl.value = item.url || "";
  nodes.trainingRequired.checked = Boolean(item.requiresAck);
  nodes.trainingActive.checked = Boolean(item.isActive);
  nodes.trainingFile.value = "";
  showToast("Material cargado para editar. Selecciona archivo solo si deseas reemplazarlo.", "info");
}

async function completeTraining(id) {
  try {
    await api(`/api/training/${id}/complete`, { method: "POST" });
    await refreshTraining();
    showToast("Capacitacion marcada como vista.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo marcar la capacitacion.", "error");
  }
}

async function downloadTrainingFile(id) {
  try {
    const response = await fetch(`${apiBase}/api/training/${id}/file`, {
      headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {}
    });
    if (!response.ok) throw new Error("No se pudo abrir el archivo.");
    const blob = await response.blob();
    const disposition = response.headers.get("content-disposition") || "";
    const match = disposition.match(/filename="([^"]+)"/);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = match?.[1] || "capacitacion";
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    showToast(error.message || "No se pudo abrir el archivo.", "error");
  }
}

function fileToPayload(file) {
  return new Promise((resolve, reject) => {
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("El archivo supera 8 MB. Usa un link externo para materiales mas grandes."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve({
      name: file.name,
      type: file.type || "application/octet-stream",
      size: file.size,
      data: String(reader.result).split(",")[1] || ""
    });
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });
}

async function saveBranding(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  try {
    setButtonLoading(submitButton, true);
    await api("/api/branding", {
      method: "POST",
      body: {
        clientName: nodes.brandClientName.value.trim(),
        logoUrl: nodes.brandLogoUrl.value.trim(),
        primaryColor: nodes.brandPrimaryColor.value,
        welcomeText: nodes.brandWelcomeText.value.trim()
      }
    });
    await refreshBranding();
    showToast("Personalizacion guardada.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo guardar el cliente.", "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

async function saveMessage(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  try {
    setButtonLoading(submitButton, true);
    await api("/api/messages", {
      method: "POST",
      body: {
        id: nodes.messageId.value || undefined,
        subject: nodes.messageSubject.value.trim(),
        message: nodes.messageBody.value.trim(),
        adminNote: nodes.messageBody.value.trim(),
        status: nodes.messageId.value ? "answered" : "open"
      }
    });
    nodes.messageForm.reset();
    nodes.messageId.value = "";
    await refreshMessages();
    showToast("Mensaje enviado correctamente.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo enviar el mensaje.", "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

function replyMessage(id) {
  const message = messages.find((item) => item.id === id);
  if (!message) return;
  nodes.messageId.value = message.id;
  nodes.messageSubject.value = message.subject;
  nodes.messageBody.value = message.adminNote || "";
}

function addDraftField() {
  const label = nodes.fieldLabel.value.trim();
  if (!label) return showToast("Escribe el nombre del campo.");

  const type = nodes.fieldType.value;
  const options = parseOptionsInput(nodes.fieldOptions.value);
  if (choiceFieldTypes.includes(type) && !options.length) return showToast("Agrega al menos una opcion.");
  if (matrixFieldTypes.includes(type) && !options.length && type === "matrix_custom") return showToast("Define las columnas de la matriz libre.");
  const fieldKey = uniqueFieldKey(label, draftFields.map((field) => field.fieldKey));

  draftFields.push({
    id: crypto.randomUUID(),
    label,
    fieldKey,
    type,
    required: nodes.fieldRequired.checked,
    options,
    condition: nodes.fieldCondition.value.trim()
  });

  nodes.fieldLabel.value = "";
  nodes.fieldOptions.value = "";
  nodes.fieldCondition.value = "";
  nodes.fieldRequired.checked = false;
  renderBuilderFields();
}

async function saveTemplate(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  const name = nodes.templateName.value.trim();

  if (!name) return showToast("Escribe el nombre del formulario.", "error");
  if (!draftFields.length) return showToast("Agrega al menos un campo.", "error");

  const requiredCount = draftFields.filter((field) => field.required).length;
  const confirmed = await askConfirm({
    title: nodes.templateId.value ? "Actualizar formulario" : "Guardar formulario",
    message: `Se guardara "${name}" con ${draftFields.length} campos (${requiredCount} obligatorios).`
  });
  if (!confirmed) return;

  try {
    setButtonLoading(submitButton, true);
    await api("/api/templates", {
      method: "POST",
      body: {
        id: nodes.templateId.value || undefined,
        name,
        description: nodes.templateDescription.value.trim(),
        fields: draftFields,
        userId: session.user.id
      }
    });

    resetBuilder();
    await refreshTemplates();
    await refreshDashboard();
    showToast(`Formulario "${name}" guardado correctamente.`, "success");
  } catch (error) {
    showToast(error.message || "No se pudo guardar el formulario.", "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

function editTemplate(templateId) {
  const template = templates.find((item) => item.id === templateId);
  if (!template) return;
  nodes.templateId.value = template.id;
  nodes.templateName.value = template.name;
  nodes.templateDescription.value = template.description || "";
  draftFields = structuredClone(template.fields);
  renderBuilderFields();
  showToast("Formulario cargado para editar.");
}

async function deleteTemplate(templateId) {
  const template = templates.find((item) => item.id === templateId);
  const confirmed = await askConfirm({
    title: "Archivar formulario",
    message: `El formulario "${template?.name || "seleccionado"}" dejara de estar disponible para nuevos relevos.`
  });
  if (!confirmed) return;

  try {
    await api(`/api/templates/${templateId}`, { method: "DELETE" });
    await refreshTemplates();
    await refreshDashboard();
    showToast("Formulario archivado correctamente.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo archivar el formulario.", "error");
  }
}

function resetBuilder() {
  nodes.builder.reset();
  nodes.templateId.value = "";
  draftFields = [];
  updateOptionsRow();
  renderBuilderFields();
}

function readFieldValue(field, formData) {
  const key = `field-${field.id}`;
  if (field.type === "checkbox") return formData.has(key);
  if (field.type === "multiselect" || field.type === "checklist") return formData.getAll(key);
  if (["photo", "photos", "video", "audio"].includes(field.type)) {
    return formData.getAll(key)
      .filter((file) => file && file.name)
      .map((file) => ({ name: file.name, type: file.type, size: file.size }));
  }
  if (matrixFieldTypes.includes(field.type)) return readMatrixValue(key);
  if (["gps", "gps_map", "coordinates"].includes(field.type)) {
    return {
      coordinates: formData.get(key),
      latitude: currentLocation?.latitude,
      longitude: currentLocation?.longitude
    };
  }
  return formData.get(key);
}

function readMatrixValue(name) {
  const matrix = nodes.captureForm.querySelector(`[data-matrix-name="${CSS.escape(name)}"]`);
  if (!matrix) return [];
  return [...matrix.querySelectorAll("[data-matrix-row]")].map((row) => {
    return [...row.querySelectorAll("[data-matrix-column]")].reduce((item, input) => {
      item[input.dataset.matrixColumn] = input.value;
      return item;
    }, {});
  }).filter((row) => Object.values(row).some((value) => String(value || "").trim()));
}

function isEmptyFieldValue(value) {
  if (Array.isArray(value)) return value.length === 0;
  if (value && typeof value === "object") return !Object.values(value).some((item) => String(item || "").trim());
  return !String(value || "").trim();
}

function refreshConditionalFields() {
  const valuesByKey = {};
  currentTemplate()?.fields?.forEach((field) => {
    const element = nodes.captureForm.querySelector(`[data-field-id="${field.id}"]`);
    if (!element || element.hidden) return;
    const value = readFieldValue(field, new FormData(nodes.captureForm));
    valuesByKey[field.fieldKey] = Array.isArray(value) ? value.join(",") : value === true ? "Si" : value === false ? "No" : String(value?.coordinates || value || "");
  });

  nodes.captureForm.querySelectorAll("[data-condition]").forEach((element) => {
    const [fieldKey, expected] = String(element.dataset.condition || "").split("=").map((item) => item.trim());
    const visible = fieldKey && expected ? String(valuesByKey[fieldKey] || "").toLowerCase() === expected.toLowerCase() : true;
    element.hidden = !visible;
    element.querySelectorAll("input, select, textarea").forEach((input) => {
      if (!visible) {
        if (input.type === "checkbox" || input.type === "radio") input.checked = false;
        else input.value = "";
      }
    });
  });
}

async function saveSubmission(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  const template = currentTemplate();
  if (!template) return showToast("Selecciona un formulario valido.", "error");

  const formData = new FormData(nodes.captureForm);
  const values = {};
  template.fields.forEach((field) => {
    values[field.id] = readFieldValue(field, formData);
  });

  const missing = template.fields.filter((field) => field.required && field.type !== "checkbox" && isEmptyFieldValue(values[field.id]));
  if (missing.length) {
    showToast(`Completa campos obligatorios: ${missing.map((field) => field.label).join(", ")}.`, "error");
    return;
  }

  const confirmed = await askConfirm({
    title: "Guardar relevo",
    message: `Se enviara el relevo de "${template.name}" con ${template.fields.length} campos${currentLocation ? " y ubicacion GPS" : ""}.`
  });
  if (!confirmed) return;

  try {
    setButtonLoading(submitButton, true);
    const payload = {
      templateId: template.id,
      userId: session.user.id,
      latitude: currentLocation?.latitude,
      longitude: currentLocation?.longitude,
      deviceInfo: { userAgent: navigator.userAgent },
      values
    };

    const result = await api("/api/submissions", {
      method: "POST",
      body: payload
    });

    nodes.captureForm.reset();
    await Promise.all([refreshSubmissions(), refreshMonitor()]);
    showToast(`Relevo guardado correctamente. ID: ${String(result.id).slice(0, 8)}`, "success");
  } catch (error) {
    if (shouldSavePending(error)) {
      savePendingSubmission(template, values, error.message);
      nodes.captureForm.reset();
      submissions = [...pendingSubmissionCards(), ...submissions.filter((record) => !record.isPending)];
      renderRecords();
      showToast("No se pudo escribir ahora. Relevo guardado como pendiente.", "info");
    } else {
      showToast(error.message || "No se pudo guardar el relevo.", "error");
    }
  } finally {
    setButtonLoading(submitButton, false);
  }
}

async function saveUser(event) {
  event.preventDefault();
  const submitButton = event.submitter;
  const body = {
    id: nodes.userId.value || undefined,
    fullName: nodes.userName.value.trim(),
    email: nodes.userEmail.value.trim(),
    role: nodes.userRole.value,
    pin: nodes.userPin.value.trim(),
    isActive: nodes.userActive.checked,
    permissions: getPermissionForm()
  };

  if (!body.fullName || !body.email) return showToast("Completa nombre y correo del usuario.", "error");

  const confirmed = await askConfirm({
    title: nodes.userId.value ? "Actualizar usuario" : "Crear usuario",
    message: `Se guardara el usuario "${body.fullName}" con rol ${roleLabel(body.role)}.`
  });
  if (!confirmed) return;

  try {
    setButtonLoading(submitButton, true);
    await api(nodes.userId.value ? "/api/users" : "/api/users", {
      method: nodes.userId.value ? "PATCH" : "POST",
      body
    });

    nodes.userForm.reset();
    nodes.userActive.checked = true;
    nodes.userId.value = "";
    await Promise.all([refreshUsers(), refreshDashboard()]);
    showToast("Usuario guardado correctamente.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo guardar el usuario.", "error");
  } finally {
    setButtonLoading(submitButton, false);
  }
}

function editUser(userId) {
  const user = users.find((item) => item.id === userId);
  if (!user) return;
  nodes.userId.value = user.id;
  nodes.userName.value = user.fullName;
  nodes.userEmail.value = user.email;
  nodes.userRole.value = user.role;
  nodes.userPin.value = "";
  nodes.userActive.checked = user.isActive;
  setPermissionForm(user.permissions || defaultPermissions(user.role));
}

async function captureLocation() {
  if (!navigator.geolocation) return showToast("Este navegador no soporta ubicacion.", "error");

  setButtonLoading(nodes.syncLocation, true);

  navigator.geolocation.getCurrentPosition(async (position) => {
    try {
      currentLocation = {
        latitude: Number(position.coords.latitude.toFixed(7)),
        longitude: Number(position.coords.longitude.toFixed(7))
      };
      nodes.locationPill.textContent = "GPS activo";
      nodes.locationBox.textContent = `${currentLocation.latitude}, ${currentLocation.longitude}`;
      await api("/api/location", {
        method: "POST",
        body: { userId: session.user.id, ...currentLocation }
      });
      await refreshMonitor();
      showToast("Ubicacion actualizada correctamente.", "success");
    } catch (error) {
      showToast(error.message || "No se pudo guardar la ubicacion.", "error");
    } finally {
      setButtonLoading(nodes.syncLocation, false);
    }
  }, () => {
    setButtonLoading(nodes.syncLocation, false);
    showToast("No se pudo obtener ubicacion. Revisa permisos del navegador.", "error");
  });
}

function currentTemplate() {
  return templates.find((template) => template.id === nodes.captureTemplate.value) || templates[0];
}

async function api(path, options = {}) {
  try {
    const response = await fetch(`${apiBase}${path}`, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (response.status === 401) {
      logout("Sesion vencida. Ingresa nuevamente.");
    }
    if (!response.ok) {
      const error = new Error(data?.detail || data?.error || "Error de conexion con API.");
      error.status = response.status;
      throw error;
    }
    return data;
  } catch (error) {
    if (!error.status) error.isNetwork = true;
    throw error;
  }
}

function loadPendingSubmissions() {
  try {
    return JSON.parse(localStorage.getItem(pendingKey) || "[]");
  } catch {
    return [];
  }
}

function persistPendingSubmissions() {
  localStorage.setItem(pendingKey, JSON.stringify(pendingSubmissions));
}

function savePendingSubmission(template, values, reason = "") {
  const readableValues = {};
  template.fields.forEach((field) => {
    readableValues[field.label] = values[field.id];
  });

  pendingSubmissions.unshift({
    id: `pending-${crypto.randomUUID()}`,
    templateId: template.id,
    templateName: template.name,
    values: readableValues,
    rawValues: values,
    latitude: currentLocation?.latitude,
    longitude: currentLocation?.longitude,
    submittedBy: session.user.fullName,
    submittedAt: new Date().toISOString(),
    status: "pending",
    reason
  });
  persistPendingSubmissions();
  updatePendingState();
}

function pendingSubmissionCards() {
  return pendingSubmissions.map((item) => ({
    ...item,
    templateName: `${item.templateName} (pendiente)`,
    isPending: true
  }));
}

async function syncPendingSubmissions({ silent = false } = {}) {
  if (!pendingSubmissions.length || !session?.token) return;

  const remaining = [];
  let synced = 0;

  for (const item of pendingSubmissions) {
    try {
      await api("/api/submissions", {
        method: "POST",
        body: {
          templateId: item.templateId,
          latitude: item.latitude,
          longitude: item.longitude,
          deviceInfo: { source: "pending-sync", userAgent: navigator.userAgent },
          values: item.rawValues
        }
      });
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }

  pendingSubmissions = remaining;
  persistPendingSubmissions();
  updatePendingState();
  if (synced && !silent) showToast(`${synced} relevo(s) pendiente(s) sincronizados.`, "success");
}

function shouldSavePending(error) {
  return error.isNetwork || error.status >= 500 || /readonly|read-only|locked|busy|database/i.test(error.message || "");
}

async function clearPendingSubmissions() {
  if (!pendingSubmissions.length) return showToast("No hay relevos pendientes.", "info");
  const confirmed = await askConfirm({
    title: "Limpiar pendientes",
    message: `Se eliminaran ${pendingSubmissions.length} relevo(s) pendientes guardados solo en este navegador.`,
    confirmText: "Limpiar"
  });
  if (!confirmed) return;
  pendingSubmissions = [];
  persistPendingSubmissions();
  submissions = submissions.filter((record) => !record.isPending);
  renderRecords();
  updatePendingState();
  showToast("Pendientes eliminados.", "success");
}

function updatePendingState() {
  const count = pendingSubmissions.length;
  nodes.syncPending.textContent = count ? `Sincronizar (${count})` : "Sincronizar";
  nodes.clearPending.hidden = count === 0;
}

function toggleSidebar() {
  nodes.appShell.classList.toggle("sidebar-collapsed");
}

async function exportData() {
  setButtonLoading(nodes.exportData, true);
  try {
    const response = await fetch(`${apiBase}/api/export/submissions.csv`, {
      headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {}
    });

    if (!response.ok) {
      showToast("No se pudo exportar.", "error");
      return;
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `campo360-relevos-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Exportacion generada correctamente.", "success");
  } catch (error) {
    showToast(error.message || "No se pudo exportar.", "error");
  } finally {
    setButtonLoading(nodes.exportData, false);
  }
}

function showToast(message, type = "info") {
  nodes.toast.textContent = message;
  nodes.toast.className = `toast visible ${type}`;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => nodes.toast.classList.remove("visible"), 3200);
}

function setButtonLoading(button, isLoading) {
  if (!button) return;
  button.classList.toggle("is-loading", isLoading);
  button.disabled = isLoading;
}

function askConfirm({ title, message, confirmText = "Confirmar", cancelText = "Cancelar" }) {
  if (!nodes.confirmDialog?.showModal) {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }

  nodes.confirmTitle.textContent = title;
  nodes.confirmMessage.textContent = message;
  nodes.confirmAccept.textContent = confirmText;
  nodes.confirmCancel.textContent = cancelText;
  nodes.confirmDialog.showModal();

  return new Promise((resolve) => {
    const cleanup = (result) => {
      nodes.confirmAccept.removeEventListener("click", accept);
      nodes.confirmCancel.removeEventListener("click", cancel);
      nodes.confirmDialog.removeEventListener("cancel", cancel);
      nodes.confirmDialog.close();
      resolve(result);
    };

    const accept = () => cleanup(true);
    const cancel = (event) => {
      event?.preventDefault?.();
      cleanup(false);
    };

    nodes.confirmAccept.addEventListener("click", accept);
    nodes.confirmCancel.addEventListener("click", cancel);
    nodes.confirmDialog.addEventListener("cancel", cancel);
  });
}

function emptyState(message) {
  return `<div class="empty-state">${message}</div>`;
}

function fieldTypeLabel(type) {
  return {
    text: "Texto",
    number: "Numero",
    currency: "Moneda",
    percentage: "Porcentaje",
    date: "Fecha",
    time: "Hora",
    select: "Lista",
    multiselect: "Seleccion multiple",
    radio: "Radio",
    textarea: "Texto largo",
    checkbox: "Si / No",
    checklist: "Checklist",
    email: "Email",
    phone: "Telefono",
    photo: "Fotografia",
    photos: "Multiples fotografias",
    video: "Video",
    audio: "Audio",
    signature: "Firma digital",
    qr: "Codigo QR",
    barcode: "Codigo de barras",
    gps: "GPS automatico",
    gps_map: "Mapa / ubicacion",
    coordinates: "Coordenadas",
    matrix_product: "Matriz productos",
    matrix_inventory: "Matriz inventario",
    matrix_prices: "Matriz precios",
    matrix_competition: "Matriz competencia",
    matrix_custom: "Matriz libre"
  }[type] || "Campo";
}

function updateOptionsRow() {
  const type = nodes.fieldType.value;
  const configurable = choiceFieldTypes.includes(type) || matrixFieldTypes.includes(type);
  nodes.optionsRow.hidden = !configurable;
  nodes.fieldOptions.placeholder = matrixFieldTypes.includes(type)
    ? "Columnas: Producto, Marca, Precio, Stock, Observacion"
    : "Opciones: Si, No, No aplica";
}

function parseOptionsInput(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function fieldOptionsList(field) {
  if (Array.isArray(field.options)) return field.options;
  if (Array.isArray(field.options?.choices)) return field.options.choices;
  if (Array.isArray(field.options?.columns)) return field.options.columns;
  return [];
}

function roleLabel(role) {
  return {
    admin: "Admin",
    supervisor: "Supervisor",
    operator: "Operador"
  }[role] || role;
}

function defaultPermissions(role) {
  if (role === "admin") {
    return { dashboard: true, capture: true, records: true, forms: true, monitor: true, users: true, analytics: true, masters: true, training: true, training_manage: true, branding: true, chat: true, export: true, settings: true };
  }
  if (role === "supervisor") {
    return { dashboard: true, capture: true, records: true, forms: true, monitor: true, users: true, analytics: true, masters: true, training: true, training_manage: true, branding: false, chat: true, export: true, settings: false };
  }
  return { dashboard: true, capture: true, records: false, forms: false, monitor: false, users: false, analytics: true, masters: false, training: true, training_manage: false, branding: false, chat: true, export: false, settings: false };
}

function userPermissions() {
  return {
    ...defaultPermissions(session?.user?.role),
    ...(session?.user?.permissions || {})
  };
}

function hasAccess(viewName) {
  return Boolean(userPermissions()[viewName]);
}

function applyAccess() {
  const permissions = userPermissions();
  nodes.navItems.forEach((item) => {
    const permission = item.dataset.permission;
    item.hidden = permission ? !permissions[permission] : false;
  });

  nodes.exportData.hidden = !permissions.export;
  nodes.syncLocation.hidden = !permissions.capture;
  nodes.syncPending.hidden = !permissions.capture;
  if (nodes.trainingForm) nodes.trainingForm.closest(".panel").hidden = !permissions.training_manage;

  const active = [...nodes.navItems].find((item) => item.classList.contains("active") && !item.hidden);
  if (!active) {
    const firstAllowed = [...nodes.navItems].find((item) => !item.hidden);
    if (firstAllowed) setView(firstAllowed.dataset.view);
  }
}

function getPermissionForm() {
  return [...nodes.permissionInputs].reduce((permissions, input) => {
    permissions[input.dataset.userPermission] = input.checked;
    return permissions;
  }, {});
}

function setPermissionForm(permissions) {
  const normalized = { ...defaultPermissions(nodes.userRole.value), ...(permissions || {}) };
  nodes.permissionInputs.forEach((input) => {
    input.checked = Boolean(normalized[input.dataset.userPermission]);
  });
}

function permissionSummary(permissions = {}) {
  const labels = {
    capture: "relevar",
    records: "registros",
    forms: "formularios",
    monitor: "monitor",
    users: "usuarios",
    analytics: "analisis",
    masters: "maestros",
    training: "capacitacion",
    branding: "cliente",
    chat: "mensajes",
    export: "exportar"
  };
  const enabled = Object.entries(labels)
    .filter(([key]) => permissions[key])
    .map(([, label]) => label);
  return enabled.length ? `Accesos: ${enabled.join(", ")}` : "Sin accesos operativos";
}

function restorePanelOrder(container, storageKey) {
  if (!container) return;
  const order = JSON.parse(localStorage.getItem(storageKey) || "[]");
  order.forEach((panelId) => {
    const panel = container.querySelector(`[data-panel-id="${panelId}"]`);
    if (panel) container.appendChild(panel);
  });
}

function initDraggablePanels(container, storageKey) {
  if (!container) return;
  let dragged = null;

  container.querySelectorAll("[draggable='true']").forEach((card) => {
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", `${card.textContent.trim()} - panel movible`);
    card.addEventListener("dragstart", () => {
      dragged = card;
      card.classList.add("is-dragging");
    });
    card.addEventListener("dragend", () => {
      card.classList.remove("is-dragging");
      savePanelOrder(container, storageKey);
      dragged = null;
      showToast("Orden del panel actualizado.", "success");
    });
    card.addEventListener("dragover", (event) => {
      event.preventDefault();
      if (!dragged || dragged === card) return;
      const rect = card.getBoundingClientRect();
      const after = event.clientY > rect.top + rect.height / 2;
      container.insertBefore(dragged, after ? card.nextSibling : card);
    });
    card.addEventListener("keydown", (event) => movePanelWithKeyboard(event, card, container, storageKey));
  });
}

function movePanelWithKeyboard(event, card, container, storageKey) {
  if (!["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  const previous = card.previousElementSibling;
  const next = card.nextElementSibling;
  if ((event.key === "ArrowUp" || event.key === "ArrowLeft") && previous) {
    container.insertBefore(card, previous);
  }
  if ((event.key === "ArrowDown" || event.key === "ArrowRight") && next) {
    container.insertBefore(next, card);
  }
  savePanelOrder(container, storageKey);
}

function savePanelOrder(container, storageKey) {
  const order = [...container.querySelectorAll("[data-panel-id]")].map((panel) => panel.dataset.panelId);
  localStorage.setItem(storageKey, JSON.stringify(order));
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString("es-CO") : "-";
}

function formatValue(value) {
  if (value === "1") return "Si";
  if (value === "0") return "No";
  if (typeof value === "string" && /^[\[{]/.test(value.trim())) {
    try {
      return formatValue(JSON.parse(value));
    } catch {
      return value;
    }
  }
  if (Array.isArray(value)) {
    if (value.length && typeof value[0] === "object") return `${value.length} item(s)`;
    return value.length ? value.join(", ") : "-";
  }
  if (value && typeof value === "object") {
    if (value.coordinates) return value.coordinates;
    if (value.name) return value.name;
    return JSON.stringify(value);
  }
  return String(value || "-");
}

function slugify(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || crypto.randomUUID();
}

function uniqueFieldKey(label, existingKeys = []) {
  const base = slugify(label);
  const used = new Set(existingKeys.filter(Boolean));
  if (!used.has(base)) return base;

  let index = 2;
  let candidate = `${base}_${index}`;
  while (used.has(candidate)) {
    index += 1;
    candidate = `${base}_${index}`;
  }
  return candidate;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("service-worker.js").catch(() => {});
}
