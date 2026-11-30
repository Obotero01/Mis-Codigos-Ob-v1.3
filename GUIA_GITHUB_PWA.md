# Guía de Publicación en GitHub Pages e Instalación PWA — Mis Códigos-Ob

## 1. Archivos independientes de la aplicación
Sube estos archivos a la raíz de tu repositorio en GitHub (por ejemplo `mis-codigos-ob`):
- `index.html`
- `styles.css`
- `app.js`
- `xlsx-export.js`
- `sw.js`
- `manifest.json`
- `Logo_Ob.png`
- `icon-192.png`
- `icon-512.png`

## 2. Activar GitHub Pages
1. Entra a tu repositorio en GitHub → **Settings** → **Pages**.
2. En **Build and deployment → Source**, elige **Deploy from a branch**.
3. Selecciona la rama `main` y la carpeta `/ (root)` y guarda (**Save**).
4. En ~1 minuto tendrás tu URL HTTPS (ej. `https://tu-usuario.github.io/mis-codigos-ob/`).

## 3. Instalar en PC y Celular (funciona sin internet)
- **PC (Chrome / Edge):** Abre la URL de GitHub Pages y haz clic en **Instalar App** (en el encabezado) o en el ícono de instalación de la barra de direcciones.
- **Android (Chrome):** Abre la URL y pulsa **Instalar App** o menú `⋮` → **Instalar aplicación**.
- **iPhone / iPad (Safari):** Pulsa **Compartir** → **Agregar a pantalla de inicio**.

## 4. Cómo incrementar la versión en cada actualización
Cada vez que actualices la aplicación en GitHub:
1. Abre el archivo `sw.js`.
2. Cambia la línea de versión (por ejemplo, de `'1.0.0'` a `'1.0.1'`, `'1.0.2'`, `'1.1.0'`, etc.):
   ```js
   const APP_VERSION = '1.0.1';
   ```
3. Guarda el cambio en GitHub.
4. Al abrir la app instalada en PC o celular, el navegador detectará el cambio de versión en `sw.js`, actualizará la caché offline y mostrará el aviso **"⚡ Nueva versión disponible ... Actualizar ahora"** junto con el nuevo número de versión.
