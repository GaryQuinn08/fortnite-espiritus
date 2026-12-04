# Colección de espíritus de Fortnite

Panel estático en español para GitHub Pages. La vista de ejemplo usa datos ilustrativos y el registro manual se guarda en el navegador. Los totales cuentan variantes distintas y el filtro de temporada cambia el alcance del resumen.

## Consultas en vivo

Las facilita [api-fortnite.com](https://www.api-fortnite.com/docs), un proveedor independiente. Se necesita una clave propia del plan Pro. La búsqueda por nombre solo funciona con colecciones compartidas a través del proveedor. Para la colección privada, el navegador abre la verificación de Epic Games, recibe la sesión a través del proveedor y la usa para la consulta. La página no persiste la clave ni la sesión. Los niveles y porcentajes requieren la XP y los umbrales devueltos por el proveedor. Cuando faltan datos, se indica que el avance es desconocido.

## Abrir o publicar

Abre `index.html` para ver el ejemplo. Para servir el proyecto localmente, ejecuta `python3 -m http.server` en esta carpeta. En GitHub Pages, selecciona la rama `main` y la carpeta `/ (root)`. El proyecto no requiere compilación ni dependencias.
