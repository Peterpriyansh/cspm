import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
export function Bars({ data }: { data: { name: string; value: number }[] }) {
  return (
    <div style={{ height: 240 }}><ResponsiveContainer>
      <BarChart data={data}><CartesianGrid stroke="var(--color-border)" vertical={false} />
        <XAxis dataKey="name" stroke="var(--color-text-subtle)" fontSize={11} /><YAxis stroke="var(--color-text-subtle)" fontSize={11} />
        <Tooltip contentStyle={{ background: 'var(--color-surface-elevated)', border: '1px solid var(--color-border-strong)' }} />
        <Bar dataKey="value" fill="var(--color-accent)" /></BarChart>
    </ResponsiveContainer></div>
  )
}
