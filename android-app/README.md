# Campo360 Relevos Android

Primera app nativa Android para probar relevos contra la API local de Campo360.

## Abrir en Android Studio

1. Abre Android Studio.
2. Selecciona `Open`.
3. Abre esta carpeta:

```text
C:\Users\crist\Desktop\Proyecto VSC WepApp\android-app
```

4. Espera el sync de Gradle.
5. Ejecuta en emulador o celular.

## Servidor API

Antes de usar la APK, inicia la API web:

```powershell
$env:PORT="5610"
& "C:\Program Files\nodejs\node.exe" server.mjs
```

En emulador Android usa:

```text
http://10.0.2.2:5610
```

En celular fisico usa la IP WiFi del PC, por ejemplo:

```text
http://192.168.18.112:5610
```

## Incluido

- Login con `admin@campo360.local / 1234`.
- Descarga de formularios desde `/api/templates`.
- Captura dinamica de campos basicos.
- Envio de relevos a `/api/submissions`.
- Configuracion editable de URL del servidor.

## Siguiente fase

- Offline con Room/SQLite local.
- Sincronizacion de pendientes.
- GPS real.
- Fotos, firma, QR y matrices avanzadas.
- Capacitacion dentro de la APK.
