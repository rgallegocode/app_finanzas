export interface PrivacyText {
  updated: string;
  intro: string;
  sections: { title: string; body: string[] }[];
}

/** Texto de la política de privacidad (es). Se muestra en /privacidad. */
export const privacyEs: PrivacyText = {
  updated: '2026-11-23',
  intro:
    'Ducado es una aplicación de código abierto para apuntar gastos personales. Está diseñada para que nadie, ni siquiera quien la desarrolla, pueda ver tus datos.',
  sections: [
    {
      title: 'Qué datos usa la app',
      body: [
        'Los gastos, gastos recurrentes, presupuestos, categorías, ingresos e inversiones que tú introduces.',
        'Un token de acceso temporal de Google (dura una hora) para poder leer y escribir tu hoja de cálculo, y el identificador y email de tu cuenta de Google para no mezclar datos si cambias de cuenta en el mismo dispositivo.',
      ],
    },
    {
      title: 'Dónde se guardan',
      body: [
        'En una hoja de cálculo llamada «Finanzas App» dentro de tu propio Google Drive.',
        'En tu dispositivo (IndexedDB del navegador), como copia local para que la app funcione sin conexión y abra al instante.',
        'Tus gastos y tu hoja no pasan por ningún servidor ni base de datos de la app: tu navegador habla directamente con Google. El código es público y puedes comprobarlo.',
        'Para no pedirte permiso cada hora, un pequeño servicio de la app (en Cloudflare Workers) guarda cifrado el permiso de renovación que da Google al iniciar sesión, junto al identificador de tu cuenta, y lo usa solo para obtener nuevos tokens de acceso de una hora. Si quitas el acceso de la app desde tu cuenta de Google, ese permiso deja de valer.',
      ],
    },
    {
      title: 'Qué permisos pide a Google',
      body: [
        'Solo el permiso «drive.file»: la app únicamente puede ver y modificar los archivos que ella misma ha creado. No puede leer el resto de tu Drive, tu correo ni ningún otro dato.',
        'Además, «openid», que solo identifica tu cuenta de Google, para que el servicio de renovación sepa a qué cuenta pertenece cada permiso.',
      ],
    },
    {
      title: 'Analítica y terceros',
      body: [
        'No hay analítica, cookies de seguimiento, publicidad ni servicios de terceros más allá de Google (inicio de sesión y Google Sheets), GitHub Pages, que sirve los archivos de la app, y Cloudflare, donde funciona el servicio de renovación del permiso.',
        'Los datos de Google obtenidos a través de sus APIs se usan solo para ofrecerte la funcionalidad de la app, conforme a la Política de datos de usuario de los servicios de API de Google, incluidos los requisitos de uso limitado.',
      ],
    },
    {
      title: 'Cómo borrar tus datos o revocar el acceso',
      body: [
        'Desde Ajustes puedes borrar los datos guardados en tu dispositivo y cerrar sesión.',
        'Para borrar los datos de la nube, elimina la hoja «Finanzas App» de tu Google Drive.',
        'Para revocar el acceso de la app a tu cuenta, entra en myaccount.google.com/permissions (Seguridad → Aplicaciones de terceros con acceso a la cuenta), busca Ducado y pulsa «Quitar acceso».',
      ],
    },
    {
      title: 'Modo demo',
      body: [
        'El modo demo usa datos inventados guardados solo en tu navegador y no se conecta a Google.',
      ],
    },
    {
      title: 'Contacto',
      body: ['Para cualquier duda, abre una issue en el repositorio de GitHub del proyecto.'],
    },
  ],
};
