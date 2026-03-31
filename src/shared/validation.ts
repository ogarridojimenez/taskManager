import type { MetricSample } from './types.js'

export type ValidationResult = { ok: true } | { ok: false; reason: string }

const isFiniteNumber = (value: number) => Number.isFinite(value)

export const validateSample = (sample: MetricSample): ValidationResult => {
  if (!isFiniteNumber(sample.ts) || sample.ts <= 0) {
    return { ok: false, reason: 'invalid timestamp' }
  }

  const checks: Array<[string, number, number | null, number | null]> = [
    ['cpu.total', sample.cpu.total, 0, 100],
    ['cpu.user', sample.cpu.user, 0, 100],
    ['cpu.system', sample.cpu.system, 0, 100],
    ['mem.used', sample.mem.used, 0, null],
    ['mem.total', sample.mem.total, 0, null],
    ['disk.readBytes', sample.disk.readBytes, 0, null],
    ['disk.writeBytes', sample.disk.writeBytes, 0, null],
    ['net.rxBytes', sample.net.rxBytes, 0, null],
    ['net.txBytes', sample.net.txBytes, 0, null]
  ]

  for (const [label, value, min, max] of checks) {
    if (!isFiniteNumber(value)) return { ok: false, reason: `NaN/Inf in ${label}` }
    if (min !== null && value < min) return { ok: false, reason: `negative in ${label}` }
    if (max !== null && value > max) return { ok: false, reason: `out of range in ${label}` }
  }

  if (sample.mem.total > 0 && sample.mem.used > sample.mem.total) {
    return { ok: false, reason: 'mem.used > mem.total' }
  }

  return { ok: true }
}



