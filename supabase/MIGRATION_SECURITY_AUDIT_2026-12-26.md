# FM Digital Growth — auditoría de migraciones y seguridad

**Fecha:** 26 de diciembre de 2026  
**Rama revisada:** \`fix/free-premium-reconciliation-0033\`  
**Proyecto Supabase:** AgendaFlow  
**Producción Vercel:** sin cambios por esta revisión

## 1. Registro real de migraciones en Supabase

El historial remoto contiene estas tres versiones:

| Versión registrada | Migración |
|---|---|
| 20261226141337 | Free-first / Premium, referidos y compatibilidad de reservas (033) |
| 20261226141839 | Restricción del helper de disponibilidad (034) |
| 20261226145337 | Hardening de seguridad de base de datos (035) |
| 20261226150456 | Privilegios predeterminados seguros para objetos futuros (036) |
| 20261226150832 | Sin grants destructivos automáticos para service_role en tablas futuras (037) |
| 20261226150456 | Privilegios predeterminados seguros para objetos futuros (036) |

**Ninguna versión 0001–0032 aparece registrada** en \`supabase_migrations.schema_migrations\`. Esto no demuestra que las migraciones no se hayan ejecutado: el esquema real contiene efectos de muchas de ellas. Significa que no existe una trazabilidad fiable por versión para el tramo histórico.

### Anomalías del repositorio

- Están presentes los archivos 0001–0018 y 0022–0032.
- No existen archivos 0019, 0020 ni 0021.
- Hay dos migraciones distintas con prefijo 0009: \`0009_rls_tenant_hardening.sql\` y \`0009_trial_period_fifteen_days.sql\`.
- El archivo 0026 se restauró en la rama al contenido original. Los cambios posteriores del modelo Free se mantienen en migraciones nuevas.
- La migración 0032 refleja solo parte de su contenido en la base: la estructura de profesionales, las agendas individuales, los RPC de reserva y algunos límites estaban presentes, pero las reglas Free-first no estaban completas antes de 033.

**Recomendación de reconciliación:** no insertar versiones 0001–0032 en el registro de forma especulativa. Primero se necesita una línea base del esquema remoto y una comparación de cada archivo histórico con sus efectos reales. Los huecos y el duplicado 0009 deben resolverse en el repositorio sin reescribir migraciones que ya se utilizaron.

## 2. Controles de seguridad aplicados

### Base de datos

- RLS está habilitado en las 16 tablas de aplicación del esquema public revisadas.
- La migración 036 revocó privilegios predeterminados de escritura, truncado, referencia, trigger y ejecución para PUBLIC, anon y authenticated sobre futuros objetos creados por el rol postgres en public. Se creó y descartó una tabla de prueba dentro de la migración para verificar que anon/authenticated no reciban SELECT, TRUNCATE, TRIGGER ni MAINTAIN.
- Los helpers de autorización por negocio se movieron a un esquema \`private\` no expuesto por la API.
- Las políticas de negocios, clientes, servicios, citas, profesionales, horarios y bloqueos utilizan el helper privado.
- Se revocó el acceso directo de clientes a helpers internos de plan, profesional, servicio y disponibilidad.
- Los checks de rol en funciones privilegiadas se modernizaron para validar el claim firmado \`auth.jwt() ->> 'role'\`, en vez de \`auth.role()\`.
- Las funciones SECURITY DEFINER mantienen \`search_path\` explícito.
- La extensión \`btree_gist\` se movió de public a extensions.
- El bucket público de logos conserva lectura pública, pero solo admite PNG, JPEG y WebP; se retiró SVG de los tipos aceptados.
- Los datos de pago, tareas de eliminación, administración y avisos heredados permanecen con RLS y sin grants de lectura/escritura para anon o authenticated.

### Aplicación web y APIs

- CSP con nonce aleatorio por solicitud en Proxy de Next.js; se eliminó el uso de \`unsafe-inline\` para scripts.
- Se mantiene HSTS, \`X-Content-Type-Options: nosniff\`, \`X-Frame-Options: DENY\`, Referrer Policy y Permissions Policy.
- Se deshabilitó el encabezado \`X-Powered-By\`.
- El endpoint de eliminación comprueba la contraseña en servidor, además de requerir sesión, origen válido y confirmación escrita.
- El endpoint de creación de checkout Mercado Pago valida el origen de la petición.
- El webhook de Mercado Pago mantiene verificación de firma y activación de plan solamente tras comprobar un pago aprobado.
- La interfaz de registro requiere ahora contraseñas de al menos 12 caracteres.

## 3. Pruebas ejecutadas

| Prueba | Resultado |
|---|---|
| Verificación estructural 033–036 | PASS |
| Aislamiento RLS entre dos negocios, dos direcciones y nueve tablas por identidad | 18/18 PASS |
| Alta nueva Free y creación de profesional predeterminado | PASS |
| Registro de referido durante el alta | PASS |
| Reserva pública por RPC legado | PASS |
| Reserva pública por RPC con profesional explícito | PASS |
| Primer pago confirmado en función de base de datos | PASS |
| Segundo procesamiento del mismo pago | Rechazado sin duplicar el ledger ni el crédito |
| Comprobación de limpieza de pruebas | Cero usuarios, clientes, citas y pagos de prueba persistentes |

Las pruebas de alta, reserva y pago se ejecutaron dentro de transacciones terminadas en \`ROLLBACK\`. No dejaron datos de prueba persistentes.

## 4. Protección perimetral Vercel

- Firewall de Vercel habilitado.
- Regla específica para `POST /api/account/delete`: máximo 5 solicitudes por IP en una ventana de 10 minutos; las excedentes se deniegan.
- Esta es la única regla de rate limit del plan Hobby. Vercel incluye 1 millón de solicitudes permitidas; el uso por encima de ese nivel puede generar cobro variable de US$0,50 por millón de solicitudes permitidas. (documentación de Vercel: https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)
- La configuración de reglas administradas OWASP/CRS no pudo elevarse de `log` a `deny`: la API devolvió `402 payment_required` porque el conjunto OWASP Core Ruleset requiere una opción de facturación habilitada. No se cambió el plan ni se generó un cargo. Las reglas `sqli`, `xss` y `rce` quedan en registro, no en bloqueo.

## 5. Advertencias que permanecen

### Advertencias intencionales del asesor

Supabase sigue señalando cinco funciones SECURITY DEFINER accesibles a anon/authenticated: \`get_public_booking_data\`, los dos overloads de \`create_public_appointment\` y los dos overloads de \`create_public_appointment_with_notification_token\`. Son los RPC públicos del proceso de reserva. Se mantienen expresamente para que los clientes puedan consultar disponibilidad y reservar. No se debe ocultar esa advertencia revocando el acceso y rompiendo la reserva pública.

Cinco tablas de uso exclusivo de service_role aparecen como RLS habilitado sin políticas. Es el comportamiento deny-by-default previsto: los roles de navegador tampoco tienen grants sobre esas tablas.

### Acción manual pendiente en Supabase Auth

El asesor informa que la protección contra contraseñas filtradas está desactivada. Debe habilitarse en Supabase Dashboard, sección Authentication / Password Security. También debe configurarse allí una longitud mínima de contraseña de 12 caracteres para que la política se aplique en el servidor y no solo en el formulario web.

### Controles operativos pendientes

- La regla de rate limit aplicada protege la eliminación de cuentas; registro, login y reservas públicas todavía no tienen cuotas por endpoint a nivel WAF. El Firewall mantiene la mitigación DDoS predeterminada de Vercel.
- Decidir si se exigirá MFA para operadores con permisos administrativos.
- La Preview ya compiló y respondió 200 en `/`, `/login` y `/cuenta/eliminar`; se comprobaron nonces diferentes por solicitud y los headers de seguridad.
- Activar la protección contra contraseñas filtradas en Supabase Auth Dashboard; establecer ahí mínimo de 12 caracteres.
- Evaluar, con autorización de facturación del titular del equipo, habilitar OWASP Core Ruleset en modo bloqueo. Vercel devolvió 402 al intentar cambiar las reglas administradas CRS; no se alteró el plan.
- Reconciliar el historial 0001–0032 antes de considerar la cadena de migraciones completamente trazable.
- Habilitar protección contra contraseñas filtradas y longitud mínima 12 en Supabase Auth Dashboard.
- OWASP Core Ruleset en bloqueo requiere habilitar una opción de facturación; quedó sin activar después de una respuesta `402 payment_required`.

## 6. Alcance

La seguridad absoluta no existe. La arquitectura actual añade defensa en profundidad en RLS, permisos SQL, funciones privilegiadas, validación de origen, CSP, webhook de pagos y reautenticación de borrado. Esta auditoría no sustituye una prueba de penetración externa ni una revisión de configuración de Auth, WAF, secretos y monitoreo.
