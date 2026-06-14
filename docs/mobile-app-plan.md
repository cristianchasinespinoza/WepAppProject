# Campo360 en celular

Campo360 puede usarse en celular de dos formas.

## Opcion 1: PWA

Es la forma mas rapida. El usuario abre Campo360 desde el navegador del celular y lo instala como app.

Necesita:

- API corriendo en una direccion accesible desde el celular.
- HTTPS para produccion.
- Login con token.
- Formularios servidos por la misma API.
- Cola offline para relevos pendientes.
- Permisos de ubicacion del navegador.

Para prueba en la misma red Wi-Fi:

1. Ejecutar la API en la PC:

```powershell
node server.mjs
```

2. Buscar la IP de la PC:

```powershell
ipconfig
```

3. En el celular abrir:

```text
http://IP-DE-TU-PC:5600
```

Ejemplo:

```text
http://192.168.1.20:5600
```

4. Si Windows Firewall pregunta, permitir acceso a Node.

## Opcion 2: App movil instalable real

Es la opcion recomendada para empresa cuando quieras publicar en celulares.

Tecnologias sugeridas:

- Capacitor para convertir la web app en Android/iOS.
- API Campo360 centralizada.
- PostgreSQL en servidor o nube.
- Autenticacion robusta.
- Sincronizacion offline.
- Camara, ubicacion, firma y archivos.

Necesita:

- Node.js LTS instalado.
- Android Studio para generar APK/AAB.
- Cuenta Google Play si se publicara en Play Store.
- Servidor API publico con HTTPS.
- Base PostgreSQL para muchos usuarios.

## Flujo movil recomendado

```text
Celular Campo360
  -> Login
  -> Descarga formularios permitidos
  -> Captura respuestas, GPS, fotos y firma
  -> Guarda offline si no hay conexion
  -> Sincroniza con API
  -> Admin monitorea usuarios y registros
```

## Datos que necesito para construir la app movil

- Nombre final de marca.
- Logo o colores finales si ya existen.
- Campos definitivos de los formularios principales.
- Roles y permisos por tipo de usuario.
- Si la app sera solo Android o tambien iPhone.
- Si los usuarios trabajan sin internet.
- Si necesita fotos, firma, QR, codigo de barras o GPS obligatorio.
- Si se publicara en Play Store o solo APK interno.
- Donde se alojara la API: PC local, servidor propio o nube.

