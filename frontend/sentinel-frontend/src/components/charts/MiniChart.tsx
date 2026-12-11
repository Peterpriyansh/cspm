import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity } from 'lucide-react'

interface Props {
  title: string
  data: object[]
  dataKey: string
  color: string
  domain?: [number | string, number | string]
}

export function MiniChart({ title, data, dataKey, color, domain }: Props) {
  const hasData = Array.isArray(data) && data.length > 0

  return (
    <section className="card" aria-label={title}>
      <h2>{title}</h2>
      <div style={{ height: 160, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {!hasData ? (
          <div style={{ textAlign: 'center', color: 'var(--color-text-subtle)', padding: '24px 12px' }}>
            <Activity size={24} style={{ margin: '0 auto 8px', opacity: 0.5, display: 'block' }} />
            <div style={{ fontSize: 13, fontWeight: 500 }}>Insufficient scan history</div>
            <div style={{ fontSize: 11, marginTop: 4, opacity: 0.8 }}>Run periodic scans to record posture progression</div>
          </div>
        ) : (
          <ResponsiveContainer>
            <AreaChart data={data}>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="date" stroke="var(--color-text-subtle)" fontSize={10} minTickGap={24} />
              <YAxis stroke="var(--color-text-subtle)" fontSize={10} domain={domain} width={32} />
              <Tooltip contentStyle={{ background: 'var(--color-surface-elevated)', border: '1px solid var(--color-border-strong)' }} />
              <Area dataKey={dataKey} stroke={color} fill={color} fillOpacity={0.12} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  )
}
