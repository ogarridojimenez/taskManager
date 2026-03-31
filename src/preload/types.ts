import type { MetricsApi } from '../shared/types.js'

declare global {
  interface Window {
    metricsApi: MetricsApi
  }
}

export {}



