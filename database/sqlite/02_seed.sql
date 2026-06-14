PRAGMA foreign_keys = ON;

INSERT OR IGNORE INTO app_users (id, full_name, email, role, password_pin, permissions)
VALUES (
  'user-admin',
  'Administrador',
  'admin@campo360.local',
  'admin',
  '1234',
  '{"dashboard":true,"capture":true,"records":true,"forms":true,"monitor":true,"users":true,"export":true,"settings":true}'
);

INSERT OR IGNORE INTO form_templates (id, name, description, status, created_by)
VALUES (
  'template-visita-comercial',
  'Visita comercial',
  'Formulario inicial para registrar visitas, resultado y observaciones.',
  'active',
  'user-admin'
);

INSERT OR IGNORE INTO form_fields (id, template_id, label, field_key, field_type, is_required, sort_order, options)
VALUES
  ('field-cliente', 'template-visita-comercial', 'Cliente', 'cliente', 'text', 1, 1, '[]'),
  ('field-fecha-visita', 'template-visita-comercial', 'Fecha de visita', 'fecha_visita', 'date', 1, 2, '[]'),
  ('field-visita-efectiva', 'template-visita-comercial', 'Visita efectiva', 'visita_efectiva', 'checkbox', 0, 3, '[]'),
  ('field-resultado', 'template-visita-comercial', 'Resultado', 'resultado', 'select', 1, 4, '["Venta", "Seguimiento", "No efectivo"]'),
  ('field-observaciones', 'template-visita-comercial', 'Observaciones', 'observaciones', 'textarea', 0, 5, '[]');

INSERT OR IGNORE INTO branding_settings (id, client_name, welcome_text)
VALUES ('default', 'Cliente Campo360', 'Operacion de campo conectada a datos.');

INSERT OR IGNORE INTO master_lists (id, name, description)
VALUES ('master-motivos', 'Motivos no efectivos', 'Lista base para clasificar visitas no efectivas.');

INSERT OR IGNORE INTO master_items (id, list_id, label, value)
VALUES
  ('master-motivo-cerrado', 'master-motivos', 'Local cerrado', 'cerrado'),
  ('master-motivo-no-contacto', 'master-motivos', 'No se encontro contacto', 'no_contacto');
