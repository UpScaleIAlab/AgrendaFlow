# Programa de referidos — puesta en marcha

## Qué incorpora

- Código único por negocio y enlace `/registro?ref=CODIGO`.
- Asociación del nuevo registro en el trigger de Supabase; el navegador no puede cambiar el recomendador después.
- Bloqueo de autorreferidos por mismo correo y de referidos duplicados por negocio.
- Panel privado en `/dashboard/referidos`, con contadores y estados.
- Un mes (30 días) de beneficio por referido cuyo primer pago haya sido confirmado.
- Si el negocio que recomienda sigue en prueba, los 30 días se agregan automáticamente a su prueba.
- Si ya tiene una suscripción recurrente, el crédito se acumula y se coordina su aplicación con soporte. No se modifica ni pausa automáticamente una suscripción ya cobrada.

## Aplicar en Supabase

1. Abre **Supabase → SQL Editor**.
2. Ejecuta una sola vez `supabase/migrations/0027_referral_program.sql`.
3. Comprueba que existan las tablas `business_referrals` y `business_referral_credits`, y que `businesses.referral_code` tenga un código para los negocios actuales.

No se debe ejecutar manualmente la función `agendaflow_confirm_referral_first_payment`; está restringida al rol `service_role` y se invoca desde el webhook confiable.

## Mercado Pago: requisito para confirmar el pago

El webhook solo libera el beneficio cuando consulta el recurso de pago y Mercado Pago devuelve `status = approved`. No se debe otorgar por registro, por el vencimiento de la prueba ni solo porque la suscripción aparezca autorizada.

**Importante:** la documentación de Mercado Pago indica que los planes creados desde el panel de Planes de suscripción y sus enlaces de checkout no envían webhooks a la aplicación. Para recibir eventos de suscripciones, cobros y pagos, el plan debe integrarse mediante API. Si el enlace actual de FM Digital Growth corresponde a un plan creado desde el panel, los pagos de esos clientes no activarán automáticamente el premio hasta migrar ese checkout a un plan integrado por API.

Configura en Mercado Pago las notificaciones de suscripción/cobro y pago hacia:

```
https://www.fmdigitalgrowth.cl/api/webhooks/mercadopago
```

El endpoint verifica la firma y consulta el recurso de pago en la API antes de calificar el referido.

## Validación de extremo a extremo

1. Entra con un negocio ya existente y abre **Dashboard → Referidos**.
2. Copia el enlace, ábrelo en una ventana privada y completa un registro de prueba.
3. Confirma en Supabase que se creó una fila `registered` en `business_referrals`.
4. Completa un pago real o uno de prueba de Mercado Pago con el plan/API configurado.
5. Verifica que el referido pase a `qualified` y se cree un crédito de un mes.
6. Si el recomendador está en prueba, confirma que `trial_ends_at` aumentó 30 días. Si está activo, verifica que el crédito permanezca como `available` hasta coordinar su aplicación.

No uses pagos reales para pruebas técnicas. No promociones a producción hasta verificar el evento de pago en un entorno controlado.
