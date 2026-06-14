# Proyeccion empresarial de Campo360

Esta app ya tiene una base local funcional: web app, API, SQLite, login, roles, formularios, relevos, ubicacion, monitor y exportacion CSV. Para convertirla en un servicio empresarial para muchos usuarios, esta es la ruta recomendada.

## Estado actual

- Frontend: HTML, CSS y JavaScript sin dependencias externas.
- Backend local: `server.mjs`.
- Base actual: SQLite en `database/sqlite/campo360_app.sqlite`.
- Auth actual: token firmado por la API y roles `admin`, `supervisor`, `operator`.
- Permisos actuales: accesos por modulo para panel, relevo, registros, formularios, monitor, usuarios, exportacion y ajustes.
- Datos actuales: usuarios, formularios, campos, relevos, respuestas y auditoria.

## Roles sugeridos

- `admin`: administra usuarios, formularios, ajustes, exportaciones y auditoria.
- `supervisor`: monitorea usuarios, revisa registros, crea formularios y exporta.
- `operator`: releva informacion en campo y actualiza su ubicacion.

## Modulos empresariales necesarios

- Autenticacion robusta: contrasenas cifradas, recuperacion, bloqueo por intentos y vencimiento de sesiones.
- Permisos por modulo: matriz de permisos por rol y por cliente.
- Multiempresa: tablas `organizations`, `teams` y relacion de usuarios por empresa.
- Formularios versionados: mantener respuestas asociadas a la version exacta del formulario usado.
- Sincronizacion offline: cola local, reintentos, estado de pendiente/sincronizado/error.
- Adjuntos: fotos, firmas, documentos y evidencia con almacenamiento separado.
- Geolocalizacion: historico de ubicacion, mapa de recorridos y precision GPS.
- Reportes: filtros por fecha, usuario, zona, cliente, formulario y estado.
- Auditoria: historial completo de acciones administrativas y operativas.
- Backups: copia automatica de base, retencion y restauracion probada.
- Observabilidad: logs, metricas, trazas y alertas.

## Migracion recomendada de base

SQLite sirve para prototipo, pilotos y operacion pequena. Para muchos usuarios, migrar a PostgreSQL.

Ruta sugerida:

1. Mantener SQLite para pruebas locales.
2. Crear API compatible con PostgreSQL.
3. Migrar tablas actuales a PostgreSQL.
4. Agregar indices por `organization_id`, fechas, usuario, formulario y estado.
5. Agregar backups automaticos y monitoreo de base.

## Arquitectura futura

```text
Movil/PWA
  -> API HTTPS
    -> PostgreSQL
    -> Almacenamiento de archivos
    -> Servicio de reportes/exportacion
    -> Servicio de notificaciones
```

## Seguridad para produccion

- Usar HTTPS obligatorio.
- Cambiar `RELEVA_AUTH_SECRET`.
- No usar PIN plano en produccion.
- Guardar contrasenas con hash fuerte.
- Agregar limite de intentos de login.
- Registrar auditoria de login, exportacion, cambios de usuarios y cambios de formularios.
- Separar ambientes: desarrollo, pruebas y produccion.

## Prioridad de construccion

1. Login robusto y permisos.
2. API PostgreSQL.
3. Offline y sincronizacion.
4. Adjuntos: fotos y firmas.
5. Dashboard de monitoreo con mapa.
6. Reportes avanzados y Excel real.
7. Multiempresa y administracion central.
