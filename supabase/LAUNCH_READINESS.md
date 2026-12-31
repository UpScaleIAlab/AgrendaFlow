# FM Digital Growth — salida a piloto Chile

**Corte de revisión:** 31-12-2026  
**Proyecto:** AgendaFlow / `gigkxcytzwtueuixpzeo`  
**Entorno principal:** `https://www.fmdigitalgrowth.cl`  
**Modelo comercial vigente:** Free permanente + Premium por link de pago único y activación administrativa manual.

> Este runbook reemplaza las instrucciones históricas de checkout recurrente y WhatsApp API. Esas integraciones no forman parte del alcance comercial de este piloto.

## 1. Modelo comercial y flujo de cobro

- Todas las cuentas nuevas comienzan en Free.
- Free: 1 profesional, hasta 3 servicios activos y hasta 50 nuevas reservas mensuales.
- Premium mensual: CLP $7.990 por 30 días.
- Premium anual: CLP $90.000 por 12 meses.
- El cliente realiza un pago único mediante el link correspondiente de Mercado Pago.
- Luego vuelve al panel y adjunta una captura del comprobante.
- Administración verifica el pago y aprueba o rechaza la solicitud.
- La aprobación administrativa concede 30 días o 12 meses, según el período solicitado.
- No existen cobros ni renovaciones automáticas en el modelo vigente.

**Antes de promover Premium:** comprobar dentro del panel de Mercado Pago que ambos links son de pago único, no links de suscripción recurrente. Confirmar también que el importe, el titular y la moneda coinciden con la oferta mostrada.

El código acepta comprobantes de hasta 4 MiB por el límite de tamaño del cuerpo de Vercel Functions. El bucket `manual-payment-proofs` permanece privado y mantiene un límite máximo de 5 MiB a nivel de Storage.

## 2. Estado actual verificado

| Componente | Estado | Acción pendiente |
|---|---|---|
| Landing, registro y login | Implementados | QA en móvil/escritorio |
| Free/Premium | Implementados | Probar límites y cambios de período |
| Links de pago mensual/anual | Configurados en `platform_settings` | Verificar que sean pagos únicos reales |
| Comprobante y aprobación manual | Implementados | Ejecutar ciclo completo con cuenta QA |
| Web Push | Variables VAPID en Preview y Production | Probar por dispositivo |
| WhatsApp Business API | Desactivada | No ofrecerla ni configurarla todavía |
| Suscripción automática Mercado Pago | Fuera del alcance | No utilizar el endpoint/webhook automático para ventas del piloto |
| Resend SMTP de Supabase Auth | Pendiente de validación | Seguir `RESEND_SUPABASE_SMTP_SETUP.md` |
| Google Analytics 4 | Código preparado, falta Measurement ID | Crear propiedad y agregar variable |
| Meta Pixel | Código preparado, falta Pixel ID | Crear Pixel y agregar variable |
| Consentimiento analítica/marketing | Implementado en Preview | Probar aceptación, rechazo y revocación |
| Turnstile | Código preparado y validación server-side | Configurar widget, secreto y Auth CAPTCHA |
| Sentry | Captura básica preparada | Crear proyecto e ingresar DSN |
| Privacidad y términos | Borradores creados con placeholders | Completar identidad legal y revisión jurídica |
| Migraciones | Historial no conciliado | Seguir runbook; no ejecutar SQL histórico |

## 3. Configuración externa requerida

### 3.1 Resend para correo de autenticación
Supabase Auth envía los mensajes de confirmación y recuperación. El proveedor SMTP personalizado se configura en Supabase Dashboard, no agregando solamente `RESEND_API_KEY` a Vercel.

Seguir `RESEND_SUPABASE_SMTP_SETUP.md`. La API Key de Resend se usa como contraseña SMTP y no debe exponerse al navegador. No habilitar notificaciones heredadas de prueba/vencimiento.

### 3.2 Google Analytics 4
En Vercel Preview y Production, cuando exista una propiedad:
- `NEXT_PUBLIC_GA4_MEASUREMENT_ID=G-XXXXXXXXXX`

El tag permanece bloqueado hasta aceptar analítica. Probar page_view y eventos definidos en `lib/analytics.ts`. No enviar datos de reserva ni identificadores personales.

### 3.3 Meta Pixel
En Vercel Preview y Production, cuando exista un Pixel:
- `NEXT_PUBLIC_META_PIXEL_ID=123456789012345`

El Pixel permanece bloqueado hasta aceptar marketing. No enviar nombres, correos, teléfonos, RUT, notas, IDs de reserva ni nombres de servicios. No considerar el envío de comprobante como compra; la activación administrativa es el evento que representa una conversión Premium real y aún no está instrumentada.

### 3.4 Cloudflare Turnstile + Supabase Auth CAPTCHA
Configurar:
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: clave pública del widget en Vercel Preview y Production.
- `TURNSTILE_SECRET_KEY`: secreto del widget en Vercel Preview y Production, nunca con prefijo `NEXT_PUBLIC_`.

