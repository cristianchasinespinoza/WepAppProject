import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { createHmac, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const rootDir = dirname(fileURLToPath(import.meta.url));
const dbPath = join(rootDir, "database", "sqlite", "campo360_app.sqlite");
const port = Number(globalThis.RELEVA_PORT || globalThis.process?.env?.PORT || 5600);
const host = globalThis.RELEVA_HOST || globalThis.process?.env?.HOST || "0.0.0.0";
const authSecret = globalThis.process?.env?.RELEVA_AUTH_SECRET || "dev-secret-change-in-production";
const tokenTtlMs = 8 * 60 * 60 * 1000;
const supportedFieldTypes = [
  "text", "textarea", "number", "currency", "percentage", "date", "time", "email", "phone",
  "select", "multiselect", "radio", "checkbox", "checklist",
  "photo", "photos", "video", "audio", "signature", "qr", "barcode",
  "gps", "gps_map", "coordinates",
  "matrix_product", "matrix_inventory", "matrix_prices", "matrix_competition", "matrix_custom"
];
const textFieldTypes = ["text", "textarea", "select", "radio", "email", "phone", "time", "signature", "qr", "barcode"];
const numberFieldTypes = ["number", "currency", "percentage"];
const jsonFieldTypes = ["multiselect", "checklist", "gps", "gps_map", "coordinates", "photo", "photos", "video", "audio", "matrix_product", "matrix_inventory", "matrix_prices", "matrix_competition", "matrix_custom"];

if (!existsSync(dbPath)) {
  throw new Error(`No existe la base SQLite: ${dbPath}`);
}

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON");
try {
  ensureDatabaseShape();
} catch (error) {
  console.warn(`Campo360 inicio en modo lectura: ${error.message}`);
}

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8"
};

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host}`);

    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }

    await serveStatic(response, url.pathname);
  } catch (error) {
    sendJson(response, 500, { error: "Error interno", detail: error.message });
  }
}).listen(port, host, () => {
  console.log(`Campo360 listo en http://localhost:${port}`);
});

