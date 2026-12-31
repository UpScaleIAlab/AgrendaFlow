import Link from 'next/link';

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#F5F7F4] px-4 py-10 sm:px-6 sm:py-14">
      <article className="panel mx-auto max-w-3xl p-5 sm:p-9">
        <Link href="/" className="text-xs font-semibold text-[#397D78] underline underline-offset-2">Volver al inicio</Link>
        <p className="eyebrow mt-6">FM Digital Growth · Chile</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Términos del servicio</h1>
        <p className="mt-2 text-xs text-[#718087]">Versión de trabajo 2026-12-31 · Requiere completar datos legales y revisión antes de su publicación definitiva.</p>
        <div className="mt-6 rounded-xl border border-[#E8DCC4] bg-[#FBF7ED] p-4 text-xs leading-5 text-[#786B53]">
          Operador pendiente: [RAZÓN SOCIAL O NOMBRE LEGAL], RUT [RUT], domicilio [DOMICILIO] y correo [CORREO DE CONTACTO].
        </div>
        <div className="mt-7 space-y-6 text-sm leading-7 text-[#53666A]">
          <section><h2 className="text-lg font-semibold text-[#172B3A]">1. Alcance del servicio</h2><p>FM Digital Growth es una herramienta online para configurar servicios, horarios y disponibilidad, publicar un enlace de reservas y administrar solicitudes. El servicio no garantiza que los clientes realicen reservas ni que el negocio obtenga ventas o ingresos determinados.</p></section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">2. Cuenta y responsabilidades</h2><p>La persona titular debe entregar información correcta, mantener sus credenciales protegidas y administrar el acceso de sus dispositivos. Es responsable de los servicios, precios, horarios, profesionales, condiciones de atención y comunicaciones que publique para sus clientes.</p></section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">3. Plan Free</h2><p>Las nuevas cuentas comienzan en Free sin costo, tarjeta ni vencimiento de prueba. Incluye una agenda, hasta 3 servicios activos, 1 profesional y hasta 50 nuevas reservas al mes. Si se alcanza el límite, la agenda puede dejar de aceptar nuevas solicitudes hasta el siguiente período o hasta ampliar a Premium.</p></section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">4. Plan Premium y pagos</h2><p>Premium amplía la capacidad de servicios, profesionales y reservas y permite ocultar la marca de FM Digital Growth en la página pública. El precio vigente para Chile es $7.990 CLP por 30 días o $90.000 CLP por 12 meses. El precio y los impuestos aplicables se deben mostrar antes de pagar.</p>
            <p>El pago se realiza mediante un enlace de pago único de Mercado Pago. Después de pagar, la persona titular debe volver a su cuenta, adjuntar una captura del comprobante y enviar la solicitud. El equipo de FM Digital revisará la operación y, si el pago queda validado, activará Premium manualmente por el período elegido. Enviar un comprobante no equivale a aprobación. No existen cobros ni renovaciones automáticas; al finalizar el período, la persona decide si vuelve a contratar.</p>
          </section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">5. Reservas y confirmaciones</h2><p>Una solicitud creada desde el enlace público queda pendiente hasta que el negocio la revise y confirme. El negocio es responsable de verificar la solicitud, contactar al cliente cuando corresponda y mantener actualizados sus horarios y disponibilidad. La agenda no sustituye un contrato entre el negocio y el cliente ni garantiza la prestación del servicio.</p></section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">6. Uso permitido</h2><p>No se permite utilizar la plataforma para actividades ilícitas, enviar contenido abusivo, intentar acceder a cuentas o datos ajenos, interferir con la infraestructura o registrar información de terceros sin la base legal o autorización que corresponda. No introduzcas diagnósticos, fichas clínicas ni datos sensibles innecesarios en las notas de una reserva.</p></section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">7. Disponibilidad y soporte</h2><p>Se realizan esfuerzos razonables para mantener la plataforma disponible y corregir fallas, pero pueden existir interrupciones por mantenimiento, proveedores externos, conectividad o incidentes. No se ofrece un SLA de disponibilidad para este piloto. Los canales de soporte y horarios se informarán en la página de contacto.</p></section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">8. Datos personales</h2><p>El tratamiento de datos se explica en la <Link href="/privacidad" className="font-semibold text-[#397D78] underline underline-offset-2">Política de privacidad</Link>. El negocio es responsable de informar a sus clientes sobre el uso de los datos que solicita para gestionar sus reservas.</p></section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">9. Suspensión y cierre</h2><p>Podemos limitar o suspender el acceso cuando sea necesario para proteger la seguridad del servicio, investigar un uso indebido o atender obligaciones legales. La persona titular puede solicitar la eliminación de su cuenta desde la sección de configuración, considerando los datos que deban conservarse por obligación legal.</p></section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">10. Cambios y contacto</h2><p>Las modificaciones de estos términos se publicarán en esta página con su fecha de vigencia. Para consultas escribe a [CORREO DE CONTACTO]. Estos términos se preparan para la etapa piloto en Chile y deben recibir revisión legal antes de su aceptación definitiva.</p></section>
        </div>
        <p className="mt-8 border-t border-[#E2E9E5] pt-4 text-[11px] text-[#718087]">Borrador operativo, no asesoría legal ni documento final. Completar los datos del operador y revisar la inclusión del IVA antes del lanzamiento.</p>
      </article>
    </main>
  );
}
