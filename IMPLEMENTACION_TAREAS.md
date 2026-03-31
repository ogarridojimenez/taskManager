# Plan Detallado de Implementación

Este documento desglosa el trabajo en tareas concretas y verificables para construir el Monitor de Recursos en Tiempo Real (Electron + Vite + React + SQLite) con muestreo 100ms, ejecución en segundo plano, IPC seguro y persistencia.

## 1. Infraestructura Base del Proyecto

### 1.1 Configuración del proyecto
- Verificar `package.json` con scripts de build y start.
- Validar TS estricto en `tsconfig.base.json` y configs por proceso.
- Confirmar estructura de carpetas (`src/main`, `src/preload`, `src/renderer`, `src/shared`).

### 1.2 Build & Bundling
- Asegurar que `vite.config.ts` compile el renderer a `dist/renderer`.
- Asegurar que `tsc` compile `main` a `dist/main` y `preload` a `dist/preload`.
- Revisar rutas de carga: `BrowserWindow` debe cargar `VITE_DEV_SERVER_URL` o `dist/renderer/index.html`.

---

## 2. Proceso Main (Electron) y Ciclo de Vida

### 2.1 Inicialización de la app
- Crear ventana principal con `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
- Configurar `alwaysOnTop` como opción controlable desde UI.
- Mantener la app viva al cerrar la ventana (modo background con tray).

### 2.2 Manejo de eventos globales
- `app.whenReady()` debe iniciar:
  - DB
  - sesión
  - sampler
  - IPC
  - tray
- `before-quit` debe detener sampler y cerrar sesión/DB.

---

## 3. Muestreo de Métricas (100ms)

### 3.1 Scheduler de muestreo
- Implementar timer basado en `performance.now()` para ajustar drift.
- Evitar tick si hay lectura en curso (protección `inFlight`).

### 3.2 Proveedor nativo (preferente)
- Usar `systeminformation` para CPU, Memoria, Disco y Red.
- Validar resultados de sensores (null, NaN, rangos) antes de usar.

### 3.3 Proveedor fallback
- Usar `os.cpus()` y `os.mem` para CPU/Memoria si falla nativo.
- Para disco/red, dejar en 0 o usar comandos del SO con menor frecuencia.

### 3.4 Validaciones y errores
- Crear validación estricta (NaN/Inf, negativos, `mem.used > mem.total`).
- Emitir errores mediante IPC controlado y con throttling.

---

## 4. Persistencia SQLite

### 4.1 Migraciones
- Crear script de migración inicial con `sessions` y `metrics_samples`.
- Indexar `metrics_samples.ts`.

### 4.2 Writer con batching
- Encolar muestras en memoria y escribir cada 1s.
- Usar transacciones para inserciones batch.
- Manejar errores sin bloquear el sampler.

---

## 5. IPC y Context Bridge Seguro

### 5.1 Canales IPC
- `metrics:tick`: stream hacia renderer.
- `metrics:error`: errores de sensores.
- `metrics:control`: set rate / pause / resume.
- `window:control`: alwaysOnTop.

### 5.2 Bridge
- Exponer API tipada en preload.
- Proteger contra mensajes no válidos.

---

## 6. Renderer (React + Vite)

### 6.1 Hook de suscripción
- Suscribir a `metrics:tick` y mantener buffer circular.
- Límite de puntos para evitar consumo de memoria.

### 6.2 UI base
- Header con controles:
  - sampling rate
  - pause/resume
  - alwaysOnTop
- Paneles:
  - métricas en vivo
  - estado de sesión
  - panel de error

### 6.3 Optimización render
- Render con memoización.
- Considerar throttling a 200ms en UI si el render consume demasiado.

---

## 7. System Tray y Segundo Plano

### 7.1 Tray
- Icono persistente.
- Menú contextual:
  - Mostrar/Ocultar
  - Pausar/Reanudar
  - Salir

### 7.2 Persistencia en background
- Evitar cerrar app al cerrar ventana.
- Reanudar estado al abrir ventana.

---

## 8. Empaquetado Multiplataforma

### 8.1 Configuración de build
- Añadir `electron-builder` o alternativa.
- Configurar targets:
  - Windows (NSIS)
  - macOS (DMG)
  - Linux (AppImage + DEB)

### 8.2 Recursos
- Incluir assets del tray y preload en `files`.
- Configurar `asar` con exclusiones para binarios nativos si aplica.

---

## 9. Pruebas y Validación

### 9.1 Validación funcional
- Verificar frecuencia real (~100ms) y drift.
- Confirmar que UI no bloquea.
- Confirmar persistencia en SQLite.

### 9.2 Pruebas de estrés
- Ejecutar 10–30 min de muestreo continuo.
- Medir consumo RAM/CPU propio.

---

## 10. Checklist de Entrega
- App abre y muestrea.
- System tray funcional.
- DB almacena histórico.
- UI muestra métricas en vivo.
- Always on Top funciona.
- Errores de sensores se notifican sin crash.