function ensureDatabaseShape() {
  ensureFormFieldsShape();
  const userColumns = getColumns("app_users");
  if (!userColumns.includes("password_pin")) {
    db.exec("ALTER TABLE app_users ADD COLUMN password_pin TEXT NOT NULL DEFAULT '1234'");
  }
  if (!userColumns.includes("last_seen_at")) {
    db.exec("ALTER TABLE app_users ADD COLUMN last_seen_at TEXT");
  }
  if (!userColumns.includes("last_latitude")) {
    db.exec("ALTER TABLE app_users ADD COLUMN last_latitude REAL");
  }
  if (!userColumns.includes("last_longitude")) {
    db.exec("ALTER TABLE app_users ADD COLUMN last_longitude REAL");
  }
  if (!userColumns.includes("permissions")) {
    db.exec("ALTER TABLE app_users ADD COLUMN permissions TEXT NOT NULL DEFAULT '{}'");
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS powerbi_links (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      url TEXT NOT NULL,
      audience TEXT NOT NULL DEFAULT 'internal',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS master_lists (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS master_items (
      id TEXT PRIMARY KEY,
      list_id TEXT NOT NULL,
      label TEXT NOT NULL,
      value TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (list_id) REFERENCES master_lists(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS branding_settings (
      id TEXT PRIMARY KEY DEFAULT 'default',
      client_name TEXT NOT NULL DEFAULT 'Cliente Campo360',
      logo_url TEXT,
      primary_color TEXT NOT NULL DEFAULT '#1d4ed8',
      welcome_text TEXT,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS support_messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT,
      sender_name TEXT NOT NULL,
      sender_type TEXT NOT NULL DEFAULT 'user',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      admin_note TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sender_id) REFERENCES app_users(id)
    );

    CREATE TABLE IF NOT EXISTS training_materials (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT,
      description TEXT,
      url TEXT,
      file_name TEXT,
      file_type TEXT,
      file_size INTEGER,
      file_data TEXT,
      requires_ack INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES app_users(id)
    );

    CREATE TABLE IF NOT EXISTS training_completions (
      material_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (material_id, user_id),
      FOREIGN KEY (material_id) REFERENCES training_materials(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES app_users(id)
    );

    INSERT OR IGNORE INTO branding_settings (id, client_name, welcome_text)
    VALUES ('default', 'Cliente Campo360', 'Operacion de campo conectada a datos.');

    UPDATE branding_settings
    SET primary_color = '#1d4ed8'
    WHERE primary_color IN ('#0f766e', '#132b28');

    CREATE INDEX IF NOT EXISTS idx_powerbi_links_active ON powerbi_links(is_active);
    CREATE INDEX IF NOT EXISTS idx_master_items_list ON master_items(list_id);
    CREATE INDEX IF NOT EXISTS idx_support_messages_status ON support_messages(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_training_materials_active ON training_materials(is_active, created_at);
    CREATE INDEX IF NOT EXISTS idx_training_completions_user ON training_completions(user_id, completed_at);
  `);
}

function ensureFormFieldsShape() {
  const hasFormFields = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name = 'form_fields'").get();
  const hasNext = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name = 'form_fields_next'").get();
  if (!hasFormFields && hasNext) {
    db.exec(`
      DROP VIEW IF EXISTS vw_form_templates_detail;
      DROP VIEW IF EXISTS vw_submissions_flat;
      ALTER TABLE form_fields_next RENAME TO form_fields;
      CREATE INDEX IF NOT EXISTS idx_form_fields_template_sort ON form_fields(template_id, sort_order);
      CREATE TRIGGER IF NOT EXISTS trg_form_fields_updated_at
      AFTER UPDATE ON form_fields
      FOR EACH ROW
      BEGIN
        UPDATE form_fields SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
      END;
    `);
    ensureSubmissionViews();
  }

  const table = db.prepare("SELECT sql FROM sqlite_schema WHERE type = 'table' AND name = 'form_fields'").get();
  if (!table?.sql || supportedFieldTypes.every((type) => table.sql.includes(`'${type}'`))) return;

  const allowedTypes = supportedFieldTypes.map((type) => `'${type}'`).join(", ");
  db.exec(`
    PRAGMA foreign_keys = OFF;
    DROP VIEW IF EXISTS vw_form_templates_detail;
    DROP VIEW IF EXISTS vw_submissions_flat;

    CREATE TABLE IF NOT EXISTS form_fields_next (
      id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL,
      label TEXT NOT NULL,
      field_key TEXT NOT NULL,
      field_type TEXT NOT NULL CHECK (field_type IN (${allowedTypes})),
      is_required INTEGER NOT NULL DEFAULT 0 CHECK (is_required IN (0, 1)),
      sort_order INTEGER NOT NULL DEFAULT 0,
      options TEXT NOT NULL DEFAULT '[]',
      validation TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (template_id) REFERENCES form_templates(id) ON DELETE CASCADE,
      UNIQUE (template_id, field_key)
    );

    INSERT INTO form_fields_next (
      id, template_id, label, field_key, field_type, is_required, sort_order, options, validation, created_at, updated_at
    )
    SELECT id, template_id, label, field_key, field_type, is_required, sort_order, options,
      COALESCE(validation, '{}'), created_at, updated_at
    FROM form_fields;

    DROP TABLE form_fields;
    ALTER TABLE form_fields_next RENAME TO form_fields;
    CREATE INDEX IF NOT EXISTS idx_form_fields_template_sort ON form_fields(template_id, sort_order);
    CREATE TRIGGER IF NOT EXISTS trg_form_fields_updated_at
    AFTER UPDATE ON form_fields
    FOR EACH ROW
    BEGIN
      UPDATE form_fields SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END;

    PRAGMA foreign_keys = ON;
  `);
  ensureSubmissionViews();
}

function ensureSubmissionViews() {
  db.exec(`
    CREATE VIEW IF NOT EXISTS vw_form_templates_detail AS
    SELECT
      t.id,
      t.name,
      t.description,
      t.status,
      t.version,
      COUNT(f.id) AS fields_count,
      t.created_at,
      t.updated_at
    FROM form_templates t
    LEFT JOIN form_fields f ON f.template_id = t.id
    GROUP BY t.id;

    CREATE VIEW IF NOT EXISTS vw_submissions_flat AS
    SELECT
      s.id AS submission_id,
      t.name AS form_name,
      s.status,
      s.submitted_at,
      u.full_name AS submitted_by,
      f.label AS field_label,
      f.field_key,
      f.field_type,
      COALESCE(
        sv.value_text,
        CAST(sv.value_number AS TEXT),
        CAST(sv.value_boolean AS TEXT),
        sv.value_date,
        sv.value_json
      ) AS field_value
    FROM form_submissions s
    JOIN form_templates t ON t.id = s.template_id
    LEFT JOIN app_users u ON u.id = s.submitted_by
    JOIN submission_values sv ON sv.submission_id = s.id
    JOIN form_fields f ON f.id = sv.field_id;
  `);
}

function getColumns(table) {
  return db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name);
}

async function handleApi(request, response, url) {
  const route = `${request.method} ${url.pathname}`;

  if (route === "GET /api/health") return health(response);
  if (route === "GET /api/branding") return branding(response);
  if (route === "POST /api/login") return login(request, response);

  const authUser = authenticate(request);
  if (!authUser) return sendJson(response, 401, { error: "Sesion invalida o vencida" });

  if (route === "GET /api/me") return sendJson(response, 200, { user: authUser });
  if (route === "GET /api/dashboard") return dashboard(response);
  if (route === "GET /api/templates") return listTemplates(response);
  if (route === "POST /api/branding") return withAccess(response, authUser, "branding", () => saveBranding(request, response, authUser));
  if (route === "GET /api/analytics") return withAccess(response, authUser, "analytics", () => listAnalytics(response));
  if (route === "POST /api/analytics") return withAccess(response, authUser, "analytics", () => saveAnalytics(request, response, authUser));
  if (route === "GET /api/masters") return withAccess(response, authUser, "masters", () => listMasters(response));
  if (route === "POST /api/masters") return withAccess(response, authUser, "masters", () => saveMaster(request, response, authUser));
  if (route === "GET /api/training") return withAccess(response, authUser, "training", () => listTraining(response, authUser));
  if (route === "POST /api/training") return withAccess(response, authUser, "training_manage", () => saveTraining(request, response, authUser));
  if (route === "GET /api/sql/tables") return withAccess(response, authUser, "settings", () => listSqlTables(response));
  if (route === "POST /api/sql/tables") return withAccess(response, authUser, "settings", () => saveSqlTable(request, response, authUser));
  if (route === "GET /api/messages") return withAccess(response, authUser, "chat", () => listMessages(response, authUser));
  if (route === "POST /api/messages") return withAccess(response, authUser, "chat", () => saveMessage(request, response, authUser));
  if (route === "POST /api/templates") return withAccess(response, authUser, "forms", () => saveTemplate(request, response, authUser));
  if (route === "GET /api/submissions") return listSubmissions(response);
  if (route === "POST /api/submissions") return withAccess(response, authUser, "capture", () => saveSubmission(request, response, authUser));
  if (route === "GET /api/users") return withAccess(response, authUser, "users", () => listUsers(response));
  if (route === "POST /api/users") return withRole(response, authUser, ["admin"], () => createUser(request, response, authUser));
  if (route === "PATCH /api/users") return withRole(response, authUser, ["admin"], () => updateUser(request, response, authUser));
  if (route === "POST /api/location") return withAccess(response, authUser, "capture", () => updateLocation(request, response, authUser));
  if (route === "GET /api/monitor") return withAccess(response, authUser, "monitor", () => monitor(response));
  if (route === "GET /api/export/submissions.csv") return withAccess(response, authUser, "export", () => exportCsv(response));

  const templateDelete = url.pathname.match(/^\/api\/templates\/([^/]+)$/);
  if (request.method === "DELETE" && templateDelete) {
    return withAccess(response, authUser, "forms", () => deleteTemplate(response, templateDelete[1], authUser));
  }

  const trainingFile = url.pathname.match(/^\/api\/training\/([^/]+)\/file$/);
  if (request.method === "GET" && trainingFile) {
    return withAccess(response, authUser, "training", () => trainingFileDownload(response, trainingFile[1]));
  }

  const trainingComplete = url.pathname.match(/^\/api\/training\/([^/]+)\/complete$/);
  if (request.method === "POST" && trainingComplete) {
    return withAccess(response, authUser, "training", () => completeTraining(response, trainingComplete[1], authUser));
  }

  sendJson(response, 404, { error: "Ruta no encontrada" });
}

function health(response) {
  const dbOk = db.prepare("SELECT 1 AS ok").get().ok === 1;
  const writable = canWriteDatabase();
  sendJson(response, 200, {
    status: dbOk && writable ? "ok" : "degraded",
    database: "sqlite",
    writable,
    service: "campo360",
    time: new Date().toISOString()
  });
}

function canWriteDatabase() {
  try {
    db.exec("BEGIN IMMEDIATE; ROLLBACK;");
    return true;
  } catch {
    return false;
  }
}

async function login(request, response) {
  const body = await readBody(request);
  const user = db.prepare(`
    SELECT id, full_name AS fullName, email, role, permissions, is_active AS isActive
    FROM app_users
    WHERE email = ? AND password_pin = ? AND is_active = 1
  `).get(body.email, body.pin);

  if (!user) {
    sendJson(response, 401, { error: "Credenciales invalidas" });
    return;
  }

  try {
    db.prepare("UPDATE app_users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?").run(user.id);
  } catch {
    // If the database is temporarily read-only, allow login and keep the app usable for reads.
  }
  const token = createToken(user);
  audit(user.id, "app_users", user.id, "login", { email: user.email });
  sendJson(response, 200, { user: normalizeUser(user), token });
}

function dashboard(response) {
  const forms = db.prepare("SELECT COUNT(*) AS count FROM form_templates WHERE status != 'archived'").get().count;
  const records = db.prepare("SELECT COUNT(*) AS count FROM form_submissions").get().count;
  const users = db.prepare("SELECT COUNT(*) AS count FROM app_users WHERE is_active = 1").get().count;
  const fields = db.prepare("SELECT COUNT(*) AS count FROM form_fields").get().count;
  const today = db.prepare("SELECT COUNT(*) AS count FROM form_submissions WHERE date(submitted_at) = date('now')").get().count;
  sendJson(response, 200, { forms, records, users, fields, today });
}

function branding(response) {
  const data = db.prepare(`
    SELECT client_name AS clientName, logo_url AS logoUrl, primary_color AS primaryColor, welcome_text AS welcomeText
    FROM branding_settings WHERE id = 'default'
  `).get();
  sendJson(response, 200, data || {});
}

async function saveBranding(request, response, authUser) {
  const body = await readBody(request);
  db.prepare(`
    INSERT INTO branding_settings (id, client_name, logo_url, primary_color, welcome_text, updated_at)
    VALUES ('default', ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET
      client_name = excluded.client_name,
      logo_url = excluded.logo_url,
      primary_color = excluded.primary_color,
      welcome_text = excluded.welcome_text,
      updated_at = CURRENT_TIMESTAMP
  `).run(body.clientName || "Cliente Campo360", body.logoUrl || "", body.primaryColor || "#1d4ed8", body.welcomeText || "");
  audit(authUser.id, "branding_settings", "default", "update", body);
  sendJson(response, 200, { ok: true });
}

function listAnalytics(response) {
  const rows = db.prepare(`
    SELECT id, title, description, url, audience, is_active AS isActive, created_at AS createdAt
    FROM powerbi_links ORDER BY created_at DESC
  `).all().map((row) => ({ ...row, isActive: Boolean(row.isActive) }));
  sendJson(response, 200, rows);
}

async function saveAnalytics(request, response, authUser) {
  const body = await readBody(request);
  const id = body.id || randomUUID();
  db.prepare(`
    INSERT INTO powerbi_links (id, title, description, url, audience, is_active)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET title = excluded.title, description = excluded.description,
      url = excluded.url, audience = excluded.audience, is_active = excluded.is_active
  `).run(id, body.title, body.description || "", body.url, body.audience || "internal", body.isActive === false ? 0 : 1);
  audit(authUser.id, "powerbi_links", id, "save", { title: body.title });
  sendJson(response, 200, { id });
}

function listMasters(response) {
  const lists = db.prepare(`
    SELECT id, name, description, is_active AS isActive, created_at AS createdAt
    FROM master_lists ORDER BY name ASC
  `).all().map((list) => ({ ...list, isActive: Boolean(list.isActive), items: [] }));
  const items = db.prepare(`
    SELECT id, list_id AS listId, label, value, is_active AS isActive
    FROM master_items ORDER BY label ASC
  `).all().map((item) => ({ ...item, isActive: Boolean(item.isActive) }));
  const byId = Object.fromEntries(lists.map((list) => [list.id, list]));
  items.forEach((item) => byId[item.listId]?.items.push(item));
  sendJson(response, 200, lists);
}

async function saveMaster(request, response, authUser) {
  const body = await readBody(request);
  const id = body.id || randomUUID();
  db.prepare(`
    INSERT INTO master_lists (id, name, description, is_active)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description, is_active = excluded.is_active
  `).run(id, body.name, body.description || "", body.isActive === false ? 0 : 1);
  db.prepare("DELETE FROM master_items WHERE list_id = ?").run(id);
  const insertItem = db.prepare("INSERT INTO master_items (id, list_id, label, value, is_active) VALUES (?, ?, ?, ?, ?)");
  (body.items || []).filter((item) => item.label || item.value).forEach((item) => {
    insertItem.run(randomUUID(), id, item.label || item.value, item.value || item.label, item.isActive === false ? 0 : 1);
  });
  audit(authUser.id, "master_lists", id, "save", { name: body.name, items: body.items?.length || 0 });
  sendJson(response, 200, { id });
}

function listTraining(response, authUser) {
  const rows = db.prepare(`
    SELECT tm.id, tm.title, tm.category, tm.description, tm.url,
      tm.file_name AS fileName, tm.file_type AS fileType, tm.file_size AS fileSize,
      CASE WHEN tm.file_data IS NOT NULL AND tm.file_data != '' THEN 1 ELSE 0 END AS hasFile,
      tm.requires_ack AS requiresAck, tm.is_active AS isActive,
      tm.created_at AS createdAt, tm.updated_at AS updatedAt,
      u.full_name AS createdByName,
      tc.completed_at AS completedAt
    FROM training_materials tm
    LEFT JOIN app_users u ON u.id = tm.created_by
    LEFT JOIN training_completions tc ON tc.material_id = tm.id AND tc.user_id = ?
    WHERE tm.is_active = 1 OR ? = 1
    ORDER BY tm.created_at DESC
  `).all(authUser.id, authUser.role === "admin" || authUser.role === "supervisor" ? 1 : 0)
    .map((row) => ({
      ...row,
      hasFile: Boolean(row.hasFile),
      requiresAck: Boolean(row.requiresAck),
      isActive: Boolean(row.isActive)
    }));
  sendJson(response, 200, rows);
}

async function saveTraining(request, response, authUser) {
  const body = await readBody(request);
  const id = body.id || randomUUID();
  const file = body.file || {};
  const existing = db.prepare("SELECT id FROM training_materials WHERE id = ?").get(id);

  if (file.data && file.data.length > 12_000_000) {
    sendJson(response, 413, { error: "Archivo demasiado grande. Usa un link externo." });
    return;
  }

  if (existing && !file.data) {
    db.prepare(`
      UPDATE training_materials
      SET title = ?, category = ?, description = ?, url = ?, requires_ack = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(body.title, body.category || "", body.description || "", body.url || "", body.requiresAck === false ? 0 : 1, body.isActive === false ? 0 : 1, id);
  } else {
    db.prepare(`
      INSERT INTO training_materials (
        id, title, category, description, url, file_name, file_type, file_size, file_data, requires_ack, is_active, created_by, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        category = excluded.category,
        description = excluded.description,
        url = excluded.url,
        file_name = excluded.file_name,
        file_type = excluded.file_type,
        file_size = excluded.file_size,
        file_data = excluded.file_data,
        requires_ack = excluded.requires_ack,
        is_active = excluded.is_active,
        updated_at = CURRENT_TIMESTAMP
    `).run(
      id,
      body.title,
      body.category || "",
      body.description || "",
      body.url || "",
      file.name || null,
      file.type || null,
      file.size || null,
      file.data || null,
      body.requiresAck === false ? 0 : 1,
      body.isActive === false ? 0 : 1,
      authUser.id
    );
  }

  audit(authUser.id, "training_materials", id, existing ? "update" : "create", { title: body.title, fileName: file.name || null });
  sendJson(response, 200, { id });
}

function trainingFileDownload(response, id) {
  const file = db.prepare(`
    SELECT file_name AS fileName, file_type AS fileType, file_data AS fileData
    FROM training_materials
    WHERE id = ? AND file_data IS NOT NULL AND file_data != ''
  `).get(id);
  if (!file) {
    sendJson(response, 404, { error: "Archivo no encontrado" });
    return;
  }

  const bytes = Buffer.from(file.fileData, "base64");
  response.writeHead(200, {
    "Content-Type": file.fileType || "application/octet-stream",
    "Content-Disposition": `attachment; filename="${String(file.fileName || "capacitacion").replaceAll('"', "")}"`
  });
  response.end(bytes);
}

function completeTraining(response, id, authUser) {
  db.prepare(`
    INSERT INTO training_completions (material_id, user_id, completed_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(material_id, user_id) DO UPDATE SET completed_at = CURRENT_TIMESTAMP
  `).run(id, authUser.id);
  audit(authUser.id, "training_materials", id, "complete", {});
  sendJson(response, 200, { ok: true });
}

function listSqlTables(response) {
  const tables = db.prepare(`
    SELECT name
    FROM sqlite_schema
    WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all().map((table) => {
    const columns = db.prepare(`PRAGMA table_info(${quoteIdentifier(table.name)})`).all().length;
    const rows = db.prepare(`SELECT COUNT(*) AS count FROM ${quoteIdentifier(table.name)}`).get().count;
    return {
      name: table.name,
      columns,
      rows,
      kind: table.name.startsWith("form_data_") ? "form" : table.name.startsWith("custom_") ? "custom" : "system"
    };
  });
  sendJson(response, 200, tables);
}

async function saveSqlTable(request, response, authUser) {
  const body = await readBody(request);
  const tableName = `custom_${safeIdentifier(body.name || "tabla")}`;
  const columns = Array.isArray(body.columns) ? body.columns : [];
  if (!columns.length) throw new Error("Agrega columnas para crear la tabla.");

  const usedColumns = new Set(["id", "created_at"]);
  const columnSql = columns
    .filter((column) => column.name)
    .map((column) => {
      const baseName = safeIdentifier(column.name);
      let name = baseName;
      let index = 2;
      while (usedColumns.has(name)) {
        name = `${baseName}_${index}`;
        index += 1;
      }
      usedColumns.add(name);
      return `${quoteIdentifier(name)} ${sqliteColumnType(column.type)}`;
    });
  if (!columnSql.length) throw new Error("Columnas invalidas.");

  db.exec(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(tableName)} (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ${columnSql.join(",\n      ")}
    )
  `);
  audit(authUser.id, "custom_tables", tableName, "create", { columns: columns.length });
  sendJson(response, 200, { name: tableName });
}

function ensureTemplateDataTable(templateId, templateName, fields) {
  const tableName = templateDataTableName(templateId);
  const columns = normalizedFieldColumns(fields);
  const columnSql = columns.map((column) => `${quoteIdentifier(column.name)} ${sqliteColumnType(column.type)}`);

  db.exec(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(tableName)} (
      submission_id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL,
      template_name TEXT,
      submitted_by TEXT,
      submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP${columnSql.length ? `,\n      ${columnSql.join(",\n      ")}` : ""}
    )
  `);

  const existingColumns = new Set(getColumns(tableName));
  columns.forEach((column) => {
    if (!existingColumns.has(column.name)) {
      db.exec(`ALTER TABLE ${quoteIdentifier(tableName)} ADD COLUMN ${quoteIdentifier(column.name)} ${sqliteColumnType(column.type)}`);
    }
  });

  db.prepare(`
    INSERT INTO audit_events (id, user_id, entity, entity_id, action, payload)
    VALUES (?, NULL, 'form_data_tables', ?, 'ensure', ?)
  `).run(randomUUID(), tableName, JSON.stringify({ templateId, templateName, columns: columns.length }));
}

function insertTemplateDataRow(templateId, fields, submissionId, values, userId) {
  const template = db.prepare("SELECT name FROM form_templates WHERE id = ?").get(templateId);
  ensureTemplateDataTable(templateId, template?.name || templateId, fields);

  const tableName = templateDataTableName(templateId);
  const columns = normalizedFieldColumns(fields);
  const names = ["submission_id", "template_id", "template_name", "submitted_by", ...columns.map((column) => column.name)];
  const placeholders = names.map(() => "?").join(", ");
  const params = [
    submissionId,
    templateId,
    template?.name || "",
    userId || "",
    ...columns.map((column) => sqliteCellValue(values?.[column.fieldId] ?? values?.[column.label] ?? null, column.type))
  ];

  db.prepare(`
    INSERT OR REPLACE INTO ${quoteIdentifier(tableName)} (${names.map(quoteIdentifier).join(", ")})
    VALUES (${placeholders})
  `).run(...params);
}

function normalizedFieldColumns(fields) {
  const used = new Set();
  return fields.map((field) => {
    const baseName = safeIdentifier(field.fieldKey || field.label || field.id || "campo");
    let name = baseName;
    let index = 2;
    while (used.has(name)) {
      name = `${baseName}_${index}`;
      index += 1;
    }
    used.add(name);
    return {
      name,
      type: field.type,
      fieldId: field.id,
      label: field.label
    };
  });
}

function listMessages(response, authUser) {
  const where = authUser.role === "admin" || authUser.role === "supervisor" ? "" : "WHERE sender_id = ?";
  const sql = `
    SELECT id, sender_id AS senderId, sender_name AS senderName, sender_type AS senderType,
      subject, message, status, admin_note AS adminNote, created_at AS createdAt, updated_at AS updatedAt
    FROM support_messages ${where} ORDER BY created_at DESC LIMIT 200
  `;
  const rows = where ? db.prepare(sql).all(authUser.id) : db.prepare(sql).all();
  sendJson(response, 200, rows);
}

async function saveMessage(request, response, authUser) {
  const body = await readBody(request);
  const id = body.id || randomUUID();
  if (body.id && (authUser.role === "admin" || authUser.role === "supervisor")) {
    db.prepare(`
      UPDATE support_messages SET status = ?, admin_note = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(body.status || "open", body.adminNote || "", id);
  } else {
    db.prepare(`
      INSERT INTO support_messages (id, sender_id, sender_name, sender_type, subject, message, status)
      VALUES (?, ?, ?, ?, ?, ?, 'open')
    `).run(id, authUser.id, authUser.fullName, body.senderType || "user", body.subject, body.message);
  }
  audit(authUser.id, "support_messages", id, body.id ? "update" : "create", { subject: body.subject });
  sendJson(response, 200, { id });
}

function listTemplates(response) {
  const templates = db.prepare(`
    SELECT id, name, description, status, version, created_at AS createdAt, updated_at AS updatedAt
    FROM form_templates
    WHERE status != 'archived'
    ORDER BY updated_at DESC
  `).all();

  const fieldsByTemplate = db.prepare(`
    SELECT id, template_id AS templateId, label, field_key AS fieldKey, field_type AS type,
      is_required AS required, sort_order AS sortOrder, options, validation
    FROM form_fields
    ORDER BY sort_order ASC
  `).all().reduce((grouped, field) => {
    const validation = safeJson(field.validation, {});
    grouped[field.templateId] ||= [];
    grouped[field.templateId].push({
      ...field,
      required: Boolean(field.required),
      options: safeJson(field.options, []),
      condition: validation.condition || ""
    });
    return grouped;
  }, {});

  sendJson(response, 200, templates.map((template) => ({
    ...template,
    fields: fieldsByTemplate[template.id] || []
  })));
}

async function saveTemplate(request, response, authUser) {
  const body = await readBody(request);
  const id = body.id || randomUUID();
  const fields = Array.isArray(body.fields) ? body.fields : [];
  const exists = db.prepare("SELECT id FROM form_templates WHERE id = ?").get(id);

  if (!body.name?.trim()) throw new Error("El formulario necesita un nombre.");
  if (!fields.length) throw new Error("Agrega al menos un campo al formulario.");

  db.exec("BEGIN");
  try {
    if (exists) {
      db.prepare(`
        UPDATE form_templates
        SET name = ?, description = ?, status = ?, version = version + 1
        WHERE id = ?
      `).run(body.name, body.description || "", body.status || "active", id);
      db.prepare("DELETE FROM form_fields WHERE template_id = ?").run(id);
    } else {
      db.prepare(`
        INSERT INTO form_templates (id, name, description, status, created_by)
        VALUES (?, ?, ?, ?, ?)
      `).run(id, body.name, body.description || "", body.status || "active", authUser.id);
    }

    const insertField = db.prepare(`
      INSERT INTO form_fields (id, template_id, label, field_key, field_type, is_required, sort_order, options, validation)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const usedFieldKeys = new Set();

    fields.forEach((field, index) => {
      if (!supportedFieldTypes.includes(field.type)) {
        throw new Error(`Tipo de campo no soportado: ${field.type}`);
      }
      insertField.run(
        field.id || randomUUID(),
        id,
        field.label,
        uniqueFieldKey(field.fieldKey || field.label, usedFieldKeys),
        field.type,
        field.required ? 1 : 0,
        index + 1,
        JSON.stringify(field.options || []),
        JSON.stringify({ condition: field.condition || "" })
      );
    });

    const savedFields = db.prepare(`
      SELECT id, label, field_key AS fieldKey, field_type AS type
      FROM form_fields
      WHERE template_id = ?
      ORDER BY sort_order ASC
    `).all(id);
    ensureTemplateDataTable(id, body.name, savedFields);

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  audit(authUser.id, "form_templates", id, exists ? "update" : "create", { name: body.name, fields: fields.length });
  sendJson(response, 200, { id });
}

function deleteTemplate(response, id, authUser) {
  db.prepare("UPDATE form_templates SET status = 'archived' WHERE id = ?").run(id);
  audit(authUser.id, "form_templates", id, "archive", {});
  sendJson(response, 200, { ok: true });
}

function listSubmissions(response) {
  const submissions = db.prepare(`
    SELECT s.id, s.template_id AS templateId, t.name AS templateName, s.status, s.submitted_at AS submittedAt,
      s.latitude, s.longitude, u.full_name AS submittedBy
    FROM form_submissions s
    JOIN form_templates t ON t.id = s.template_id
    LEFT JOIN app_users u ON u.id = s.submitted_by
    ORDER BY s.submitted_at DESC
    LIMIT 200
  `).all();

  const values = db.prepare(`
    SELECT sv.submission_id AS submissionId, f.label,
      COALESCE(sv.value_text, CAST(sv.value_number AS TEXT), CAST(sv.value_boolean AS TEXT), sv.value_date, sv.value_json) AS value
    FROM submission_values sv
    JOIN form_fields f ON f.id = sv.field_id
    ORDER BY f.sort_order ASC
  `).all();

  const bySubmission = values.reduce((grouped, row) => {
    grouped[row.submissionId] ||= {};
    grouped[row.submissionId][row.label] = row.value;
    return grouped;
  }, {});

  sendJson(response, 200, submissions.map((submission) => ({
    ...submission,
    values: bySubmission[submission.id] || {}
  })));
}

async function saveSubmission(request, response, authUser) {
  const body = await readBody(request);
  const id = randomUUID();
  db.prepare(`
    INSERT INTO form_submissions (id, template_id, submitted_by, status, latitude, longitude, device_info)
    VALUES (?, ?, ?, 'completed', ?, ?, ?)
  `).run(id, body.templateId, authUser.id, body.latitude || null, body.longitude || null, JSON.stringify(body.deviceInfo || {}));

  const fields = db.prepare("SELECT id, label, field_key AS fieldKey, field_type AS type FROM form_fields WHERE template_id = ? ORDER BY sort_order ASC").all(body.templateId);
  const insertValue = db.prepare(`
    INSERT INTO submission_values (id, submission_id, field_id, value_text, value_number, value_boolean, value_date, value_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  fields.forEach((field) => {
    const value = body.values?.[field.id] ?? body.values?.[field.label] ?? null;
    insertValue.run(
      randomUUID(),
      id,
      field.id,
      textFieldTypes.includes(field.type) ? normalizeTextValue(value) : null,
      numberFieldTypes.includes(field.type) && value !== "" && value !== null ? Number(value) : null,
      field.type === "checkbox" ? (value ? 1 : 0) : null,
      field.type === "date" ? value : null,
      jsonFieldTypes.includes(field.type) ? JSON.stringify(value ?? null) : null
    );
  });

  insertTemplateDataRow(body.templateId, fields, id, body.values || {}, authUser.id);

  if (authUser.id) {
    db.prepare(`
      UPDATE app_users
      SET last_seen_at = CURRENT_TIMESTAMP, last_latitude = COALESCE(?, last_latitude), last_longitude = COALESCE(?, last_longitude)
      WHERE id = ?
    `).run(body.latitude || null, body.longitude || null, authUser.id);
  }

  audit(authUser.id, "form_submissions", id, "create", { templateId: body.templateId, latitude: body.latitude, longitude: body.longitude });
  sendJson(response, 200, { id });
}

function listUsers(response) {
  const users = db.prepare(`
    SELECT id, full_name AS fullName, email, role, is_active AS isActive,
      permissions, last_seen_at AS lastSeenAt, last_latitude AS lastLatitude, last_longitude AS lastLongitude
    FROM app_users
    ORDER BY full_name ASC
  `).all().map(normalizeUser);
  sendJson(response, 200, users);
}

async function createUser(request, response, authUser) {
  const body = await readBody(request);
  const id = randomUUID();
  db.prepare(`
    INSERT INTO app_users (id, full_name, email, role, password_pin, permissions, is_active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `).run(id, body.fullName, body.email, body.role || "operator", body.pin || "1234", JSON.stringify(body.permissions || defaultPermissions(body.role || "operator")));
  audit(authUser.id, "app_users", id, "create", { email: body.email, role: body.role || "operator" });
  sendJson(response, 200, { id });
}

async function updateUser(request, response, authUser) {
  const body = await readBody(request);
  db.prepare(`
    UPDATE app_users
    SET full_name = ?, email = ?, role = ?, permissions = ?, is_active = ?, password_pin = COALESCE(NULLIF(?, ''), password_pin)
    WHERE id = ?
  `).run(body.fullName, body.email, body.role, JSON.stringify(body.permissions || defaultPermissions(body.role)), body.isActive ? 1 : 0, body.pin || "", body.id);
  audit(authUser.id, "app_users", body.id, "update", { email: body.email, role: body.role, isActive: body.isActive });
  sendJson(response, 200, { ok: true });
}

async function updateLocation(request, response, authUser) {
  const body = await readBody(request);
  db.prepare(`
    UPDATE app_users
    SET last_seen_at = CURRENT_TIMESTAMP, last_latitude = ?, last_longitude = ?
    WHERE id = ?
  `).run(body.latitude, body.longitude, authUser.id);
  audit(authUser.id, "app_users", authUser.id, "location_update", { latitude: body.latitude, longitude: body.longitude });
  sendJson(response, 200, { ok: true });
}

function monitor(response) {
  const users = db.prepare(`
    SELECT full_name AS fullName, role, last_seen_at AS lastSeenAt, last_latitude AS latitude, last_longitude AS longitude
    FROM app_users
    WHERE is_active = 1
    ORDER BY last_seen_at DESC
  `).all();
  const recent = db.prepare(`
    SELECT s.id, t.name AS templateName, s.submitted_at AS submittedAt, u.full_name AS submittedBy, s.latitude, s.longitude
    FROM form_submissions s
    JOIN form_templates t ON t.id = s.template_id
    LEFT JOIN app_users u ON u.id = s.submitted_by
    ORDER BY s.submitted_at DESC
    LIMIT 20
  `).all();
  sendJson(response, 200, { users, recent });
}

function exportCsv(response) {
  const rows = db.prepare("SELECT * FROM vw_submissions_flat ORDER BY submitted_at DESC").all();
  const headers = ["submission_id", "form_name", "status", "submitted_at", "submitted_by", "field_label", "field_key", "field_type", "field_value"];
  const csv = [headers.join(",")]
    .concat(rows.map((row) => headers.map((header) => csvCell(row[header])).join(",")))
    .join("\n");

  response.writeHead(200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="campo360-relevos-${new Date().toISOString().slice(0, 10)}.csv"`
  });
  response.end(`\ufeff${csv}`);
}

async function serveStatic(response, pathname) {
  const requested = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = normalize(join(rootDir, requested));

  if (!filePath.startsWith(rootDir)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  const data = await readFile(filePath);
  response.writeHead(200, { "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream" });
  response.end(data);
}

function readBody(request) {
  return new Promise((resolveBody, rejectBody) => {
    let raw = "";
    request.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 14_000_000) request.destroy();
    });
    request.on("end", () => {
      try {
        resolveBody(raw ? JSON.parse(raw) : {});
      } catch (error) {
        rejectBody(error);
      }
    });
  });
}

function sendJson(response, status, payload) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function authenticate(request) {
  const header = request.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  return db.prepare(`
    SELECT id, full_name AS fullName, email, role, permissions, is_active AS isActive
    FROM app_users
    WHERE id = ? AND is_active = 1
  `).get(payload.sub);
}

function withRole(response, user, roles, handler) {
  if (!roles.includes(user.role)) {
    sendJson(response, 403, { error: "No tienes permisos para esta accion" });
    return null;
  }
  return handler();
}

function withAccess(response, user, permission, handler) {
  const normalized = normalizeUser(user);
  if (!normalized.permissions?.[permission]) {
    sendJson(response, 403, { error: "No tienes acceso a este modulo" });
    return null;
  }
  return handler();
}

function createToken(user) {
  const payload = {
    sub: user.id,
    role: user.role,
    exp: Date.now() + tokenTtlMs
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = sign(body);
  return `${body}.${signature}`;
}

function verifyToken(token) {
  const [body, signature] = token.split(".");
  if (!body || !signature || sign(body) !== signature) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return payload.exp > Date.now() ? payload : null;
  } catch {
    return null;
  }
}

function sign(value) {
  return createHmac("sha256", authSecret).update(value).digest("base64url");
}

function audit(userId, entityName, entityId, action, details) {
  try {
    db.prepare(`
      INSERT INTO audit_events (id, user_id, entity_name, entity_id, action, details)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), userId || null, entityName, entityId || null, action, JSON.stringify(details || {}));
  } catch {
    // Audit should not block core workflows in the local prototype.
  }
}

function normalizeUser(user) {
  return {
    ...user,
    isActive: Boolean(user.isActive),
    permissions: {
      ...defaultPermissions(user.role),
      ...safeJson(user.permissions, {})
    }
  };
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

function safeJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function normalizeTextValue(value) {
  if (Array.isArray(value) || (value && typeof value === "object")) return JSON.stringify(value);
  return value;
}

function slugify(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100) || randomUUID();
}

function safeIdentifier(value, fallback = "campo") {
  const identifier = slugify(value).replace(/[^a-z0-9_]/g, "_").replace(/^_+|_+$/g, "");
  return identifier || fallback;
}

function quoteIdentifier(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function sqliteColumnType(type) {
  const normalized = String(type || "").toLowerCase();
  if (["numero", "number", "moneda", "currency", "porcentaje", "percentage", "real", "decimal"].includes(normalized)) return "REAL";
  if (["entero", "integer", "int", "booleano", "boolean", "checkbox"].includes(normalized)) return "INTEGER";
  if (["json", "multiselect", "checklist", "photo", "photos", "video", "audio", "matrix_product", "matrix_inventory", "matrix_prices", "matrix_competition", "matrix_custom", "gps", "gps_map", "coordinates"].includes(normalized)) return "TEXT";
  return "TEXT";
}

function templateDataTableName(templateId) {
  return `form_data_${safeIdentifier(templateId, "template")}`;
}

function sqliteCellValue(value, type) {
  if (value == null || value === "") return null;
  if (Array.isArray(value) || (value && typeof value === "object")) return JSON.stringify(value);
  if (type === "checkbox") return value ? 1 : 0;
  if (numberFieldTypes.includes(type)) {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  return String(value);
}

function uniqueFieldKey(label, usedKeys) {
  const base = slugify(label);
  if (!usedKeys.has(base)) {
    usedKeys.add(base);
    return base;
  }

  let index = 2;
  let candidate = `${base}_${index}`;
  while (usedKeys.has(candidate)) {
    index += 1;
    candidate = `${base}_${index}`;
  }
  usedKeys.add(candidate);
  return candidate;
}

function csvCell(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}
