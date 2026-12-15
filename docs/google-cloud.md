# Configuración de Google Cloud para Green79

Esta guía explica cómo preparar el proyecto de Google Cloud que usan la app de Android, la app de iPhone y la versión web (PWA) de Green79 para:

- guardar copias de seguridad en la carpeta **Green79** de Google Drive (manuales y automáticas);
- llevar el registro de juego en la hoja de cálculo **Green79 · Registro de juego** (hojas `Rondas`, `Hoyos`, `Golpes`, `Estadísticas` y `Jugadores`);
- compartir la hoja de cálculo y la carpeta **Videos de swing** con un entrenador;
- guardar videos de swing en **Green79 / Videos de swing**.

Cada persona que instala Green79 conecta **su propia cuenta de Google**. Green79 no tiene servidor propio para estos datos: la app habla directamente con las APIs de Google usando la autorización de esa persona.

> Los identificadores de cliente que ya están en el repositorio (`mobile/ios/Green79.xcconfig` y la variable `GREEN79_GOOGLE_CLIENT_ID` del worker) no se deben cambiar salvo que crees clientes nuevos. Nunca guardes secretos de cliente en el repositorio: ninguno de los tres clientes de esta guía necesita uno.

---

## 1. Proyecto

1. Abre <https://console.cloud.google.com/> con la cuenta que administra Green79.
2. Elige el proyecto de Green79 (el número de proyecto es el prefijo de los client ID, por ejemplo `443090495813-…`) o crea uno nuevo.

## 2. Habilita las APIs

En **APIs y servicios → Biblioteca**, busca y habilita:

| API | Nombre del servicio | Para qué la usa Green79 |
| --- | --- | --- |
| Google Drive API | `drive.googleapis.com` | Carpetas `Green79` y `Videos de swing`, copias JSON, crear la hoja de cálculo, permisos para el entrenador y subida reanudable de videos |
| Google Sheets API | `sheets.googleapis.com` | Escribir y leer las filas de la hoja de cálculo que Green79 creó |

Si falta alguna, Google responde con error 403 y la app muestra «Google Drive rechazó la operación. Revisa los permisos de tu cuenta.».

## 3. Pantalla de consentimiento de OAuth

En **APIs y servicios → Pantalla de consentimiento de OAuth** (en versiones recientes de la consola esta sección aparece como **Google Auth Platform**, con las páginas *Marca*, *Público* y *Acceso a los datos*; no pude comprobar desde aquí los nombres exactos que muestra hoy la consola):

1. **Tipo de usuario / Público:** *Externo*, porque cualquier persona con una cuenta de Google puede usar Green79.
2. **Información de la app:** nombre `Green79`, correo de asistencia, logotipo (opcional) y correo de contacto del desarrollador.
3. **Dominios autorizados:** el dominio donde publicas la PWA.
4. **Enlaces:** página principal y política de privacidad. La política está en `privacidad.html` del mismo sitio (por ejemplo `https://TU-DOMINIO/privacidad.html`).
5. **Permisos (scopes):** agrega solo
   - `https://www.googleapis.com/auth/drive.file` — «Ver, editar, crear y eliminar solo los archivos específicos de Google Drive que usas con esta app».

   No agregues `drive` ni `spreadsheets`. Green79 trabaja únicamente sobre archivos que la propia app crea (la carpeta, la hoja de cálculo, las copias y los videos). Según el documento de descubrimiento de la API de Sheets (`https://www.googleapis.com/discovery/v1/apis/sheets/v4/rest`), los métodos que usa Green79 (`spreadsheets.get`, `spreadsheets.batchUpdate` y `spreadsheets.values.batchGet`) aceptan el permiso `drive.file`; en Drive lo aceptan `files.create`, `files.list`, `about.get` y `permissions.create/list/delete`.

   La app de iPhone (GoogleSignIn) también solicita los permisos básicos de perfil (`openid`, `email`, `profile`) para mostrar la cuenta conectada.
