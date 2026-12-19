# Mi Cocina Inteligente — vista previa Android e iOS

La web de producción es la fuente única. Esta carpeta contiene el proyecto reproducible de Capacitor 8.7.1, sin servidor remoto en el WebView, con un identificador de aplicación provisional `es.micocinainteligente.app`. Android debug utiliza el sufijo `.preview` para no colisionar con la futura edición firmada.

## Construcción

Requisitos: Node.js 22+, Android SDK 36 y JDK 21 para Android; Mac con Xcode compatible con Capacitor 8 para iOS. Los directorios nativos y WWW se generan; no se suben binarios ni credenciales al repositorio.

```sh
cd mobile
npm ci
npm run add:android
npm run add:ios
npm test
npm run android:debug
# En Mac: npx cap open ios
```

Para actualizar después de modificar la web: `npm run sync`. El paquete registra versión y hashes del origen y la variante móvil. `configure-platforms.mjs` configura los recursos gráficos propios y descripciones/permisos de cámara, micrófono y ubicación en uso. No se piden permisos al iniciar la app. La interfaz mantiene los controles de usuario existentes. Es necesario probar el hardware en dispositivos antes de activarlo públicamente.

GitHub Actions ejecuta un entorno estándar de repositorio público, prueba los 25 apartados con datos ficticios y compila Android debug e iOS Simulator sin certificados de tienda. El APK debug se guarda como artefacto durante siete días; no se distribuye por una tienda y no debe usarse con datos importantes. El build de simulador no se puede instalar en un iPhone real.

## Diferencias de la vista previa 0.2.0

- Web y datos estáticos incluidos, sin dependencia de cargar el sitio para iniciar. Los servicios externos (precios, cuenta, imágenes externas, etc.) siguen dependiendo de red.
- Cámara y galería nativas para ticket completo y fotos de detalle; motor Tesseract 6.0.1, WebAssembly y modelo español incluidos en el paquete. No se envía la foto a un OCR remoto. Se conserva el selector web y la entrada de texto como alternativa. La prueba automatizada usa un ticket ficticio y bloquea solicitudes externas; el reconocimiento del papel real y los permisos dependen de la prueba física en Android/iOS.
- Modo invitado conserva datos en el almacenamiento de la app, separado del navegador. La ruta existente de correo/contraseña apunta al mismo backend, pero la autenticación real desde el WebView aún debe verificarse. No se migran datos de invitado automáticamente.
- Google, alta y recuperación de cuenta se mantienen en la web hasta implementar un retorno seguro con navegador externo, enlaces de aplicación y PKCE. No se altera la configuración de Supabase.
- Se desactivan la publicidad, los pagos de prueba y la actualización PWA en la variante nativa. AdSense sigue intacto en la web; monetización nativa necesita una integración independiente y consentimiento correcto.
- No se cambia el Worker ni se amplían CORS; funcionalidades restringidas al origen web (prototipos de rutas/Google y otros) no están disponibles en esta fase. Cámara, voz, ubicación, notificaciones, temporizadores en segundo plano, almacenamiento seguro de sesión, transferencias/exportaciones y enlaces externos requieren pruebas reales.
- No se ha registrado cuenta App Store/Google Play ni comprado certificados. Antes de publicar: validar políticas, privacidad y eliminación de cuenta, identidad de desarrollador, deep links, recursos gráficos de tienda, firmas, datos sincronizados y pruebas físicas. La futura versión de tienda requiere un identificador definitivo, decisión de firma y permisos adecuados.
