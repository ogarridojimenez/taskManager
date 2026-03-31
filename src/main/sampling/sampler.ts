import { EventEmitter } from 'node:events'
import { performance } from 'node:perf_hooks'
import { DEFAULT_SAMPLING_MS, MAX_SAMPLING_MS, MIN_SAMPLING_MS } from '../../shared/constants.js'
import type { MetricSample, MetricsError } from '../../shared/types.js'
import { validateSample } from '../../shared/validation.js'
import { createWriter, type DatabaseHandle } from '../storage/db.js'
import { NativeProvider } from './providers/nativeProvider.js'
import { FallbackProvider } from './providers/fallbackProvider.js'

export type Sampler = EventEmitter & {
  start: () => void
  stop: () => void
  pause: () => void
  resume: () => void
  setSamplingRate: (valueMs: number) => void
}

export type MetricsProvider = {
  read: () => Promise<MetricSample>
}

type SamplerOptions = {
  db: DatabaseHandle
  sessionId: number
}

class SamplerImpl extends EventEmitter {
  private intervalMs = DEFAULT_SAMPLING_MS
  private timer: NodeJS.Timeout | null = null
  private inFlight = false
  private paused = false
  private provider: MetricsProvider
  private fallback: MetricsProvider
  private writer
  private lastErrorLogAt = 0

  constructor(options: SamplerOptions) {
    super()
    this.provider = new NativeProvider()
    this.fallback = new FallbackProvider()
    this.writer = createWriter(options.db, options.sessionId)
  }

  start() {
    if (this.timer) return
    this.paused = false
    this.scheduleNext(0)
  }

  stop() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.writer.stop()
  }

  pause() {
    this.paused = true
  }

  resume() {
    this.paused = false
  }

  setSamplingRate(valueMs: number) {
    const clamped = Math.max(MIN_SAMPLING_MS, Math.min(MAX_SAMPLING_MS, valueMs))
    this.intervalMs = clamped
  }

  private scheduleNext(delay: number) {
    this.timer = setTimeout(() => void this.tick(), delay)
  }

  private async tick() {
    if (this.paused) {
      this.scheduleNext(this.intervalMs)
      return
    }

    if (this.inFlight) {
      this.scheduleNext(this.intervalMs)
      return
    }

    this.inFlight = true
    const start = performance.now()

    try {
      const sample = await this.readWithFallback()
      const validation = validateSample(sample)
      if (validation.ok) {
        this.emit('sample', sample)
        this.writer.enqueueSample(sample)
      } else {
        this.emitError(sample.source, `validation failed: ${validation.reason}`)
      }
    } catch (error) {
      this.emitError('native', error instanceof Error ? error.message : 'unknown error')
    } finally {
      this.inFlight = false
      const elapsed = performance.now() - start
      const delay = Math.max(0, this.intervalMs - elapsed)
      this.scheduleNext(delay)
    }
  }

  private async readWithFallback(): Promise<MetricSample> {
    try {
      return await this.provider.read()
    } catch (error) {
      this.emitError('native', error instanceof Error ? error.message : 'native provider failed')
      return await this.fallback.read()
    }
  }

  private emitError(source: 'native' | 'fallback', message: string) {
    const now = Date.now()
    if (now - this.lastErrorLogAt > 2000) {
      this.lastErrorLogAt = now
      const error: MetricsError = { ts: now, message, source }
      this.emit('error', error)
    }
  }
}

export const createSampler = (options: SamplerOptions): Sampler => {
  return new SamplerImpl(options) as Sampler
}



