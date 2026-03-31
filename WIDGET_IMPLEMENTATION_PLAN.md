# Plan de Implementación: Widget Minimalista (Opción A)

**Fecha:** 2026-03-30
**Objetivo:** Transformar la aplicación en un widget compacto siempre visible (~180x140px)

---

## 🎯 Objetivos

| Objetivo | Descripción |
|----------|-------------|
| **Tamaño reducido** | Ventana de ~180x140px en modo widget |
| **Always on Top** | Siempre visible sobre otras ventanas |
| **Doble-click toggle** | Expandir/colapsar con doble-click |
| **Limpieza total** | Cerrar = matar todos los procesos Node/Electron |
| **Minimalista** | Solo CPU%, RAM%, sparkline simple |

---

## 📁 Archivos a Modificar/Crear

```
src/
├── main/
│   ├── index.ts                    ✏️ Modificar: cleanup total al cerrar
│   ├── windows/
│   │   └── mainWindow.ts           ✏️ Modificar: tamaño widget, sin marco, toggle
│   ├── ipc/
│   │   └── handlers.ts             ✏️ Modificar: nuevo canal toggleWidget
│   └── tray/
│       └── tray.ts                 ✏️ Modificar: menú con toggle widget
├── renderer/
│   ├── app/
│   │   └── App.tsx                 ✏️ Modificar: estado widget, doble-click
│   ├── components/
│   │   ├── Charts.tsx              ✏️ Modificar: modo compacto extremo
│   │   ├── StatsPanel.tsx          ✏️ Modificar: oculto en modo widget
│   │   └── WidgetView.tsx          ✨ NUEVO: componente widget minimalista
│   └── styles/
│       └── widget.css              ✨ NUEVO: estilos minimalistas
└── shared/
    ├── ipc.ts                      ✏️ Modificar: nuevo canal IPC
    └── types.ts                    ✏️ Modificar: nuevo tipo WidgetControlMessage
```

---

## 🔧 Paso 1: Configurar Ventana Widget

**Archivo:** `src/main/windows/mainWindow.ts`

**Cambios:**
- Tamaño inicial: 180x140px (modo widget)
- Sin marco (`frame: false`) para look minimalista
- Transparente (`transparent: true`) para bordes redondeados
- Posición: esquina superior derecha por defecto
- Guardar estado widget/normal en memoria

```typescript
import { BrowserWindow, screen } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const createMainWindow = () => {
  const preloadPath = path.join(__dirname, '..', 'preload', 'index.cjs')

  const primaryDisplay = screen.getPrimaryDisplay()
  const { width: screenWidth } = primaryDisplay.workAreaSize

  const win = new BrowserWindow({
    width: 180,
    height: 140,
    x: screenWidth - 200,
    y: 10,
    show: false,
    alwaysOnTop: true,
    frame: false,                    // Sin barra de título
    transparent: true,               // Para esquinas redondeadas
    resizable: false,                // No redimensionable en modo widget
    skipTaskbar: true,               // No mostrar en taskbar en modo widget
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  const devUrl = process.env.VITE_DEV_SERVER_URL
  if (devUrl) {
    win.loadURL(devUrl)
  } else {
    const indexPath = path.join(__dirname, '..', 'renderer', 'index.html')
    win.loadFile(indexPath)
  }

  win.once('ready-to-show', () => win.show())

  return win
}
```

---

## 🔧 Paso 2: Nuevo Canal IPC para Toggle Widget

**Archivo:** `src/shared/ipc.ts`

```typescript
export const IPC_CHANNELS = {
  metricsTick: 'metrics:tick',
  metricsError: 'metrics:error',
  metricsControl: 'metrics:control',
  windowControl: 'window:control',
  widgetToggle: 'widget:toggle'    // NUEVO
} as const
```

**Archivo:** `src/shared/types.ts`

