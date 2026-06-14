# PostgreSQL para Releva Pro

Configuracion recomendada:

- Host: `localhost`
- Puerto: `5432`
- Base de datos: `releva_pro`
- Usuario inicial sugerido: `postgres`

## Orden en DBeaver

1. Conectate a PostgreSQL en `localhost:5432`.
2. Ejecuta `00_create_database.sql` conectado a `postgres` o `template1`.
3. Cambia la conexion a la base `releva_pro`.
4. Ejecuta `01_schema.sql`.
5. Ejecuta `02_seed.sql`.
6. Ejecuta `03_views.sql`.

## Modelo creado

- `app_users`: usuarios y roles.
- `form_templates`: formularios creados.
- `form_fields`: campos de cada formulario.
- `form_submissions`: registros/relevos enviados.
- `submission_values`: respuestas por campo.
- `audit_events`: auditoria para futuras acciones.

La app web actual guarda en `localStorage`. Para usar esta base desde la app, el siguiente paso correcto es crear una API backend, por ejemplo con Node.js/Express o Python/FastAPI. El navegador no debe conectarse directo a PostgreSQL por seguridad.