Después activar CAPTCHA en Supabase Dashboard > Authentication > Bot and Abuse Protection, seleccionando Cloudflare Turnstile y cargando el mismo Secret Key. El componente de la aplicación pasa el token a Auth y los endpoints propios lo verifican server-side.

Seguir `TURNSTILE_SUPABASE_SETUP.md`. Mientras las variables no estén configuradas, la verificación opcional no se muestra; no afirmar que CAPTCHA está activo antes de completar Dashboard y Vercel.

### 3.5 Sentry
Configurar:
- `SENTRY_DSN`: DSN en entorno server.
- `NEXT_PUBLIC_SENTRY_DSN`: mismo DSN para captura de errores browser.

El reporter envía eventos mínimos mediante Sentry Envelope API; no incluye cuerpos HTTP, cookies, cabeceras, identidad del usuario ni mensajes de error que pudieran contener datos personales. Crear un proyecto Sentry, copiar el DSN de Client Keys, cargarlo en Preview y validar un error sintético antes de Production. La captura no sustituye los logs de Vercel y no debe bloquear funciones cuando Sentry no responda.

## 4. Limitación del firewall Vercel observada

El firewall está activo. La configuración vigente tiene una regla de rate limit para `POST /api/account/delete` (5 intentos por IP cada 10 minutos). Al intentar agregar reglas adicionales, Vercel devolvió `402 payment_required`: en el plan Hobby solo se permite una regla activa de rate limit.

No se alteró la regla de eliminación ni se debilitó su protección. Para el piloto se preparó:
- Endpoint propio `POST /api/booking/create` en vez de invocar el RPC de creación desde el navegador.
- Verificación Turnstile en server para crear reservas y enviar comprobantes.
- Límites estrictos de tamaño y validación de campos.
- Rate limits estándar de Supabase Auth para sus formularios.

**Mejora posterior:** si el tráfico y la inversión lo justifican, subir Vercel a Pro y agregar reglas WAF independientes para reserva pública y comprobantes. No se debe presentar el rate limit WAF de estas rutas como activo mientras el plan siga bloqueando la segunda regla.

## 5. Seguridad de base de datos

- Las tablas públicas tienen RLS habilitado y el acceso entre negocios se controla por políticas.
- Las funciones públicas de lectura de disponibilidad siguen expuestas intencionalmente para que los clientes puedan consultar horas.
- La creación de reservas se trasladó a un endpoint server-side con service_role; la revocación de EXECUTE directo para anon/authenticated se deja en `supabase/migration-proposals/20261231_public_booking_acl_after_proxy.sql`.
- **No ejecutar esa propuesta todavía:** primero desplegar y probar el endpoint en Preview y Production. Solo después de verificar la ruta productiva se revoca el acceso directo a los RPCs de creación.
- Habilitar protección de contraseñas filtradas y revisar mínimo de contraseña desde Supabase Dashboard. La aplicación exige 12 caracteres al crear o restablecer contraseña, pero no bloquea el login de cuentas antiguas.
- No exponer `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, SMTP passwords ni otros secretos en variables públicas o código cliente.

## 6. Privacidad y términos

Se crearon:
- `/privacidad`
- `/terminos`

Ambas páginas son borradores de trabajo. No publicarlas como documentos legales definitivos hasta completar razón social/nombre legal, RUT, domicilio, correo de contacto y revisión jurídica. Revisar especialmente tratamiento de RUT en el rubro salud, conservación, proveedores, solicitudes de derechos y claridad sobre IVA.

## 7. Migraciones: bloqueo de seguridad

El historial remoto observado al 31-12-2026 registra solo:
- `20261228024657 remote_schema`
- `20261230174159 booking_web_push_notifications`

No aparece en el árbol Git el archivo `20261228024657_remote_schema.sql`. Las migraciones de Premium manual y precios anuales sí existen en Git, pero no aparecen registradas en el historial remoto consultado, aunque sus tablas/columnas/funciones existen en la base actual.

No ejecutar:
- `supabase db push`
- `supabase db reset --remote`
- `supabase migration repair`
- SQL histórico de `migration-archive`

Seguir `MIGRATION_BASELINE_RUNBOOK.md`. Exportar y revisar el esquema remoto antes de crear una línea base ejecutable.

## 8. Validación antes de liberar
Ejecutar todos los escenarios de `QA_CHILE_PILOT.md` en Preview con datos ficticios. Adjuntar resultados de:
- Registro/confirmación/recuperación.
- Turnstile y límites de abuso.
- Reserva simultánea y control de Free.
- Pago único mensual/anual, comprobante, rechazo y aprobación.
- Push por dispositivo.
- RLS entre dos negocios.
- Consentimiento GA4/Meta.
- Captura Sentry.
- Responsive y accesibilidad.

La publicación requiere revisar el diff, build, TypeScript, Preview, resultados QA y estado de producción. Una compilación correcta por sí sola no equivale a aceptación funcional.
