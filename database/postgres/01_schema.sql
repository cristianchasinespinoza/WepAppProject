-- Ejecutar conectado a la base releva_pro.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name varchar(160) NOT NULL,
  email varchar(180) NOT NULL UNIQUE,
  role varchar(40) NOT NULL DEFAULT 'operator',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_users_role_check CHECK (role IN ('admin', 'supervisor', 'operator'))
);

CREATE TABLE form_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(160) NOT NULL,
  description text,
  status varchar(30) NOT NULL DEFAULT 'active',
  version integer NOT NULL DEFAULT 1,
  created_by uuid REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT form_templates_status_check CHECK (status IN ('draft', 'active', 'archived'))
);

CREATE TABLE form_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES form_templates(id) ON DELETE CASCADE,
  label varchar(180) NOT NULL,
  field_key varchar(120) NOT NULL,
  field_type varchar(30) NOT NULL,
  is_required boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  validation jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT form_fields_type_check CHECK (
    field_type IN ('text', 'number', 'date', 'select', 'textarea', 'checkbox', 'email', 'phone', 'gps', 'photo', 'signature')
  ),
  CONSTRAINT form_fields_unique_key UNIQUE (template_id, field_key)
);

CREATE TABLE form_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES form_templates(id),
  submitted_by uuid REFERENCES app_users(id),
  status varchar(30) NOT NULL DEFAULT 'completed',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  device_info jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT form_submissions_status_check CHECK (status IN ('draft', 'completed', 'synced', 'cancelled'))
);

CREATE TABLE submission_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES form_submissions(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES form_fields(id),
  value_text text,
  value_number numeric,
  value_boolean boolean,
  value_date date,
  value_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT submission_values_unique_field UNIQUE (submission_id, field_id)
);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES app_users(id),
  entity_name varchar(80) NOT NULL,
  entity_id uuid,
  action varchar(60) NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_form_fields_template_sort ON form_fields(template_id, sort_order);
CREATE INDEX idx_form_submissions_template ON form_submissions(template_id);
CREATE INDEX idx_form_submissions_submitted_at ON form_submissions(submitted_at DESC);
CREATE INDEX idx_submission_values_submission ON submission_values(submission_id);
CREATE INDEX idx_audit_events_entity ON audit_events(entity_name, entity_id);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_app_users_updated_at
BEFORE UPDATE ON app_users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_form_templates_updated_at
BEFORE UPDATE ON form_templates
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_form_fields_updated_at
BEFORE UPDATE ON form_fields
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_form_submissions_updated_at
BEFORE UPDATE ON form_submissions
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