```typescript
export type WindowControlMessage =
  | { type: 'alwaysOnTop'; value: boolean }
  | { type: 'toggleWidget' }       // NUEVO
```

---

## 🔧 Paso 3: Handler IPC para Toggle

**Archivo:** `src/main/ipc/handlers.ts`

```typescript
import { ipcMain, BrowserWindow, screen } from 'electron'
import { IPC_CHANNELS } from '../../shared/ipc.js'
import type { MetricsControlMessage, WindowControlMessage } from '../../shared/types.js'
import type { Sampler } from '../sampling/sampler.js'

let widgetMode = true
let normalBounds: { x: number; y: number; width: number; height: number } | null = null

function toggleWidgetMode(win: BrowserWindow) {
  widgetMode = !widgetMode

  if (widgetMode) {
    // Guardar posición actual para restaurar después
    normalBounds = win.getBounds()

    // Cambiar a modo widget
    const primary = screen.getPrimaryDisplay().workAreaSize
    win.setSize(180, 140, true)  // true = animar el cambio
    win.setPosition(primary.width - 190, 10, true)
    win.setResizable(false)
    win.setSkipTaskbar(true)
  } else {
    // Restaurar a ventana normal
    if (normalBounds) {
      win.setBounds(normalBounds, true)
    } else {
      win.setSize(1100, 720, true)
      win.center()
    }
    win.setResizable(true)
    win.setSkipTaskbar(false)
  }
}

export const initIpc = (params: { sampler: Sampler; mainWindow: BrowserWindow }) => {
  const { sampler, mainWindow } = params

  sampler.on('sample', (sample) => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.metricsTick, sample)
    }
  })

  sampler.on('error', (error) => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.metricsError, error)
    }
  })

  ipcMain.on(IPC_CHANNELS.metricsControl, (_event, message: MetricsControlMessage) => {
    switch (message.type) {
      case 'setSamplingRate':
        sampler.setSamplingRate(message.valueMs)
        break
      case 'pause':
        sampler.pause()
        break
      case 'resume':
        sampler.resume()
        break
      default:
        break
    }
  })

  ipcMain.on(IPC_CHANNELS.windowControl, (_event, message: WindowControlMessage) => {
    if (message.type === 'alwaysOnTop') {
      mainWindow.setAlwaysOnTop(message.value)
    } else if (message.type === 'toggleWidget') {
      toggleWidgetMode(mainWindow)
    }
  })
}
```

---

## 🔧 Paso 4: Cleanup Total de Procesos

**Archivo:** `src/main/index.ts`

```typescript
import { app, BrowserWindow, ipcMain } from 'electron'
import { createMainWindow } from './windows/mainWindow.js'
import { initIpc } from './ipc/handlers.js'
import { initTray } from './tray/tray.js'
import { createSampler } from './sampling/sampler.js'
import { openDatabase, closeDatabase, startSession, endSession } from './storage/db.js'

let isQuitting = false
let mainWindow: BrowserWindow | null = null
let sampler: ReturnType<typeof createSampler> | null = null
let db: ReturnType<typeof openDatabase> | null = null
let sessionId: number | null = null

// Función de cleanup ordenado
async function cleanup() {
  if (isQuitting) return
  isQuitting = true

  // 1. Detener sampler
  if (sampler) {
    sampler.stop()
    sampler.removeAllListeners()
    sampler = null
  }

  // 2. Cerrar sesión de base de datos
  if (sessionId && db) {
    endSession(db, sessionId)
    sessionId = null
  }

  // 3. Cerrar base de datos
  if (db) {
    closeDatabase(db)
    db = null
  }

  // 4. Destruir todas las ventanas
  BrowserWindow.getAllWindows().forEach(win => {
    win.destroy()
  })

  // 5. Forzar quit de la aplicación
  app.quit()
}

app.whenReady().then(() => {
  db = openDatabase()
  sessionId = startSession(db)

  mainWindow = createMainWindow()
  sampler = createSampler({ db, sessionId })

  initIpc({ sampler, mainWindow })
  initTray({ mainWindow, sampler })

  sampler.start()

  // Handler para quit desde renderer
  ipcMain.once('app:quit', () => cleanup())

  app.on('activate', () => {
    if (mainWindow.isDestroyed()) {
      mainWindow = createMainWindow()
    }
  })
})

app.on('before-quit', async (event) => {
  if (!isQuitting) {
    event.preventDefault()
    await cleanup()
  }
})

app.on('window-all-closed', () => {
  if (!isQuitting) {
    app.quit()
  }
})
```

