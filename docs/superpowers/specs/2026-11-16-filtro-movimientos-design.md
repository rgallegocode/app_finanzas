# Filtro Gastos / Ingresos en Movimientos

## Intención

En la sección «Movimientos» de Inicio el usuario quiere ver solo lo gastado o solo lo ingresado,
tanto en la lista del mes como en los resultados de búsqueda.

## Diseño (aprobado)

- Control segmentado de tres opciones bajo el buscador: **Todo · Gastos · Ingresos**. Por defecto «Todo»
  (sin cambio de comportamiento).
- Filtra la lista del mes y los resultados de búsqueda en todos los meses.
- El contador de resultados y el botón «Ver más» cuentan solo lo visible.
- Si el filtro deja la lista vacía, un mensaje específico («No hay gastos/ingresos este mes»).
- Textos en español e inglés.

## Enfoques considerados

- **Control segmentado (elegido):** visible, un toque, funciona igual con o sin búsqueda.
- Palabras clave en el buscador («ingreso»): no se descubre.
- Desplegable: un toque más en móvil.

## Fuera de alcance

Filtro en la pantalla de categoría; recordar el filtro entre sesiones.
