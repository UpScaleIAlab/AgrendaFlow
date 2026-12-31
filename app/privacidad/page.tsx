import Link from 'next/link';
import { PrivacyPreferencesButton } from '@/components/privacy-preferences-button';

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#F5F7F4] px-4 py-10 sm:px-6 sm:py-14">
      <article className="panel mx-auto max-w-3xl p-5 sm:p-9">
        <Link href="/" className="text-xs font-semibold text-[#397D78] underline underline-offset-2">Volver al inicio</Link>
        <p className="eyebrow mt-6">FM Digital Growth · Chile</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Política de privacidad</h1>
        <p className="mt-2 text-xs text-[#718087]">Versión de trabajo 2026-12-31 · Debe completarse y revisarse antes de publicarse como política definitiva.</p>
        <div className="mt-6 rounded-xl border border-[#E8DCC4] bg-[#FBF7ED] p-4 text-xs leading-5 text-[#786B53]">
          <strong>Datos del responsable pendientes:</strong> reemplazar antes del lanzamiento los campos [RAZÓN SOCIAL O NOMBRE LEGAL], [RUT], [DOMICILIO] y [CORREO DE PRIVACIDAD]. No publiques esta versión mientras sigan los campos entre corchetes.
        </div>
        <div className="mt-7 space-y-6 text-sm leading-7 text-[#53666A]">
          <section><h2 className="text-lg font-semibold text-[#172B3A]">1. Quién trata los datos</h2>
            <p>FM Digital Growth es un servicio desarrollado y operado por [RAZÓN SOCIAL O NOMBRE LEGAL], RUT [RUT], con domicilio en [DOMICILIO], Chile. Para consultas sobre privacidad o ejercicio de derechos, escribe a [CORREO DE PRIVACIDAD].</p>
          </section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">2. Qué información podemos tratar</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Datos de cuenta: correo electrónico, identificador de usuario y datos necesarios para iniciar sesión y recuperar el acceso.</li>
              <li>Datos del negocio: nombre, actividad, teléfono de contacto, dirección web pública (slug), horarios, servicios, precios y profesionales.</li>
              <li>Datos de reservas: nombre y teléfono del cliente, fecha y hora solicitadas, servicio, profesional y notas que el negocio decida registrar.</li>
              <li>En negocios que seleccionan el rubro salud, el formulario solicita RUT. No se debe utilizar el campo de notas para registrar diagnósticos, fichas clínicas ni antecedentes clínicos innecesarios.</li>
              <li>Datos de pagos Premium: modalidad elegida, importe, referencia o nota aportada, comprobante de pago y resultado de la revisión administrativa.</li>
              <li>Datos técnicos: registros de seguridad, identificadores de suscripción de notificaciones Push y preferencias de privacidad, cuando estén habilitadas.</li>
            </ul>
          </section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">3. Para qué utilizamos la información</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Crear y proteger la cuenta del negocio.</li>
              <li>Mostrar la agenda pública, consultar disponibilidad, registrar solicitudes y permitir que el negocio las gestione.</li>
              <li>Administrar límites Free/Premium, revisar comprobantes y activar manualmente los períodos Premium pagados.</li>
              <li>Atender solicitudes de soporte, prevenir fraude, mantener la seguridad y resolver incidentes técnicos.</li>
              <li>Enviar avisos Push si la persona titular los activa en un dispositivo compatible.</li>
              <li>Medir visitas y campañas con Google Analytics 4 o Meta Pixel solamente cuando la persona visitante otorgue el consentimiento opcional correspondiente.</li>
            </ul>
          </section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">4. Proveedores tecnológicos</h2>
            <p>Para operar el servicio podemos utilizar proveedores de infraestructura, almacenamiento, autenticación, hosting, pagos, correo y analítica, entre ellos Supabase, Vercel, Mercado Pago, Resend, Google y Meta. Solo se habilitarán las integraciones necesarias para la función correspondiente. Los proveedores reciben la información técnica o comercial necesaria para prestar sus servicios; no se deben enviar nombres, teléfonos, RUT ni notas de reservas a herramientas publicitarias o de analítica.</p>
          </section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">5. Cookies y medición</h2>
            <p>La autenticación y las funciones esenciales utilizan almacenamiento técnico necesario. Google Analytics 4 y Meta Pixel permanecen deshabilitados hasta que la persona visitante acepte analítica o marketing, respectivamente. La preferencia puede cambiarse desde el control siguiente.</p>
            <PrivacyPreferencesButton/>
          </section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">6. Acceso, conservación y seguridad</h2>
            <p>El acceso a la información de cada negocio está separado por cuenta y protegido mediante controles de autenticación y permisos. Los comprobantes de pago se almacenan en un espacio privado. Conservamos los datos mientras la cuenta esté activa y durante el tiempo razonablemente necesario para prestar el servicio, resolver controversias, cumplir obligaciones legales aplicables y mantener registros de seguridad. El plazo concreto de conservación debe definirse en el procedimiento interno y aplicarse de forma consistente.</p>
          </section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">7. Tus derechos y solicitudes</h2>
            <p>Puedes solicitar información, actualización, corrección o eliminación de los datos personales que correspondan, sujeto a las obligaciones legales de conservación y a la verificación de identidad. Para hacerlo, escribe a [CORREO DE PRIVACIDAD] indicando la cuenta y la solicitud. La eliminación de una cuenta desde la plataforma inicia el proceso descrito en la aplicación; no reemplaza una solicitud respecto de datos que deban conservarse por obligación legal.</p>
          </section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">8. Datos de terceros</h2>
            <p>El negocio que publica una agenda decide qué servicios ofrece y registra datos de sus clientes. Ese negocio debe informar a sus clientes que sus datos se utilizarán para gestionar la reserva y debe contar con la base legal o autorización que corresponda. FM Digital Growth proporciona la herramienta de gestión y no autoriza el uso de datos para finalidades ajenas a la reserva.</p>
          </section>
          <section><h2 className="text-lg font-semibold text-[#172B3A]">9. Cambios de esta política</h2>
            <p>Publicaremos la versión vigente en esta página e indicaremos su fecha. Si un cambio afecta materialmente la finalidad o forma del tratamiento, se informará a las personas usuarias por los medios disponibles y se solicitará una nueva aceptación cuando corresponda.</p>
          </section>
        </div>
        <p className="mt-8 border-t border-[#E2E9E5] pt-4 text-[11px] text-[#718087]">Borrador operativo. Requiere completar los datos del responsable y revisión legal antes de anunciar el lanzamiento público.</p>
      </article>
    </main>
  );
}