---

## 🔧 Paso 5: Componente WidgetView

**Archivo:** `src/renderer/components/WidgetView.tsx` (NUEVO)

```typescript
import type { MetricSample } from '../../shared/types'
import './widget.css'

const buildSparklinePath = (values: number[], width: number, height: number) => {
  if (values.length === 0) return ''
  const max = Math.max(...values, 1)
  return values
    .map((val, i) => {
      const x = (i / (values.length - 1 || 1)) * width
      const y = height - (val / max) * height
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join(' ')
}

export const WidgetView = ({ samples }: { samples: MetricSample[] }) => {
  const latest = samples[samples.length - 1]

  if (!latest) {
    return (
      <div className="widget-container">
        <div className="widget-loading">Cargando...</div>
      </div>
    )
  }

  const cpuPercent = latest.cpu.total
  const ramPercent = (latest.mem.used / latest.mem.total) * 100

  // Sparklines simples (últimos 20 puntos)
  const cpuHistory = samples.slice(-20).map(s => s.cpu.total)
  const ramHistory = samples.slice(-20).map(s => (s.mem.used / s.mem.total) * 100)

  return (
    <div className="widget-container">
      {/* CPU */}
      <div className="widget-row">
        <span className="widget-label">CPU</span>
        <div className="widget-bar">
          <div
            className="widget-bar-fill cpu"
            style={{ width: `${Math.min(cpuPercent, 100)}%` }}
          />
        </div>
        <span className="widget-value">{cpuPercent.toFixed(0)}%</span>
      </div>

      {/* RAM */}
      <div className="widget-row">
        <span className="widget-label">RAM</span>
        <div className="widget-bar">
          <div
            className="widget-bar-fill ram"
            style={{ width: `${Math.min(ramPercent, 100)}%` }}
          />
        </div>
        <span className="widget-value">{ramPercent.toFixed(0)}%</span>
      </div>

      {/* Mini sparkline combinada */}
      <div className="widget-sparkline">
        <svg viewBox="0 0 160 30" preserveAspectRatio="none">
          {/* CPU line */}
          <path
            d={buildSparklinePath(cpuHistory, 160, 30)}
            stroke="#e66f3c"
            strokeWidth="2"
            fill="none"
          />
          {/* RAM line */}
          <path
            d={buildSparklinePath(ramHistory, 160, 30)}
            stroke="#2f9b8f"
            strokeWidth="2"
            fill="none"
            opacity="0.7"
          />
        </svg>
      </div>
    </div>
  )
}
```

---

## 🔧 Paso 6: Estilos Widget

**Archivo:** `src/renderer/components/widget.css` (NUEVO)

```css
.widget-container {
  padding: 12px;
  font-family: 'Segoe UI', system-ui, sans-serif;
  font-size: 11px;
  background: linear-gradient(135deg, rgba(30, 30, 30, 0.95), rgba(20, 20, 20, 0.98));
  border-radius: 10px;
  color: #e0e0e0;
  user-select: none;
  -webkit-app-region: drag; /* Arrastrable */
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.widget-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.widget-label {
  width: 35px;
  font-weight: 600;
  color: #aaa;
}

.widget-bar {
  flex: 1;
  height: 6px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
  overflow: hidden;
}

.widget-bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.2s ease;
}

.widget-bar-fill.cpu {
  background: linear-gradient(90deg, #e66f3c, #ff8c5a);
}

.widget-bar-fill.ram {
  background: linear-gradient(90deg, #2f9b8f, #3fbfaa);
}

.widget-value {
  width: 35px;
  text-align: right;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.widget-sparkline {
  margin-top: 8px;
  height: 30px;
  opacity: 0.8;
}

.widget-loading {
  text-align: center;
  color: #666;
  padding: 20px;
}

/* Clase para cuando está en modo widget */
body.widget-mode {
  overflow: hidden;
}
```

