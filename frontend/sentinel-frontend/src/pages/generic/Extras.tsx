import { Bars } from '@/components/charts/Bars'
import type { Extras } from '@/types'
const SEV = ['Critical', 'High', 'Medium', 'Low']
const LEVEL: Record<string, string> = { W: 'Read/Write', R: 'Read', '-': 'No access' }

export function PageExtras({ path, data }: { path: string; data?: Extras }) {
  if (!data) return null
  if (path === '/risk') return (
    <div className="grid grid--2">
      <section className="card"><h2>Risk heatmap: findings by service and severity</h2><div className="table-wrap"><table>
        <thead><tr><th>Service</th>{SEV.map((s) => <th key={s}>{s}</th>)}</tr></thead>
        <tbody>{data.heatmap.map((r) => <tr key={r.service}><td>{r.service}</td>{r.counts.map((n, i) => <td key={i} className="heat" style={{ background: `rgba(255,69,96,${Math.min(0.55, n / 14)})` }}>{n}</td>)}</tr>)}</tbody>
      </table></div></section>
      <section className="card"><h2>Risk score by category</h2><Bars data={data.riskByCategory} /></section>
    </div>
  )
  if (path === '/compliance') return <section className="card" style={{ marginBottom: 16 }}><h2>Framework compliance mapping</h2><Bars data={data.frameworkScores} /></section>
  if (path === '/users') return (
    <section className="card" style={{ marginBottom: 16 }}><h2>Permission matrix</h2><div className="table-wrap"><table>
      <thead><tr><th>Role</th>{data.modules.map((m) => <th key={m}>{m}</th>)}</tr></thead>
      <tbody>{data.roles.map((r) => <tr key={r.role}><td>{r.role}</td>{[...r.access].map((a, i) => <td key={i}>{LEVEL[a]}</td>)}</tr>)}</tbody>
    </table></div></section>
  )
  return null
}
