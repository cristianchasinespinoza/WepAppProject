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

