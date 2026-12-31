# Programa de referidos — puesta en marcha

## Qué incorpora

- Código único por negocio y enlace `/registro?ref=CODIGO`.
- Asociación del nuevo registro en el trigger de Supabase; el navegador no puede asignar o cambiar el recomendador después.
- Prevención de autorreferidos por mismo correo y de doble atribución por negocio.
- Panel privado `/dashboard/referidos`, con actividad, estados y meses disponibles/aplicados.
- Un mes (30 días) de beneficio por referido cuyo primer pago haya sido confirmado.
- Si el recomendador sigue en prueba, los 30 días se agregan a su prueba.
- Si ya tiene una suscripción recurrente, el crédito se acumula y se coordina su aplicación. No se altera un cobro recurrente sin una operación segura de Mercado Pago.

## Aplicar en Supabase

1. Ejecuta una sola vez `supabase/migrations/0027_referral_program.sql`.
2. La migración requiere las tablas base de businesses y auth.users y las columnas de suscripción existentes.
3. Comprueba las tablas `business_referrals` y `business_referral_credits`, y que `businesses.referral_code` tenga código.

La activación de premios ocurre desde el webhook de pago, mediante funciones restringidas a `service_role`. No se debe ejecutar manualmente la función `agendaflow_confirm_referral_first_payment`.

## Confirmación del primer pago

El checkout crea suscripciones pendientes desde la API de Mercado Pago y guarda el ID de preapproval en el negocio. El webhook consulta el cobro asociado y solo libera el beneficio cuando el recurso de pago devuelve `status = approved`.

Configura los eventos de Mercado Pago **Planes y suscripciones** y **Pagos** hacia:

```
https://www.fmdigitalgrowth.cl/api/webhooks/mercadopago
```

La aplicación debe usar credenciales asociadas a la misma integración que recibirá las notificaciones. La migración 0028 agrega `mp_last_payment_id` y la función `agendaflow_apply_confirmed_subscription_payment` para impedir que un webhook repetido extienda nuevamente el mismo periodo o cree otro crédito.

## Validación

1. Abre Dashboard → Referidos con un negocio de prueba.
2. Copia el enlace y regístrate desde una ventana privada con otro correo.
3. Confirma que se creó una fila `registered` en `business_referrals`.
4. Completa el pago de prueba usando la integración API y el evento de Mercado Pago.
5. Comprueba que la invitación cambie a `qualified` y que exista un crédito de un mes.
6. Repite la entrega del mismo webhook: no debe extender un segundo mes ni crear un segundo crédito.

No uses pagos reales para probar. Los créditos de negocios que ya pagan necesitan una operación específica para postergar cobros futuros; mientras no exista esa integración, permanecen disponibles para aplicación coordinada.
