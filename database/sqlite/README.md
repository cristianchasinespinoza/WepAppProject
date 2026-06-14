# SQLite para Releva Pro

Esta es la opcion mas facil para empezar porque no necesita servidor, puerto, usuario ni contrasena.

## Crear archivo en DBeaver

1. Abre DBeaver.
2. Nueva conexion.
3. Elige `SQLite`.
4. En `Database file`, selecciona o escribe:

```text
C:\Users\crist\Desktop\Proyecto VSC WepApp\database\sqlite\campo360_app.sqlite
```

5. La base ya tiene tablas, vistas y datos iniciales creados.
6. Si necesitas recrearla desde cero, ejecuta los scripts en este orden:

```text
01_schema.sql
02_seed.sql
03_views.sql
```

## Tablas

- `app_users`
- `form_templates`
- `form_fields`
- `form_submissions`
- `submission_values`
- `audit_events`

## Nota

La app web ahora se conecta a SQLite mediante `server.mjs`. Inicia la app con `npm start` y abre `http://localhost:5600`.

Si DBeaver muestra `SQLITE_NOTADB`, el archivo abierto no es una base SQLite valida. Cierra esa conexion y usa `releva_pro_app.sqlite`.
