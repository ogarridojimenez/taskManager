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

export const WidgetView = ({ samples, onDoubleClick }: { samples: MetricSample[]; onDoubleClick?: () => void }) => {
  const latest = samples[samples.length - 1]

  return (
    <div
      className="widget-container"
      onDoubleClick={onDoubleClick}
      style={{ cursor: 'pointer' }}
      title="Doble-click para expandir"
    >
      <div style={{ color: '#fff', padding: '20px', textAlign: 'center' }}>
        <div style={{ marginBottom: '10px', fontSize: '14px', fontWeight: 'bold' }}>Resource Monitor</div>
        {latest ? (
          <>
            <div style={{ marginBottom: '8px' }}>
              <div>CPU: {latest.cpu.total.toFixed(0)}%</div>
              <div>RAM: {((latest.mem.used / latest.mem.total) * 100).toFixed(0)}%</div>
            </div>
          </>
        ) : (
          <div style={{ color: '#aaa' }}>Loading...</div>
        )}
      </div>
    </div>
  )
}
