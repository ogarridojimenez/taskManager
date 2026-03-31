export type MetricSample = {
  ts: number
  source: 'native' | 'fallback'
  cpu: {
    total: number
    user: number
    system: number
  }
  mem: {
    used: number
    total: number
  }
  disk: {
    readBytes: number
    writeBytes: number
  }
  net: {
    rxBytes: number
    txBytes: number
  }
}

export type MetricsControlMessage =
  | { type: 'setSamplingRate'; valueMs: number }
  | { type: 'pause' }
  | { type: 'resume' }

export type WindowControlMessage =
  | { type: 'alwaysOnTop'; value: boolean }
  | { type: 'toggleWidget' }

export type MetricsError = {
  ts: number
  message: string
  source: 'native' | 'fallback'
}

export type MetricsApi = {
  subscribe: (handler: (sample: MetricSample) => void) => () => void
  onError: (handler: (error: MetricsError) => void) => () => void
  onWidgetModeChange: (handler: (mode: boolean) => void) => () => void
  setSamplingRate: (valueMs: number) => void
  pause: () => void
  resume: () => void
  setAlwaysOnTop: (value: boolean) => void
  toggleWidget: () => Promise<void>
}



