import { ipcMain, BrowserWindow } from 'electron'
import { IPC_CHANNELS } from '../../shared/ipc.js'
import type { MetricsControlMessage, WindowControlMessage } from '../../shared/types.js'
import type { Sampler } from '../sampling/sampler.js'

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
    }
  })
}
