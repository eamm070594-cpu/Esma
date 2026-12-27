# ESMA Industrial · versión 2 (prueba)

Copia de evolución de la app actual. No sustituye `index.html` de producción.

## Cómo probarla en local

Desde la raíz del repositorio:

```bash
python3 -m http.server 8765
```

Abre `http://127.0.0.1:8765/v2/` e inicia sesión con el mismo correo de la app actual.

La v2 lee Firebase. No escribe: verás el aviso «Modo prueba: no se guardan cambios».

## Prueba de acomodo

```bash
node v2/test-acomodo.js
```
