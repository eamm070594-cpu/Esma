# Fase 1 · prueba: pegar mensaje → borrador

Copia de prueba, separada de la app de producción. **No usa Firebase** y **no modifica** `index.html` ni `finanzas.html`.

Banner visible: **VERSIÓN DE PRUEBA — datos de ejemplo**.

## Cómo abrirla

1. Abre `prueba-fase1/index.html` en el navegador (doble clic o arrastrar el archivo).
2. También puedes servir la carpeta: `python3 -m http.server 8765` y entrar a `http://localhost:8765/prueba-fase1/`.
3. Pruebas del parser: `prueba-fase1/tests.html` o `node prueba-fase1/js/run-tests.js`.

## Qué hace

1. Pegas un mensaje informal de WhatsApp.
2. El parser (reglas y regex en español) extrae cliente, teléfono, producto, cantidad, medida, texto, evento, fecha y notas.
3. Se arma un borrador editable con precios de ejemplo.
4. **Generar PDF** abre la impresión del navegador (Guardar como PDF).
5. **Copiar mensaje de WhatsApp** copia un texto que empieza con el saludo. Nada se envía solo.

Si falta precio o cantidad, o hay un nombre distinto para un teléfono ya registrado, el prototipo avisa en pantalla y no arma PDF ni WhatsApp.

Los precios viven en `js/price-table.js`. La marca vive en `js/brand-config.js`. Los clientes de ejemplo viven en `js/example-clients.js`. El borrador y el directorio de prueba se guardan solo en `localStorage`.

## Fase 2 (fuera de este prototipo)

- Bandeja de solicitudes web.
- Sincronizar precios de venta con el catálogo del sitio (`src/lib/catalogo-mdf.ts`).
- Conectar, con aprobación, a la app de producción y a Firebase.
