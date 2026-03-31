import type { MetricSample } from '../../shared/types'

const formatBytes = (value: number) => {
  if (value < 1024) return `${value.toFixed(0)} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

const buildPath = (values: number[], width: number, height: number, min = 0, max?: number) => {
  if (values.length === 0) return ''
  const upper = max ?? Math.max(...values, min + 1)
  const span = Math.max(upper - min, 1)
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1 || 1)) * width
      const y = height - ((value - min) / span) * height
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join(' ')
}

const ChartCard = (props: {
  label: string
  value: string
  unit: string
  values: number[]
  color: string
  min?: number
  max?: number
  compact?: boolean
}) => {
  const { label, value, unit, values, color, min, max, compact = false } = props
  const width = compact ? 180 : 260
  const height = compact ? 40 : 70
  const path = buildPath(values, width, height, min, max)

  return (
    <article className={`card ${compact ? 'card-compact' : ''}`}>
      <header className={compact ? 'header-compact' : ''}>
        <div className={compact ? 'label-value' : ''}>
          <p>{label}</p>
          <div>
            <strong>{value}</strong>
            {unit && <span>{unit}</span>}
          </div>
        </div>
        {!compact && (
          <>
            <p>{label}</p>
            <div>
              <strong>{value}</strong>
              <span>{unit}</span>
            </div>
          </>
        )}
      </header>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label} chart`}>
        <defs>
          <linearGradient id={`grad-${label}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.55" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="sparkline" d={path} stroke={color} />
        <path className="sparkfill" d={`${path} L ${width} ${height} L 0 ${height} Z`} fill={`url(#grad-${label})`} />
      </svg>
    </article>
  )
}

export const Charts = ({ samples }: { samples: MetricSample[] }) => {
  const latest = samples[samples.length - 1]
  if (!latest) {
    return (
      <section className="panel hero">
        <h2>Live Metrics</h2>
        <p>Waiting for samples...</p>
      </section>
    )
  }

  const cpuValues = samples.map((sample) => sample.cpu.total)
  const memValues = samples.map((sample) => sample.mem.used / (1024 * 1024))
  const diskValues = samples.map((sample) => (sample.disk.readBytes + sample.disk.writeBytes) / (1024 * 1024))
  const netValues = samples.map((sample) => (sample.net.rxBytes + sample.net.txBytes) / 1024)

  return (
    <section className="panel hero">
      <div className="hero-head">
        <h2>Live Metrics</h2>
        <p>Samples buffered: {samples.length}</p>
      </div>
      <div className="cards">
        <ChartCard
          label="CPU Total"
          value={latest.cpu.total.toFixed(1)}
          unit="%"
          values={cpuValues}
          color="#e66f3c"
          min={0}
          max={100}
          compact={false}
        />
        <ChartCard
          label="Memory Used"
          value={formatBytes(latest.mem.used)}
          unit=""
          values={memValues}
          color="#2f9b8f"
          compact={false}
        />
        <ChartCard
          label="Disk IO"
          value={formatBytes(latest.disk.readBytes + latest.disk.writeBytes)}
          unit="/tick"
          values={diskValues}
          color="#6b5b95"
          compact={false}
        />
        <ChartCard
          label="Network"
          value={formatBytes(latest.net.rxBytes + latest.net.txBytes)}
          unit="/tick"
          values={netValues}
          color="#1f5d8a"
          compact={false}
        />
      </div>
    </section>
  )
}
