# Resource Monitor — Documentación del Proyecto

> Aplicación de escritorio Electron + React para monitoreo de recursos del sistema en tiempo real con persistencia SQLite.

---

## Índice

1. [Stack tecnológico](#stack-tecnológico)
2. [Arquitectura](#arquitectura)
3. [Estructura de carpetas](#estructura-de-carpetas)
4. [Módulos principales](#módulos-principales)
5. [Base de datos](#base-de-datos)
6. [Tipos compartidos](#tipos-compartidos)
7. [IPC — Comunicación entre procesos](#ipc--comunicación-entre-procesos)
8. [Configuración TypeScript](#configuración-typescript)
9. [Scripts de desarrollo](#scripts-de-desarrollo)
10. [Setup desde cero (Windows)](#setup-desde-cero-windows)
11. [Problemas conocidos y soluciones](#problemas-conocidos-y-soluciones)

---

## Stack tecnológico

| Tecnología | Versión | Rol |
|---|---|---|
| Node.js | 24.x | Runtime |
| Electron | 30.x | Shell de escritorio |
| React | 18.x | UI del renderer |
| TypeScript | 5.x | Lenguaje principal |
| Vite | 5.x | Bundler del renderer |
| better-sqlite3 | 12.x | Base de datos local |
| systeminformation | 5.x | Lectura de métricas del sistema |

---

## Arquitectura

La app sigue la arquitectura estándar de Electron con tres procesos separados:

```
┌─────────────────────────────────────────────────────┐
│                   MAIN PROCESS                      │
│  index.ts → sampler → db (SQLite)                   │
│  IPC handlers, tray, BrowserWindow                  │
└────────────────────┬────────────────────────────────┘
                     │ IPC (contextBridge)
┌────────────────────▼────────────────────────────────┐
│                  PRELOAD SCRIPT                     │
│  Expone window.metricsApi al renderer               │
│  (sandbox: false, CommonJS .cjs)                    │
└────────────────────┬────────────────────────────────┘
                     │ window.metricsApi
┌────────────────────▼────────────────────────────────┐
│              RENDERER PROCESS (React)               │
│  App.tsx → useMetrics hook → Charts + StatsPanel    │
│  Servido por Vite en dev (localhost:5173)            │
└─────────────────────────────────────────────────────┘
```

### Flujo de datos

1. El `Sampler` lee métricas cada 100ms via `NativeProvider` (systeminformation) o `FallbackProvider`
2. Cada sample se persiste en SQLite y se emite via IPC al renderer
3. El renderer actualiza los gráficos en tiempo real con los últimos 200 puntos

---

## Estructura de carpetas

```
taskManager/
├── src/
│   ├── main/                     # Proceso principal de Electron
│   │   ├── index.ts              # Entry point — inicializa todo
│   │   ├── ipc/
│   │   │   └── handlers.ts       # Handlers de IPC (metricsControl, windowControl)
│   │   ├── sampling/
│   │   │   ├── sampler.ts        # Orquestador del muestreo (EventEmitter)
│   │   │   └── providers/
│   │   │       ├── nativeProvider.ts    # Lee CPU/mem/disk/net via systeminformation
│   │   │       └── fallbackProvider.ts  # Datos simulados si falla el native
│   │   ├── storage/
│   │   │   ├── db.ts             # Apertura de DB, sesiones, writer
│   │   │   └── migrations/
│   │   │       └── 001_init.sql  # Schema inicial
│   │   ├── tray/
│   │   │   └── tray.ts           # Icono en la bandeja del sistema
│   │   └── windows/
│   │       └── mainWindow.ts     # Creación de BrowserWindow + preload path
│   │
│   ├── preload/
│   │   ├── index.ts              # Expone metricsApi via contextBridge
│   │   └── types.ts              # Declaración global Window.metricsApi
│   │
│   ├── renderer/                 # App React (Vite)
│   │   ├── index.html
│   │   ├── main.tsx              # Entry point React
│   │   ├── app/
│   │   │   └── App.tsx           # Componente raíz
│   │   ├── components/
│   │   │   ├── Charts.tsx        # Gráficas de CPU, memoria, disco, red
│   │   │   └── StatsPanel.tsx    # Panel lateral con session info
│   │   ├── hooks/
│   │   │   └── useMetrics.ts     # Hook que suscribe a window.metricsApi
│   │   └── styles/
│   │       └── app.css
│   │
│   └── shared/                   # Código compartido main ↔ renderer
│       ├── constants.ts          # Sampling rates, UI_MAX_POINTS
│       ├── ipc.ts                # IPC_CHANNELS (nombres de canales)
│       ├── types.ts              # MetricSample, MetricsApi, etc.
│       └── validation.ts         # Validación de samples
│
├── scripts/
│   └── dev.ps1                   # Script de desarrollo para Windows
│
├── tsconfig.base.json            # Config base compartida
├── tsconfig.main.json            # Config del proceso main (NodeNext, ESM)
├── tsconfig.preload.json         # Config del preload (CommonJS → .cjs)
├── tsconfig.renderer.json        # Config del renderer (Bundler, DOM)
├── vite.config.ts                # Config de Vite
└── package.json
```

---

## Módulos principales

### `src/main/sampling/sampler.ts`

EventEmitter que controla el ciclo de muestreo.

- Emite eventos `sample` y `error`
- Soporta `start()`, `stop()`, `pause()`, `resume()`
- Configurable entre `MIN_SAMPLING_MS` (50ms) y `MAX_SAMPLING_MS` (1000ms)
- Usa `NativeProvider` por defecto, cae a `FallbackProvider` si falla

### `src/main/sampling/providers/nativeProvider.ts`

Lee métricas reales del sistema via `systeminformation`:

- **CPU**: `currentLoad`, `currentLoadUser`, `currentLoadSystem`
- **Memoria**: `mem.active` / `mem.total`
- **Disco**: `disksIO().rIO` / `wIO` (nota: no `rIO_bytes`)
- **Red**: `networkStats().rx_bytes` / `tx_bytes`

### `src/main/storage/db.ts`

Gestión de SQLite con `better-sqlite3`:

- `openDatabase()` — abre o crea la DB, corre migraciones
- `startSession()` / `endSession()` — registra sesiones con timestamps
- `createWriter()` — devuelve función para insertar samples en batch

### `src/preload/index.ts`

> ⚠️ Este archivo tiene una particularidad importante (ver sección de problemas conocidos).

Expone `window.metricsApi` con los métodos:

```typescript
window.metricsApi.subscribe(handler)    // → unsubscribe()
window.metricsApi.onError(handler)      // → unsubscribe()
window.metricsApi.setSamplingRate(ms)
window.metricsApi.pause()
window.metricsApi.resume()
window.metricsApi.setAlwaysOnTop(bool)
```

---

## Base de datos

Archivo SQLite en la carpeta de datos de la app (gestionado por Electron).

### Schema (`001_init.sql`)

```sql
CREATE TABLE sessions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at INTEGER NOT NULL,
  ended_at   INTEGER
);

CREATE TABLE metrics_samples (
  ts               INTEGER NOT NULL,
  session_id       INTEGER NOT NULL,
  cpu_total        REAL NOT NULL,
  cpu_user         REAL NOT NULL,
  cpu_system       REAL NOT NULL,
  mem_used         INTEGER NOT NULL,
  mem_total        INTEGER NOT NULL,
  disk_read_bytes  INTEGER NOT NULL,
  disk_write_bytes INTEGER NOT NULL,
  net_rx_bytes     INTEGER NOT NULL,
  net_tx_bytes     INTEGER NOT NULL,
  PRIMARY KEY (ts, session_id),
  FOREIGN KEY (session_id) REFERENCES sessions(id)
);

CREATE INDEX idx_metrics_ts ON metrics_samples (ts);
```

---

## Tipos compartidos

### `MetricSample`

```typescript
type MetricSample = {
  ts: number                        // timestamp Unix ms
  source: 'native' | 'fallback'
  cpu:  { total: number; user: number; system: number }
  mem:  { used: number; total: number }
  disk: { readBytes: number; writeBytes: number }
  net:  { rxBytes: number; txBytes: number }
}
```

### Constantes (`src/shared/constants.ts`)

```typescript
DEFAULT_SAMPLING_MS = 100   // intervalo por defecto
MIN_SAMPLING_MS     = 50    // mínimo permitido
MAX_SAMPLING_MS     = 1000  // máximo permitido
UI_MAX_POINTS       = 200   // puntos máximos en gráficas
```

---

## IPC — Comunicación entre procesos

### Canales (`src/shared/ipc.ts`)

| Canal | Dirección | Descripción |
|---|---|---|
| `metrics:tick` | main → renderer | Nuevo sample disponible |
| `metrics:error` | main → renderer | Error del proveedor |
| `metrics:control` | renderer → main | Controlar el sampler |
| `window:control` | renderer → main | Controlar la ventana |

### Mensajes de control

```typescript
// MetricsControlMessage
{ type: 'setSamplingRate', valueMs: number }
{ type: 'pause' }
{ type: 'resume' }

// WindowControlMessage
{ type: 'alwaysOnTop', value: boolean }
```

---

## Configuración TypeScript

El proyecto usa **cuatro** tsconfigs distintos porque cada proceso tiene requisitos diferentes:

| Archivo | `module` | `moduleResolution` | `outDir` | Uso |
|---|---|---|---|---|
| `tsconfig.base.json` | ESNext | Bundler | — | Base compartida |
| `tsconfig.main.json` | NodeNext | NodeNext | `dist/main` | Proceso main (ESM) |
| `tsconfig.preload.json` | CommonJS | Node | `dist/main` | Preload (CJS → .cjs) |
| `tsconfig.renderer.json` | ESNext | Bundler | (Vite) | React renderer |

> **Nota**: `rootDir` es `src` en main y preload (no `src/main`) para incluir `src/shared`.

---

## Scripts de desarrollo

### `npm run dev`

Ejecuta `scripts/dev.ps1` que:

1. Lanza `vite` en background (renderer en `localhost:5173`)
2. Espera hasta 30s a que el puerto 5173 esté disponible
3. Compila main con `tsc` + copia las migraciones SQL al `dist`
4. Compila preload con `tsc` + renombra `index.js` → `index.cjs`
5. Setea `VITE_DEV_SERVER_URL=http://localhost:5173`
6. Lanza `electron .`

### `npm run build`

```
build:main     → tsc -p tsconfig.main.json + xcopy migraciones
build:preload  → tsc -p tsconfig.preload.json + rename a .cjs
build:renderer → vite build
```

---

## Setup desde cero (Windows)

### Prerequisitos

1. **Node.js 24** — https://nodejs.org
2. **Visual Studio Build Tools 2022** con workload **"Desktop development with C++"**
   - Descargar: https://aka.ms/vs/17/release/vs_BuildTools.exe
   - O via winget: `winget install Microsoft.VisualStudio.2022.BuildTools`

### Instalación

```powershell
# Desde PowerShell normal (no UNC path)
cd C:\ruta\al\proyecto

# Instalar dependencias
npm install

# Recompilar better-sqlite3 para la versión de Electron instalada
npx electron-rebuild -f -w better-sqlite3

# Desarrollo
npm run dev
```

> ⚠️ Asegúrate de abrir PowerShell directamente (no desde el Explorador de Windows) para evitar rutas UNC (`\\?\C:\...`) que rompen node-gyp.

---

## Problemas conocidos y soluciones

### 1. ESM/CJS conflict en el preload

**Problema**: El `package.json` tiene `"type": "module"`, lo que hace que Node trate todos los `.js` como ESM. El preload de Electron necesita ser CommonJS (Electron lo carga con `require()`).

**Solución implementada**:
- `tsconfig.preload.json` compila con `"module": "CommonJS"`
- El build renombra el output de `index.js` a `index.cjs`
- `mainWindow.ts` apunta a `preload/index.cjs`
- El preload **no importa** de `src/shared` (los IPC_CHANNELS están inlineados) para evitar que Node trate `shared/ipc.js` como ESM

### 2. better-sqlite3 y Node 24

`better-sqlite3` es un módulo nativo que requiere compilación con C++. Con Node 24 exige C++20.

**Solución**: Instalar `better-sqlite3@latest` (≥12.x) que incluye soporte para C++20, y recompilar para Electron con `electron-rebuild`.

### 3. Migraciones SQL no copiadas al dist

TypeScript solo compila `.ts` → `.js`. Los archivos `.sql` no se copian automáticamente.

**Solución**: El script `build:main` incluye `xcopy` para copiar `src/main/storage/migrations/` a `dist/main/storage/migrations/`.

### 4. rootDir de TypeScript con shared

Cuando `tsconfig.main.json` incluye tanto `src/main` como `src/shared`, el `rootDir` debe ser `src` (no `src/main`), o TypeScript lanza error `TS6059`.

### 5. VITE_DEV_SERVER_URL no llega a Electron

En PowerShell, las variables de entorno seteadas en el script padre no siempre se heredan por procesos hijo. La variable se setea justo antes de lanzar `electron .` en la misma línea del script `dev.ps1`.