---

## 🔧 Paso 7: Actualizar App.tsx

**Archivo:** `src/renderer/app/App.tsx`

```typescript
import { useMemo, useState } from 'react'
import type { MetricSample } from '../../shared/types'
import { useMetrics } from '../hooks/useMetrics'
import { WidgetView } from '../components/WidgetView'
import { Charts } from '../components/Charts'
import { StatsPanel } from '../components/StatsPanel'
import { DEFAULT_SAMPLING_MS } from '../../shared/constants'

'use client';

export const App = () => {
  const { samples, lastError, paused, setPaused } = useMetrics()
  const [rate, setRate] = useState(DEFAULT_SAMPLING_MS)
  const [alwaysOnTop, setAlwaysOnTop] = useState(true)
  const [widgetMode, setWidgetMode] = useState(true)

  const latest = useMemo<MetricSample | null>(() => {
    return samples.length > 0 ? samples[samples.length - 1] : null
  }, [samples])

  const onApplyRate = () => {
    window.metricsApi.setSamplingRate(rate)
  }

  const togglePause = () => {
    if (paused) {
      window.metricsApi.resume()
      setPaused(false)
    } else {
      window.metricsApi.pause()
      setPaused(true)
    }
  }

  const toggleAlwaysOnTop = () => {
    const next = !alwaysOnTop
    setAlwaysOnTop(next)
    window.metricsApi.setAlwaysOnTop(next)
  }

  // Toggle widget con doble-click
  const handleDoubleClick = () => {
    setWidgetMode(prev => !prev)
    window.metricsApi.toggleWidget()
  }

  // Prevenir selección de texto al hacer doble-click
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.detail > 1) {
      e.preventDefault()
    }
  }

  return (
    <div
      className={`app ${widgetMode ? 'widget-mode' : 'full-mode'}`}
      onDoubleClick={handleDoubleClick}
      onMouseDown={handleMouseDown}
      title={widgetMode ? 'Doble-click para expandir' : 'Doble-click para minimizar'}
    >
      {widgetMode ? (
        <WidgetView samples={samples} />
      ) : (
        <>
          <header className="header">
            <div>
              <h1>Resource Monitor</h1>
            </div>
            <div className="controls">
              <label>
                <span>Rate:</span>
                <input
                  type="number"
                  min={50}
                  max={1000}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  style={{ width: '60px' }}
                />
                <span>ms</span>
              </label>
              <button onClick={onApplyRate}>Apply</button>
              <button onClick={togglePause}>{paused ? '▶️' : '⏸️'}</button>
              <button onClick={toggleAlwaysOnTop} title={alwaysOnTop ? 'Disable Always On Top' : 'Enable Always On Top'}>
                {alwaysOnTop ? '📌' : '📍'}
              </button>
            </div>
          </header>

          <main className="content">
            <Charts samples={samples} />
            <StatsPanel latest={latest} />
          </main>

          {lastError ? (
            <footer className="error">
              <strong>Sensor error:</strong> {lastError.message}
            </footer>
          ) : null}
        </>
      )}
    </div>
  )
}
```

---

## 🔧 Paso 8: Actualizar Preload

**Archivo:** `src/preload/index.ts`

