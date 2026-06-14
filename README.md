# Campo360

Aplicacion web responsive y preparada como PWA para crear formularios, levantar informacion en campo y guardar registros localmente.

## Como abrirla

Abre `index.html` en el navegador para trabajar rapido. Para probar la instalacion PWA y el service worker, usa un servidor local. La opcion mas simple en Visual Studio Code es instalar la extension **Live Server** y abrir `index.html` con "Open with Live Server".

Si tienes Python instalado, tambien puedes usar:

```powershell
python -m http.server 5500
```

Luego entra a `http://localhost:5500`.

## App conectada a SQLite

Para usar login, usuarios, monitoreo, formularios guardados en base, relevos y exportacion CSV, inicia la API local:

```powershell
npm start
```

Luego abre:

```text
http://localhost:5600
```

Usuario inicial:

```text
admin@campo360.local
PIN: 1234
```

Para configuracion futura de servidor, usa como referencia:

```text
.env.example
```

## Funciones incluidas

- Panel con metricas de formularios, registros y campos.
- Constructor de formularios y checklists dinamicos con campos basicos, seleccion multiple, evidencias, GPS y matrices.
- Matrices de productos, inventario, precios, competencia y matriz libre configurable.
- Logica condicional simple con formato `campo=valor`, por ejemplo `existe_quiebre_de_stock=Si`.
- Modulo de capacitacion para cargar archivos, links, materiales activos y confirmacion de lectura por usuario.
- Vista de relevo para capturar respuestas.
- Historial de registros guardados.
- Exportacion de formularios y registros en Excel.
- Login con token firmado y roles.
- Usuarios, monitor, ubicacion y auditoria.
- Accesos por usuario para activar o desactivar modulos.
- Panel principal ordenable con arrastrar y soltar.
- Soporte de teclado para mover paneles con flechas.
- Cola de relevos pendientes cuando la base no permite escribir.
- Manifiesto PWA y cache basico para uso movil.

## Proyeccion empresarial

La guia para escalarlo a servicio empresarial esta en:

```text
docs/enterprise-plan.md
```

La guia para usarlo como app movil esta en:

```text
docs/mobile-app-plan.md
```

La primera app Android nativa para relevos esta en:

```text
android-app
```

## Proximos modulos recomendados

- Autenticacion de usuarios y roles.
- API backend para sincronizar datos.
- Base de datos para formularios, campos, respuestas y auditoria.
- Captura de ubicacion GPS, fotos y firma.
- Sincronizacion offline con cola de pendientes.
- Reportes por fecha, usuario, zona y formulario.

## Base de datos PostgreSQL

Los scripts para crear la base en PostgreSQL `localhost:5432` estan en `database/postgres`.
Ejecutalos desde DBeaver en este orden:

1. `00_create_database.sql`
2. `01_schema.sql`
3. `02_seed.sql`
4. `03_views.sql`

## Base de datos SQLite

Para empezar de la forma mas facil, usa SQLite. No necesita puerto ni servidor.
Los scripts estan en `database/sqlite` y el archivo sugerido es:

```text
C:\Users\crist\Desktop\Proyecto VSC WepApp\database\sqlite\campo360_app.sqlite
```
