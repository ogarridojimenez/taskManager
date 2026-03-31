import { contextBridge, ipcRenderer } from 'electron'

const IPC_CHANNELS = {
  metricsTick: 'metrics:tick',
  metricsError: 'metrics:error',
  metricsControl: 'metrics:control',
  windowControl: 'window:control',
  widgetToggle: 'widget:toggle'
} as const

const api = {
  subscribe: (handler: (s: any) => void) => {
    const listener = (_event: any, sample: any) => handler(sample)
    ipcRenderer.on(IPC_CHANNELS.metricsTick, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.metricsTick, listener)
  },
  onError: (handler: (e: any) => void) => {
    const listener = (_event: any, error: any) => handler(error)
    ipcRenderer.on(IPC_CHANNELS.metricsError, listener)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.metricsError, listener)
  },
  onWidgetModeChange: (handler: (mode: boolean) => void) => {
    const listener = (_event: any, mode: boolean) => handler(mode)
    ipcRenderer.on('widget:modeChange', listener)
    return () => ipcRenderer.removeListener('widget:modeChange', listener)
  },
  setSamplingRate: (valueMs: any) => {
    ipcRenderer.send(IPC_CHANNELS.metricsControl, { type: 'setSamplingRate', valueMs })
  },
  pause: () => { ipcRenderer.send(IPC_CHANNELS.metricsControl, { type: 'pause' }) },
  resume: () => { ipcRenderer.send(IPC_CHANNELS.metricsControl, { type: 'resume' }) },
  setAlwaysOnTop: (value: any) => {
    ipcRenderer.send(IPC_CHANNELS.windowControl, { type: 'alwaysOnTop', value })
  },
  toggleWidget: () => {
    console.log('[PRELOAD] toggleWidget called')
    ipcRenderer.invoke('toggle-window-size').then((result) => {
      console.log('[PRELOAD] toggle-window-size result:', result)
    }).catch((err) => {
      console.error('[PRELOAD] toggle-window-size error:', err)
    })
  }
}

contextBridge.exposeInMainWorld('metricsApi', api)