```typescript
import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/ipc.js'
import type { MetricsApi } from '../shared/types.js'

contextBridge.exposeInMainWorld('metricsApi', {
  subscribe: (handler: (sample: any) => void) => {
    ipcRenderer.on(IPC_CHANNELS.metricsTick, (_event, sample) => handler(sample))
    return () => {
      ipcRenderer.removeAllListeners(IPC_CHANNELS.metricsTick)
    }
  },

  onError: (handler: (error: any) => void) => {
    ipcRenderer.on(IPC_CHANNELS.metricsError, (_event, error) => handler(error))
    return () => {
      ipcRenderer.removeAllListeners(IPC_CHANNELS.metricsError)
    }
  },

  setSamplingRate: (valueMs: number) => {
    ipcRenderer.send(IPC_CHANNELS.metricsControl, { type: 'setSamplingRate', valueMs })
  },

  pause: () => {
    ipcRenderer.send(IPC_CHANNELS.metricsControl, { type: 'pause' })
  },

  resume: () => {
    ipcRenderer.send(IPC_CHANNELS.metricsControl, { type: 'resume' })
  },

  setAlwaysOnTop: (value: boolean) => {
    ipcRenderer.send(IPC_CHANNELS.windowControl, { type: 'alwaysOnTop', value })
  },

  toggleWidget: () => {
    ipcRenderer.send(IPC_CHANNELS.windowControl, { type: 'toggleWidget' })
  }
} as MetricsApi)
```

---

## 🔧 Paso 9: Actualizar Tray Menu

**Archivo:** `src/main/tray/tray.ts`

```typescript
import { Tray, Menu, nativeImage, BrowserWindow, app, ipcMain } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Sampler } from '../sampling/sampler.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
let tray: Tray | null = null

export const initTray = (params: { mainWindow: BrowserWindow; sampler: Sampler }) => {
  const { mainWindow, sampler } = params
  if (!tray) {
    const iconPath = path.join(__dirname, 'tray.png')
    const icon = nativeImage.createFromPath(iconPath)
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon)
    tray.setToolTip('Resource Monitor')
  }

  let paused = false
  let widgetMode = true

  const toggleWindow = () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide()
    } else {
      mainWindow.show()
      mainWindow.focus()
    }
  }

  const toggleWidgetMode = () => {
    widgetMode = !widgetMode
    mainWindow.webContents.send('widget:toggle')
  }

  const updateMenu = () => {
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Mostrar/Ocultar', click: toggleWindow },
      {
        label: widgetMode ? 'Modo Ventana' : 'Modo Widget',
        click: toggleWidgetMode
      },
      {
        label: paused ? 'Reanudar muestreo' : 'Pausar muestreo',
        click: () => {
          paused = !paused
          if (paused) sampler.pause()
          else sampler.resume()
          updateMenu()
        }
      },
      { type: 'separator' },
      { label: 'Salir', click: () => app.quit() }
    ])
    tray?.setContextMenu(contextMenu)
  }

  updateMenu()
  tray.on('double-click', toggleWindow)
}
```

---

## 🔧 Paso 10: Actualizar Charts.tsx (Opcional)

**Archivo:** `src/renderer/components/Charts.tsx`

Agregar detección para cuando hay pocas muestras:

```typescript
export const Charts = ({ samples }: { samples: MetricSample[] }) => {
  // Si hay menos de 5 muestras, mostrar mensaje simple
  if (samples.length < 5) {
    return (
      <section className="panel hero">
        <h2>Live Metrics</h2>
        <p>Esperando datos... ({samples.length} muestras)</p>
      </section>
    )
  }

  // ... resto del código existente
}
```

---

## ✅ Checklist de Implementación

