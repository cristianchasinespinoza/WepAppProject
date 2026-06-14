-- Ejecutar conectado a la base releva_pro despues de 01_schema.sql.

WITH user_insert AS (
  INSERT INTO app_users (full_name, email, role)
  VALUES ('Administrador', 'admin@releva.local', 'admin')
  RETURNING id
),
template_insert AS (
  INSERT INTO form_templates (name, description, status, created_by)
  SELECT
    'Visita comercial',
    'Formulario inicial para registrar visitas, resultado y observaciones.',
    'active',
    id
  FROM user_insert
  RETURNING id
)
INSERT INTO form_fields (template_id, label, field_key, field_type, is_required, sort_order, options)
SELECT id, 'Cliente', 'cliente', 'text', true, 1, '[]'::jsonb FROM template_insert
UNION ALL
SELECT id, 'Fecha de visita', 'fecha_visita', 'date', true, 2, '[]'::jsonb FROM template_insert
UNION ALL
SELECT id, 'Visita efectiva', 'visita_efectiva', 'checkbox', false, 3, '[]'::jsonb FROM template_insert
UNION ALL
SELECT id, 'Resultado', 'resultado', 'select', true, 4, '["Venta", "Seguimiento", "No efectivo"]'::jsonb FROM template_insert
UNION ALL
SELECT id, 'Observaciones', 'observaciones', 'textarea', false, 5, '[]'::jsonb FROM template_insert;

