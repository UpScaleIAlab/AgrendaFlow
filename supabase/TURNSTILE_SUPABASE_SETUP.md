# Cloudflare Turnstile y CAPTCHA de Supabase Auth

## Qué protege
El widget Turnstile se utiliza en:
- Registro e inicio de sesión.
- Recuperación de contraseña.
- Solicitud pública de reservas.
- Envío de comprobantes Premium.

Los endpoints propios verifican el token contra Cloudflare en el servidor. Supabase Auth verifica el token en sus propios endpoints cuando se activa CAPTCHA en el Dashboard.

## 1. Crear widget en Cloudflare
1. Abre Cloudflare Dashboard → Turnstile.
2. Crea un widget administrado para `fmdigitalgrowth.cl`.
3. Autoriza también `www.fmdigitalgrowth.cl`.
4. Añade el dominio exacto de la Preview de Vercel que utilizarás para pruebas y, si corresponde, `localhost` para desarrollo.
5. Copia Site Key y Secret Key.

No publiques el Secret Key ni lo incluyas en código o capturas.

## 2. Variables Vercel
En Project Settings → Environment Variables:
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: Site Key del widget, Preview y Production.
- `TURNSTILE_SECRET_KEY`: Secret Key del widget, Preview y Production; solo servidor.

Realiza un redeploy del entorno correspondiente después de guardar variables. No reutilices las claves de prueba para producción.

## 3. Activar CAPTCHA en Supabase Auth
En Supabase Dashboard → Authentication → Bot and Abuse Protection:
1. Activa Enable CAPTCHA protection.
2. Selecciona Cloudflare Turnstile.
3. Pega el Secret Key del mismo widget.
4. Guarda la configuración.

Supabase CAPTCHA cubre sign-in, sign-up y recuperación de contraseña. La aplicación pasa el token desde el componente visible.

## 4. Validación server-side
Los endpoints `/api/booking/create` y `/api/billing/manual-payment` llaman a Cloudflare Siteverify antes de escribir datos. Si se configura una de las dos variables de Turnstile pero falta la otra, el endpoint falla cerrado y devuelve un error de configuración; no acepta el envío sin validar.

## 5. QA
- [ ] Widget se muestra en Preview cuando Site Key está definida.
- [ ] Sin resolver el reto no se puede registrar ni enviar el comprobante.
- [ ] Un token válido es aceptado por el endpoint.
- [ ] Un token expirado, repetido o inválido es rechazado.
- [ ] Un error de red con Cloudflare no permite escribir la reserva/comprobante.
- [ ] El formulario sigue funcionando si Turnstile está completamente deshabilitado (ambas variables ausentes) en entornos de desarrollo controlados.
- [ ] Verificar que la CSP permite el script, el frame y la conexión a `challenges.cloudflare.com`.

## 6. Vercel WAF
El firewall del proyecto está en plan Hobby y admite una sola regla activa de rate limit. La regla actual protege `POST /api/account/delete`. Para reglas independientes de reserva y comprobantes se necesitaría una mejora de plan. Turnstile es una protección anti-bot adicional, no sustituye por completo un rate limit por IP.
