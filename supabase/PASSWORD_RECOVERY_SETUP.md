# Configurar recuperación de contraseña sin consumir el enlace antes de abrirlo

## Por qué cambia el flujo

Algunos sistemas de protección de correo inspeccionan automáticamente los enlaces. Si la plantilla envía directamente a \`{{ .ConfirmationURL }}\`, esa inspección puede consumir el token de un solo uso antes de que la persona haga clic.

El nuevo flujo envía el correo a una pantalla intermedia de FM Digital Growth usando \`{{ .TokenHash }}\`. La aplicación **no valida el token al cargar la página**. Solo lo consume cuando el usuario pulsa «Validar enlace y crear contraseña».

## 1. Actualizar la plantilla en Supabase

1. Abre Supabase y selecciona el proyecto usado por FM Digital Growth.
2. Entra a **Authentication → Email Templates**.
3. Selecciona **Reset Password** (Recuperar contraseña).
4. Cambia el asunto por: \`Recupera tu acceso a FM Digital Growth\`.
5. Reemplaza el contenido HTML por el archivo \`supabase/PASSWORD_RECOVERY_TEMPLATE.html\` de este repositorio.
6. Guarda los cambios.

Es importante que el enlace utilice exactamente \`{{ .RedirectTo }}/restablecer-clave?token_hash={{ .TokenHash }}&type=recovery\`, no \`{{ .ConfirmationURL }}\`. El formulario envía \`window.location.origin\` como \`redirectTo\`, y la plantilla agrega la ruta de restablecimiento.

## 2. Autorizar los destinos en Supabase

En **Authentication → URL Configuration → Redirect URLs**, agrega estos destinos:

- Producción: \`https://www.fmdigitalgrowth.cl\`
- Preview estable: \`https://flowagenda-git-fix-public-booking-access-and-237909-up-scale-ia.vercel.app\`

El formulario envía solo el origen (dominio, sin ruta ni barra final) como \`redirectTo\`. Por eso autoriza exactamente esos dos orígenes. La plantilla agrega explícitamente \`/restablecer-clave\`. Si cambias el alias estable de Preview, agrega el nuevo origen.

Mantén el **Site URL** de Supabase apuntando al dominio principal de producción. La lista Redirect URLs autoriza Preview y producción sin cambiar el dominio principal.

## 3. Cómo probar

1. Despliega esta rama y abre el login desde el alias Preview estable.
2. Pulsa «¿Olvidaste tu contraseña?» e ingresa el correo de una cuenta de prueba.
3. Abre el último correo recibido y pulsa «Restablecer contraseña».
4. La aplicación debe mostrar una pantalla intermedia con el botón **«Validar enlace y crear contraseña»**.
5. Pulsa ese botón. Recién entonces se valida el token y aparece el formulario para escribir y confirmar la nueva contraseña.
6. Guarda y comprueba que puedas iniciar sesión con la nueva contraseña.

No pruebes el mismo enlace más de una vez: los tokens de recuperación son de un solo uso. Cada prueba nueva debe solicitar un correo nuevo.

## 4. Si el correo utiliza un sistema de seguimiento de clics

Si tu proveedor de correo reescribe los enlaces, desactiva el seguimiento de clics para los correos de autenticación de Supabase. El contenido del enlace debe llegar intacto a la aplicación.

No necesitas ejecutar ninguna migración SQL para este cambio.
