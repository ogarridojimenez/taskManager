# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Desarrollo y Build

### Comandos comunes
- `npm run dev` - Inicia la aplicación en modo desarrollo (renderer en Vite + main en watch)
- `npm run build` - Compila la aplicación para producción (main, preload y renderer)
- `npm start` - Ejecuta la aplicación empaquetada desde `dist/`
- `npm run preview` - Vista previa de la build de producción

### Desarrollo paso a paso
1. Instalar dependencias: `npm install`
2. Recompilar módulos nativos para Electron: `npx electron-rebuild -f -w better-sqlite3` (requerido después de instalar o actualizar dependencias nativas)
3. Iniciar desarrollo: `npm run dev`

### Estructura de TypeScript
El proyecto usa múltiples configuraciones de tsconfig por proceso:
- `tsconfig.base.json` - Configuración base compartida
- `tsconfig.main.json` - Proceso principal de Electron (ESM, output a `dist/main`)
- `tsconfig.preload.json` - Script de preload (CommonJS, renombrado a `.cjs`)
- `tsconfig.renderer.json` - Renderer React (manejado por Vite)

## Arquitectura del Sistema

### Tres procesos de Electron
1. **Main Process** (`src/main/index.ts`):
   - Gestiona el ciclo de vida de la aplicación
   - Inicializa sampler, base de datos, IPC, bandeja del sistema y ventana principal
   - Maneja eventos de `app.whenReady()` y `before-quit`

2. **Preload Script** (`src/preload/index.ts`):
   - Expone API segura al renderer mediante `contextBridge`
   - Proporciona `window.metricsApi` con métodos para suscribirse a muestras, controlar muestreo y gestionar ventana
   - Compilado como CommonJS (`.cjs`) para compatibilidad con Electron

3. **Renderer Process** (`src/renderer/`):
   - Aplicación React construida con Vite
   - Suscribe a `window.metricsApi` mediante el hook `useMetrics`
   - Renderiza gráficos en tiempo real y panel de control

### Flujo de datos principal
1. El `Sampler` (`src/main/sampling/sampler.ts`) lee métricas cada 100ms (configurable)
2. Usa `NativeProvider` (`systeminformation`) con fallback a `FallbackProvider`
3. Cada muestra válida se:
   - Envía al renderer mediante IPC (`metrics:tick`)
   - Se almacena en base de datos SQLite mediante writer con batching
4. El renderer mantiene un buffer circular de los últimos 200 puntos para visualización

### Persistencia de datos
- Base de datos SQLite ubicada en el directorio de datos de usuario de la aplicación
- Esquema definido en `src/main/storage/migrations/001_init.sql`:
  - Tabla `sessions`: registra inicio y fin de sesiones de monitoreo
  - Tabla `metrics_samples`: almacena las métricas con índice en timestamp
- Escritura optimizada mediante transacciones y batching cada segundo

### Comunicación entre procesos (IPC)
Canales definidos en `src/shared/ipc.ts`:
- `metrics:tick` (main → renderer): Nuevas muestras de métricas
- `metrics:error` (main → renderer): Errores de los proveedores de métricas
- `metrics:control` (renderer → main): Control del sampler (setSamplingRate, pause, resume)
- `window:control` (renderer → main): Control de la ventana (alwaysOnTop)

### Características de seguridad
- Procesos renderer aislados: `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`
- Validación de datos en fronteras (muestreo e IPC)
- Preload script que expone solo una API tipada y controlada
- Manejo apropiado de recursos (cierre limpio de DB, timers, etc.)

### Notas importantes de desarrollo
- El preload **no importa** de `src/shared` para evitar conflictos ESM/CJS (los constantes están inlineadas)
- Los archivos `.sql` de migraciones se copian manualmente en el script `build:main` mediante `xcopy`
- Las versiones de Node y Electron requieren soporte para C++20 para compilar `better-sqlite3`
- En desarrollo, las variables de entorno como `VITE_DEV_SERVER_URL` deben establecerse justo antes de lanzar Electron

## Solución de problemas comunes

### Conflictos ESM/CJS
Si aparecen errores relacionados con módulos:
- Verificar que el preload esté compilado como CommonJS y renombrado a `.cjs`
- Asegurarse de que `src/shared` no se importe directamente en el preload
- Revisar que `tsconfig.preload.json` tenga `"module": "CommonJS"`

### Problemas con better-sqlite3
Si falla la inicialización de la base de datos:
- Ejecutar `npx electron-rebuild -f -w better-sqlite3` después de instalar o actualizar
- Verificar que se tenga instalado Visual Studio Build Tools con carga de trabajo de C++
- Confirmar que se esté usando Node.js versión compatible (≥20)

### Variables de entorno no llegan a Electron
En entornos donde las variables no se heredan:
- Establecer `VITE_DEV_SERVER_URL` directamente antes de lanzar `electron .`
- Verificar el script `scripts/dev.ps1` para la correcta propagación de variables