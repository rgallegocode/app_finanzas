# Mejoras de Inicio — diseño corto

Fecha: 2026-11-13 · Tamaño: cambio pequeño (Inicio + `domain/goal.ts` + `domain/search.ts`)

## Por qué

Inicio debe responder de un vistazo «¿cuánto puedo gastar?» con una cifra que se comporte como
uno espera, y no mostrar cifras sin sentido en meses pasados.

## Qué se hace (elegido por el usuario: 1, 2, 3, 4 modificado, 5)

### 1. «Hoy puedes gastar» como presupuesto del día

- Cupo del día = (disponible + gasto variable de hoy) ÷ días que quedan (contando hoy), fijado al
  empezar el día. Cifra grande = cupo − gasto variable de hoy.
- Si te pasas hoy: «Hoy te has pasado X» en rojo; el exceso se reparte solo entre los días
  siguientes (sale de `disponible` mañana).
- **Mi decisión:** los cobros de recurrentes de hoy no cuentan contra el cupo del día (caen de
  golpe y ya estaban descontados como pendientes); sí cuentan en el total del mes.
- Línea de debajo sin cambios: «X hasta fin de mes · N días».

### 2. Meses pasados: cierre del mes

- En un mes que no es el actual, la tarjeta pasa a «Cierre de {mes}»: gastado, ingresado,
  ahorrado (y % de ahorro) en filas.
- Si había presupuesto: «Dentro del presupuesto / Te pasaste X».
- Si hay objetivo de ahorro e ingresos: «Objetivo cumplido / No llegaste por X».
  **Mi decisión:** se usa el objetivo actual, porque la app no guarda el objetivo de cada mes.
- Meses futuros: sin cifras de «puedes gastar» (solo presupuesto si lo hay, como ahora).

### 3. Misma regla con presupuesto que con objetivo

- En modo presupuesto del mes en curso, `disponible` = presupuesto − gastado − recurrentes que
  faltan por cobrar (igual que con objetivo).

### 4. «Por categoría» en Inicio: 4 filas + «Ver todas (N)»

- Se muestran las 4 categorías con más gasto; un botón expande la lista en la misma pantalla
  (y «Ver menos» la recoge). Detalles no cambia.
- **Mi decisión:** el estado expandido se recuerda al volver de una categoría (como el scroll).

### 5. Detalles pequeños

- La búsqueda de Inicio también encuentra ingresos (por nota o importe) y los muestra en la misma
  lista de movimientos.
- Sin objetivo ni presupuesto, Inicio ofrece «Crear presupuesto» y «Fijar objetivo de ahorro»;
  el segundo abre el mismo panel que ya existe en Detalles.

## Fuera de alcance

- Guardar el objetivo por mes, cambios en Detalles, nuevas pestañas.

## Cómo se prueba

- Tests unitarios de `homeSummary` (cupo del día, exceso, modo presupuesto con pendientes, mes
  pasado) y de la búsqueda con ingresos; ampliar `App.test.tsx` para el expandir de categorías y
  el cierre de mes.