6. **Estado de publicación:**
   - En *Prueba*, solo las cuentas agregadas como usuarios de prueba pueden autorizar Green79. Google limita el número de usuarios de prueba y puede hacer que la autorización venza al cabo de unos días; **no pude verificar desde aquí el límite ni la duración vigentes**: revísalos en la consola.
   - Para que cualquier persona use Green79, pasa la app a *En producción*. Google suele clasificar `drive.file` como permiso no restringido, pero **no pude confirmar desde aquí si hoy exige verificación de marca o una revisión adicional para este permiso**; la consola lo indica al publicar.

## 4. Clientes de OAuth

En **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth** crea un cliente por plataforma.

### 4.1 Android

- **Tipo de aplicación:** Android.
- **Nombre del paquete:** `app.green79.golf`.
- **Huella digital del certificado SHA-1:** la del certificado con el que firmas el APK de producción.

`scripts/build-android.sh` crea la llave la primera vez en `GREEN79_ANDROID_SIGNING_DIR` (por defecto `../.green79-android-signing`, junto a la carpeta del repositorio): el almacén `release.p12` (formato PKCS12, alias `green79`) y el archivo `password` con su contraseña. Para imprimir la huella:

```bash
signing="${GREEN79_ANDROID_SIGNING_DIR:-../.green79-android-signing}"
keytool -list -v -storetype PKCS12 -keystore "$signing/release.p12" \
  -alias green79 -storepass:file "$signing/password" | grep -E 'SHA1|SHA-1'
```

También puedes leerla del APK ya firmado:

```bash
"$GREEN79_ANDROID_SDK/build-tools/36.0.0/apksigner" verify --print-certs Green79-Android-App.apk
```

La app de Android no lleva un client ID en el código: Google identifica la app por el **paquete + SHA-1**. Por eso:

- **Guarda y respalda `release.p12` y `password`** fuera del equipo (por ejemplo en un gestor de contraseñas o en un almacenamiento cifrado). Si la llave se pierde o se regenera, el APK nuevo tendrá otra huella SHA-1, Google rechazará la conexión con **código 10 (DEVELOPER_ERROR)** —la app muestra «Google rechazó el registro de este APK (código 10)»— y además Android no permitirá actualizar las instalaciones existentes, que fueron firmadas con la llave anterior.
- Si algún día distribuyes por Google Play con *Firma de apps de Google Play*, registra también la huella SHA-1 de la llave de firma de Play (aparece en Play Console). Puedes tener varios clientes Android con el mismo paquete y distintas huellas.
- Los cambios en la consola pueden tardar unos minutos en aplicarse.

Comportamiento de la conexión en Android: Green79 recuerda **solo el correo** de la cuenta por cada perfil de Green79 (nunca el token). Al abrir la app pide un token nuevo en silencio con la API de autorización de Google Play services; si el permiso sigue concedido, no aparece ninguna pantalla. Si Google responde 401, Green79 descarta el token en la caché de Play services y vuelve a pedirlo una vez antes de mostrar «Vuelve a conectar Drive».

### 4.2 iPhone (iOS)

- **Tipo de aplicación:** iOS.
- **ID del paquete (bundle ID):** `app.green79.golf`.
- ID del equipo / ID de App Store: opcionales.

Copia los valores en `mobile/ios/Green79.xcconfig`:

```
GREEN79_GOOGLE_IOS_CLIENT_ID = <número>-<cadena>.apps.googleusercontent.com
GREEN79_GOOGLE_IOS_REVERSED_ID = com.googleusercontent.apps.<número>-<cadena>
```

`Info.plist` los usa en `GIDClientID` y en `CFBundleURLSchemes` (el esquema invertido es el que recibe la respuesta de Google). El cliente actual ya está configurado; cambia estos valores solo si creas un cliente nuevo.

Comportamiento de la conexión en iPhone: GoogleSignIn conserva la sesión de Google en el llavero del dispositivo. Al abrir Green79, la app restaura esa sesión (`restorePreviousSignIn`) si corresponde al correo recordado para el perfil y renueva el token antes de cada solicitud (`refreshTokensIfNeeded`). «Cambiar cuenta» cierra la sesión de Google para que puedas elegir otra cuenta; cerrar el perfil de Green79 no la cierra.

### 4.3 Web (PWA)

- **Tipo de aplicación:** Aplicación web.
- **Orígenes autorizados de JavaScript:** el origen exacto donde publicas Green79, por ejemplo `https://TU-DOMINIO` (con `https`, sin ruta y sin barra final). Si pruebas en local, agrega también `http://localhost:PUERTO`.
- **URI de redireccionamiento autorizados:** no hacen falta. Green79 usa el cliente de token de Google Identity Services en modo ventana emergente.

