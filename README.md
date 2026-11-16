<img src="public/logo.png" width="96" alt="Logo de Ducado: una ardilla abrazando un ducado de oro">

# Ducado

## Cómo se usa

1. Abre **[rgallegocode.github.io/app_finanzas](https://rgallegocode.github.io/app_finanzas/)**.
2. Pulsa **Entrar con Google**. Ya está: no hay que instalar ni configurar nada.

Opcional: en el móvil, «Añadir a pantalla de inicio» para tenerla como una app. ¿Solo quieres curiosear? Pulsa «Probar la demo».

---

**PWA offline-first de finanzas personales (React, TypeScript) con sincronización sin conflictos sobre Google Sheets API y OAuth en cliente; coste de infraestructura 0 €.**

Apunta un gasto en menos de 5 segundos, mira en qué se te va el dinero cada mes, fija un objetivo de ahorro y sigue tus fondos indexados con precios que se actualizan solos. Tus datos se guardan en una hoja de cálculo **de tu propio Google Drive**: la app no tiene servidor ni base de datos, así que nadie (ni siquiera quien la desarrolla) puede verlos.

<p>
  <img src="docs/screenshots/light-2-home.webp" width="200" alt="Inicio: total del mes, gasto por categoría y presupuesto restante">
  <img src="docs/screenshots/light-3-add.webp" width="200" alt="Añadir gasto: importe, categoría y guardar">
  <img src="docs/screenshots/light-5-budget.webp" width="200" alt="Presupuesto por categoría con barras de progreso">
  <img src="docs/screenshots/dark-6-recurring.webp" width="200" alt="Gastos recurrentes en modo oscuro">
</p>

## Qué hace

- **Apuntar rápido, con una mano:** importe → categoría → ✓ del teclado. El teclado numérico se abre solo, elegir categoría no lo cierra y el botón Guardar queda pegado encima del teclado. Las categorías salen ordenadas por uso.
- **Inicio:** total gastado en el mes, lo que queda de presupuesto, gasto por categoría y lista de gastos por día (toca para editar, desliza para borrar con opción de deshacer).
- **Detalles del mes:** gasto por categoría en un gráfico circular ordenado de mayor a menor (cada porción con su propio color; toca una para ver sus gastos), presupuesto, ahorro, evolución y gastos hormiga.
- **Tu dinero:** indica una vez el saldo de tus cuentas y se actualiza solo con lo que apuntas; se suma al valor de tus inversiones.
- **Presupuesto:** un importe por categoría y mes, con barras verde / ámbar / rojo y porcentaje. Botón para copiar el del mes anterior.
- **Recurrentes:** alquiler, Spotify, suscripciones de IA… mensuales, anuales o semanales. Se generan solos cada periodo y ves el total comprometido al mes y al año, ordenables por coste anual. Las suscripciones antiguas preguntan «¿Sigues usándola?».
- **Ingresos y ahorro:** apunta tu nómina y ve cuánto ahorras y en qué porcentaje. Lo que inviertes cuenta como ahorro.
- **Objetivo de ahorro («págate primero»):** un % de tus ingresos o una cantidad fija. Inicio te dice **cuánto puedes gastar este mes** y **cuánto al día** hasta fin de mes, descontando los recurrentes que faltan por cobrar.
- **Avisos de presupuesto** al guardar un gasto: «Restaurantes: llevas el 90 % del presupuesto y faltan 12 días».
- **Tasa de ahorro:** gráfica del % que ahorras cada mes en los últimos 12 meses, con tu media y tu objetivo.
- **Evolución de gastos:** gasto de los últimos 6 meses, comparación con el mes anterior _a estas alturas_ y categorías que más suben frente a tu media.
- **Gastos hormiga:** los gastos pequeños y frecuentes proyectados a un año («Cafés: 3,5 veces por semana = 520 € al año»).
- **Búsqueda** de gastos en todo el historial por nota, categoría o importe.
- **Inversiones:** fondos indexados, ETF y ETP (por ejemplo, de MyInvestor) con valor actual, ganancia, rentabilidad anual (TIR), peso en la cartera y una proyección hasta 30 años con gráfica, aportación y rentabilidad ajustables. Los precios se actualizan solos.
- **Sincronización automática:** si falla la red o Google da un error puntual, se reintenta sola (10 s, 30 s, 1 min…), y el permiso de Google, que dura una hora, se renueva al tocar la pantalla cuando está a punto de caducar. «Volver a conectar» (icono rojo junto al mes) solo aparece si Google necesita que confirmes algo.
- **Funciona sin conexión** y se instala como app en el móvil.
- **Pensada para el móvil:** sin desplazamiento lateral, campos de fecha que caben en pantalla y hojas (como «Indicar saldo») que suben por encima del teclado.
- **Exporta a CSV** gastos, ingresos e inversiones, y abre tus datos directamente en Google Sheets.
- Modo claro y oscuro, accesible con teclado y lector de pantalla.

## Privacidad

- La app es una web estática alojada en GitHub Pages. Tu navegador habla **directamente** con Google.
- Pide solo el permiso `drive.file`: puede ver **únicamente la hoja que ella misma crea**, nunca el resto de tu Drive.
- Sin analítica, sin cookies de seguimiento, sin terceros.
- Política completa: [/privacidad](https://rgallegocode.github.io/app_finanzas/privacidad).

## Cómo funciona la sincronización

```mermaid
sequenceDiagram
    autonumber
    participant UI as Interfaz (React)
    participant IDB as IndexedDB (dispositivo)
    participant Sync as Motor de sync
    participant GS as Google Sheet del usuario

    UI->>IDB: Guardar gasto (UUID, modificadoEn) + cola de pendientes
    Note over UI,IDB: La interfaz se actualiza al instante, con o sin conexión
    IDB-->>Sync: aviso de cambio (agrupado 1 s)
    Sync->>GS: values.batchGet de todas las pestañas
    GS-->>Sync: filas
    Sync->>Sync: quitar ids duplicados + fusionar por id (gana el modificadoEn mayor)
    Sync->>IDB: aplicar cambios remotos, generar cobros recurrentes
    Sync->>GS: filas nuevas con values.append, cambios en su fila exacta con values.batchUpdate
    Sync->>IDB: limpiar de la cola lo que se subió sin cambios intermedios
```

La hoja «Finanzas App» (conserva el nombre original de la app para que otros dispositivos la encuentren) tiene nueve pestañas: **Gastos**, **Recurrentes**, **Presupuestos**, **Categorías**, **Inversiones**, **Operaciones**, **Ingresos**, **Ajustes** y **Meta** (versión del esquema). Al actualizar la app, las pestañas nuevas se crean solas (`planUpgrade` en `src/sync/sheetSchema.ts`). Puedes abrirla y leerla: las cabeceras están en español y los importes en euros.

## Decisiones técnicas

### ¿Por qué Google Sheets y no Firebase (o Supabase)?

- **Coste 0 € para siempre y sin mantenimiento:** no hay cuotas, ni proyecto que se quede sin plan gratuito, ni servidor que vigilar. Cada usuario usa su propio almacenamiento.
- **Privacidad real, no prometida:** con Firebase los datos de todos estarían en _mi_ proyecto y tendrías que confiar en mis reglas de seguridad. Aquí están en _tu_ Drive; yo no tengo forma técnica de acceder.
- **Tus datos son tuyos y legibles:** es una hoja de cálculo normal. Puedes hacer tus propias tablas dinámicas, gráficos o fórmulas, o irte cuando quieras sin exportar nada.
- **Contrapartida:** Sheets no es una base de datos (no hay transacciones ni consultas). Por eso IndexedDB es la fuente de verdad en el dispositivo y Sheets es la réplica, y la lógica de fusión vive en el cliente.

### Cómo se evitan duplicados y conflictos

- **Ids generados en el cliente:** cada gasto nace con un UUID antes de guardarse. Si un envío se reintenta (por ejemplo, la respuesta de `append` se perdió por la red), la siguiente descarga ve que ese id ya está en la hoja y no vuelve a añadirlo.
- **Gana el último cambio:** cada fila lleva `modificadoEn`. Al fusionar por id gana la versión más reciente, en local o en la hoja.
- **Borrados como lápidas:** borrar marca la fila con `borrado = sí` en lugar de eliminarla, para que otro dispositivo que aún tenía el gasto no lo «resucite».
- **Recurrentes deterministas:** el gasto de un periodo tiene id `recurrenteId-periodo` (p. ej. `alquiler-2026-11`). Dos móviles que abren la app a la vez generan _exactamente_ la misma fila. Si ambos llegan a añadirla, la siguiente sincronización deja una y vacía la otra. Los cobros generados llevan una marca de modificación mínima, así que cualquier edición o borrado tuyo siempre les gana.
- **Nunca se reescribe la hoja entera:** altas con `values.append`, cambios y borrados sobre la fila de ese id con `values.batchUpdate`.
- **No se descarga si no ha cambiado:** si no hay nada que subir, se compara la versión del archivo en Drive con la de la última descarga; si coincide, la sincronización es una petición de unos bytes. Por seguridad, se descarga todo al menos cada 15 minutos.
- Todo esto son **funciones puras** (`src/domain/merge.ts`, `src/domain/recurring.ts`), probadas con tests unitarios y con un test de integración que simula varios dispositivos contra una hoja en memoria (`src/sync/engine.test.ts`).

### Precios de las inversiones sin servidor

Las APIs de cotizaciones no se pueden llamar desde el navegador (bloquean CORS) y las oficiales con fondos europeos son de pago. Así que:

1. El workflow [`prices.yml`](.github/workflows/prices.yml) se ejecuta en GitHub Actions cada 30 minutos durante la sesión europea y tres veces al día fuera de ella.
2. [`scripts/update-prices.ts`](scripts/update-prices.ts) descarga de Yahoo Finance el último precio de cada producto de [`scripts/catalog.json`](scripts/catalog.json) (por ISIN) y lo guarda en la rama `precios`, en un único commit que se sobrescribe.
3. Si los precios han cambiado, relanza el despliegue, que copia `precios.json` junto a la app en GitHub Pages (funciona aunque el repositorio sea privado).
4. La app lo descarga al abrirse desde su mismo dominio y lo guarda en IndexedDB para tenerlo sin conexión.

Es un archivo público y anónimo: el catálogo incluye los fondos indexados más habituales, no los de nadie en concreto, y la app no envía nada al pedirlo. Si un producto no está en el catálogo, se valora con el precio de tu última operación (o añade su ISIN y su símbolo de Yahoo a `catalog.json`).

**Retraso:** los fondos publican su valor liquidativo una vez al día, tras el cierre, y llega a Yahoo con 1-2 días hábiles de retraso. Los ETF y ETP cotizan en bolsa: su precio llega con minutos de retraso durante la sesión.

### ¿Por qué el scope `drive.file`?

Es el permiso más pequeño posible: la app solo puede ver y modificar los archivos que ha creado ella. No puede leer tus documentos, fotos ni ninguna otra hoja. Además, Google lo considera un scope **no sensible**, así que publicar la app no requiere una auditoría de seguridad. Con él, buscar la hoja desde un segundo dispositivo (Drive API) también funciona, porque solo aparecen los archivos creados por la app.

### Otras decisiones

- **Importes en céntimos enteros** en la app, para que nunca aparezcan errores de coma flotante (0,1 + 0,2).
- **Sin librería de UI ni de rutas:** CSS propio con variables y un router mínimo sobre la History API. Todo el JavaScript pesa unos 135 KB comprimido.
- **Iconos SVG** ([Lucide](https://lucide.dev)), nunca emojis: se ven igual en todos los sistemas y heredan el color del tema.
- **Textos centralizados** en `src/i18n/es.ts` y formato de moneda y fechas con `Intl`.

## Haz tu propia instancia (fork y despliegue)

Cualquiera puede desplegar su copia gratis. Necesitas una cuenta de GitHub y una de Google.

### 1. Fork y GitHub Pages

1. Haz fork de este repositorio. La URL de tu app será `https://<tu-usuario>.github.io/<nombre-del-repo>/`. El workflow calcula la ruta solo, a partir del nombre del repo.
2. En tu fork: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. En **Actions**, activa los workflows si GitHub te lo pide y lanza «Deploy a GitHub Pages» (o haz un push a `main`). En un par de minutos la app estará publicada y ya funcionará en modo demo.

### 2. Client ID de Google (para iniciar sesión)

En [Google Cloud Console](https://console.cloud.google.com/):

1. **Crea un proyecto** (por ejemplo «Finanzas»).
2. **Habilita las APIs:** en _APIs y servicios → Biblioteca_, busca y habilita **Google Sheets API** y **Google Drive API**. La de Drive sirve para encontrar la hoja desde otro dispositivo; con `drive.file` solo ve los archivos de la app.
3. **Configura la pantalla de consentimiento OAuth** (_Google Auth Platform → Branding / Audiencia_):
   - Tipo de usuario: **Externo**.
   - Nombre de la app, email de asistencia y email de contacto.
   - Página principal: `https://<tu-usuario>.github.io/<repo>/`
   - Política de privacidad: `https://<tu-usuario>.github.io/<repo>/privacidad`
   - Dominios autorizados: `<tu-usuario>.github.io`
   - **Acceso a datos / Scopes:** añade `https://www.googleapis.com/auth/drive.file`.
   - Mientras esté en **modo de prueba**, solo podrán entrar las cuentas que añadas en _Usuarios de prueba_ (añade la tuya). Cuando quieras abrirla a cualquiera, pulsa **Publicar app**. Al usar solo un scope no sensible, no hace falta una verificación de seguridad.
4. **Crea el Client ID:** _Clientes → Crear cliente → Aplicación web_.
   - **Orígenes de JavaScript autorizados:**
     - `http://localhost:5173`
     - `https://<tu-usuario>.github.io`
   - No hacen falta URIs de redirección.
   - Copia el **ID de cliente** (`xxxx.apps.googleusercontent.com`). No es un secreto: va en el código público de la web.
5. En tu fork en GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**, con nombre `VITE_GOOGLE_CLIENT_ID` y como valor el ID de cliente.
6. Vuelve a lanzar el workflow de despliegue. Listo: «Entrar con Google» ya funciona.
7. Opcional: en **Actions**, lanza «Precios de inversiones» una vez para crear la rama `precios` (después se ejecuta solo).

### 3. En local

```bash
cp .env.example .env.local   # y pega tu VITE_GOOGLE_CLIENT_ID
npm install
npm run dev                  # http://localhost:5173/app_finanzas/
```

## Desarrollo

| Comando             | Qué hace                                              |
| ------------------- | ----------------------------------------------------- |
| `npm run dev`       | Servidor de desarrollo                                |
| `npm test`          | Tests (Vitest): lógica, sync e interfaz               |
| `npm run test:e2e`  | Maquetación en móvil, tablet y ordenador (Playwright) |
| `npm run lint`      | ESLint                                                |
| `npm run format`    | Prettier                                              |
| `npm run typecheck` | TypeScript estricto                                   |
| `npm run build`     | Build de producción en `dist/`                        |

Estructura:

```
src/
  domain/   Lógica pura: tipos, fusión, recurrentes, presupuestos, estadísticas (+ tests)
  sync/     Google Identity Services, cliente REST de Sheets/Drive, motor de sincronización (+ tests)
  data/     IndexedDB (Dexie), escrituras con cola de pendientes, datos de la demo
  lib/      Fechas, importes, formato Intl, CSV (+ tests)
  i18n/     Textos de la interfaz
  app/      Sesión, router, hooks de datos, toasts
  components/ y screens/   Interfaz
```

En GitHub Actions, cada pull request pasa lint, formato, tipos y tests, y cada merge en `main` se compila y se despliega en GitHub Pages.

¿Quieres colaborar? Lee [CONTRIBUTING.md](CONTRIBUTING.md).

## Licencia

[MIT](LICENSE)
