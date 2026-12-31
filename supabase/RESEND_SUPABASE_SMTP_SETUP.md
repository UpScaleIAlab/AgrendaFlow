# Resend para correos de autenticación en Supabase

## Estado verificado
La auditoría de variables de Vercel encontró `RESEND_API_KEY` y `RESEND_FROM_EMAIL` únicamente en una configuración de Preview asociada a una rama antigua. No se encontró una integración de Resend activa en el código productivo actual. Los correos de confirmación y recuperación de usuario son enviados por Supabase Auth; por lo tanto, agregar la clave en Vercel no configura por sí solo ese envío.

El SMTP integrado de Supabase es limitado para pruebas y no es apropiado para registros públicos. La integración recomendada es SMTP personalizado de Resend directamente en Supabase Auth.

## 1. Preparar Resend
1. Agrega en Resend el dominio desde el que se enviarán los mensajes.
2. Completa los registros DNS que Resend solicite y espera a que el dominio figure verificado.
3. Crea una API Key dedicada para el envío SMTP de Supabase.
4. Define una dirección remitente válida dentro del dominio verificado, por ejemplo `no-reply@fmdigitalgrowth.cl`, solo si ese dominio quedó verificado.

## 2. Configurar SMTP en Supabase
En Supabase Dashboard:
1. Abre el proyecto AgendaFlow.
2. Entra a **Authentication → Settings → SMTP Settings** (la ubicación exacta puede variar con la versión del Dashboard).
3. Activa el proveedor SMTP personalizado.
4. Configura:
   - Host: `smtp.resend.com`
   - Puerto: `465` con SSL o `587` con STARTTLS
   - Usuario: `resend`
   - Contraseña: la API Key de Resend
   - Sender email: remitente del dominio verificado
   - Sender name: `FM Digital Growth`
5. Configura una frecuencia mínima entre correos para evitar reenvíos abusivos, sin impedir pruebas razonables.
6. Guarda y realiza un envío de prueba.

## 3. Configurar plantillas y destinos
- Mantén la plantilla de recuperación actual, que utiliza `{{ .TokenHash }}` y requiere que la persona pulse «Validar enlace y crear contraseña».
- Comprueba que el correo de confirmación de registro redirija a `https://www.fmdigitalgrowth.cl/auth/verified`.
- Mantén el Site URL en el dominio principal y autoriza el origen Preview estable solo para pruebas.
- Prueba confirmación, recuperación, contraseña nueva, reenvío y expiración con cuentas QA.

## 4. Qué no hacer
- No pongas la API Key de Resend en una variable `NEXT_PUBLIC_*`.
- No copies la API Key en el repositorio, PR, issues o capturas.
- No añadas una segunda integración Resend en Vercel para enviar los mismos correos de autenticación. Supabase Auth es quien entrega esos mensajes.
- Las notificaciones automáticas de prueba/vencimiento heredadas están desactivadas en el modelo Free-first y no deben reactivarse para el piloto.

## 5. Criterios de aceptación
- Un registro QA recibe un correo de confirmación desde el dominio verificado.
- El enlace funciona desde producción y desde la Preview autorizada.
- El correo de recuperación respeta el flujo de validación manual del token.
- No hay claves SMTP ni API Keys visibles en el navegador o en los logs.