Publica el client ID en la variable de entorno `GREEN79_GOOGLE_CLIENT_ID` del worker (`worker/index.mjs`), que lo inyecta en la página como `<meta id="green79-google-client">` y activa `Cross-Origin-Opener-Policy: same-origin-allow-popups` para la ventana de Google.

Limitación en la web: el navegador solo permite abrir la ventana de Google después de un toque. Green79 recuerda el correo de la cuenta y, cuando el token vence durante una acción, intenta renovarlo con `prompt: ''` y esa cuenta como sugerencia (`login_hint`); si el navegador bloquea la ventana, la app pide tocar «Conectar Google Drive» de nuevo, y como ya conoce la cuenta, no vuelve a mostrar el selector. Las copias automáticas que ocurran con el token vencido quedan en estado «Pendiente».

## 5. Qué crea Green79 en el Drive de cada persona

| Elemento | Dónde | Marca (`appProperties`) |
| --- | --- | --- |
| Carpeta `Green79` | Mi unidad | `green79Folder=v1` |
| Copias `green79-copia-*.json` | `Green79` | `green79Backup=v1`, `green79Digest=<sha256>` |
| Hoja de cálculo `Green79 · Registro de juego` | `Green79` | `green79Workbook=v1` |
| Carpeta `Videos de swing` | `Green79` | `green79Videos=v1` |
| Videos `Swing AAAA-MM-DD HH-MM · Palo.ext` | `Videos de swing` | `green79Video=v1` |

- La columna A de `Rondas`, `Hoyos` y `Golpes` (oculta) guarda el identificador de la ronda; con ella Green79 reemplaza las filas de una ronda sin duplicarlas.
- Al compartir con un entrenador, Green79 crea permisos de tipo usuario (*Lector* o *Comentarista*) sobre la hoja de cálculo y sobre la carpeta `Videos de swing`, y Google le envía un correo de aviso.
- Los videos se suben por partes (subida reanudable de Drive). Green79 acepta solo archivos de video de hasta 300 MB.

## 6. Problemas frecuentes

| Mensaje en Green79 | Causa probable |
| --- | --- |
| «Google rechazó el registro de este APK (código 10)» | El paquete o la huella SHA-1 del APK no coinciden con un cliente Android del proyecto. |
| «Google Drive rechazó la operación…» | API de Drive o de Sheets sin habilitar, o la cuenta no es usuario de prueba mientras la app está en *Prueba*. |
| «Abre Green79 en Chrome o Safari y permite la ventana de Google.» | El navegador bloqueó la ventana emergente de la versión web. |
| «Google no aceptó ese correo…» | El correo del entrenador no es válido para compartir en Drive. |
| «La subida del video venció…» | La sesión de subida reanudable expiró; vuelve a intentarlo. |

## 7. Lo que no se pudo verificar desde este entorno

Desde el entorno donde se escribió esta guía solo eran accesibles los documentos de descubrimiento de las APIs (`https://www.googleapis.com/discovery/v1/apis/drive/v3/rest` y `…/sheets/v4/rest`) y los encabezados públicos de GoogleSignIn-iOS 8.0.0. No eran accesibles `developers.google.com`, `support.google.com` ni la consola. Por eso **no están verificados**:

- los nombres exactos de los menús actuales de la consola (Pantalla de consentimiento / Google Auth Platform);
- el límite de usuarios de prueba y la duración de las autorizaciones en estado *Prueba*;
- si Google exige verificación de marca o revisión para publicar con el permiso `drive.file`;
- la ruta de subida reanudable: Green79 usa `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable` (la ruta de las guías de Drive); el documento de descubrimiento declara para el protocolo reanudable la ruta `/resumable/upload/drive/v3/files`;
- que Google exponga las cabeceras `Location` y `Range` de la subida reanudable a JavaScript en la web (CORS); si `Range` no es legible, Green79 asume que Google guardó la parte enviada;
- que `GoogleAuthUtil.clearToken` invalide tokens obtenidos con la API de autorización de Google Play services (Android).