- [ ] Paso 1: Modificar `mainWindow.ts` con configuración widget
- [ ] Paso 2: Agregar canales IPC en `shared/ipc.ts`
- [ ] Paso 2b: Actualizar `shared/types.ts` con `toggleWidget`
- [ ] Paso 3: Implementar handler `toggleWidget` en `main/ipc/handlers.ts`
- [ ] Paso 4: Implementar cleanup total en `main/index.ts`
- [ ] Paso 5: Crear `WidgetView.tsx` componente minimalista
- [ ] Paso 6: Crear `widget.css` estilos
- [ ] Paso 7: Actualizar `App.tsx` con toggle doble-click
- [ ] Paso 8: Actualizar `preload/index.ts` con método `toggleWidget`
- [ ] Paso 9: Actualizar `tray.ts` con opción toggle
- [ ] Paso 10: Probar cierre = cleanup total de procesos
- [ ] Paso 11: Probar toggle widget/ventana
- [ ] Paso 12: Probar always-on-top

---

## 🎨 Diseño Visual del Widget

```
┌─────────────────────────┐
│ CPU  ████████░░  45%    │  ← Barra + porcentaje
│ RAM  ██████░░░░  32%    │  ← Barra + porcentaje
│ ─────────────────────   │
│  ╱╲  ╱╲    ╱╲           │  ← Sparkline CPU (naranja)
│ ╱  ╲╱  ╲╱╲╱╲  ╲         │  ← Sparkline RAM (verde)
└─────────────────────────┘
  180px × 140px
```

### Colores

| Elemento | Color |
|----------|-------|
| Fondo | Gradiente oscuro semitransparente |
| CPU | `#e66f3c` (naranja) |
| RAM | `#2f9b8f` (verde azulado) |
| Texto | `#e0e0e0` (blanco suave) |
| Barras | Gradiente con opacidad |

---

## 🚀 Comandos para Implementar

```bash
# 1. Navegar al directorio del proyecto
cd C:\Users\DELL\Desktop\taskManager

# 2. Crear archivos nuevos
cd src\renderer\components
New-Item WidgetView.tsx -ItemType File
New-Item widget.css -ItemType File

# 3. Volver al root y desarrollar
cd C:\Users\DELL\Desktop\taskManager

# 4. Probar en desarrollo
npm run dev
```

---

## 📝 Notas para IA Futuras

1. **Cleanup es crítico**: Al cerrar, DEBES llamar `sampler.stop()`, `endSession()`, `closeDatabase()`, y `app.quit()`
2. **Widget mode por defecto**: La app debe iniciar en modo widget (180x140px)
3. **Doble-click**: Toggle entre widget y ventana completa
4. **Always on top**: Activado por defecto en modo widget
5. **Transparente**: Usar `transparent: true` y `frame: false` para look limpio
6. **No taskbar**: `skipTaskbar: true` en modo widget
7. **Arrastrable**: El widget tiene `-webkit-app-region: drag` para poder moverlo

---

## 🔍 Testing

### Pruebas de Cleanup Total

1. Abrir la aplicación
2. Abrir Task Manager
3. Cerrar la aplicación desde la X
4. Verificar que NO queden procesos `electron.exe` o `node.exe`

### Pruebas de Toggle

1. Doble-click en el widget → debe expandir a ventana completa
2. Doble-click en ventana completa → debe colapsar a widget
3. Click derecho en tray → "Modo Widget/Ventana" debe funcionar

### Pruebas de Always on Top

1. Abrir widget
2. Abrir otra ventana (Chrome, VSCode, etc.)
3. Verificar que el widget permanece visible sobre las demás

---

## 🐛 Posibles Problemas y Soluciones

| Problema | Solución |
|----------|----------|
| El widget no es arrastrable | Verificar `-webkit-app-region: drag` en CSS |
| Cleanup no funciona | Asegurar que `isQuitting = true` antes de `app.quit()` |
| Toggle no responde | Verificar que IPC channels están bien registrados |
| Sparkline se ve mal | Ajustar `buildSparklinePath` para manejar arrays vacíos |
| Bordes no redondeados | Verificar `transparent: true` en mainWindow config |

---

**Fin del Plan**
