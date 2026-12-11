const PRESETS = [7, 30, 90]
export function RangeTabs({ days, onChange }: { days: number; onChange: (d: number) => void }) {
  return (
    <div className="row" role="group" aria-label="Time range">
      {PRESETS.map((d) => <button key={d} className="btn" aria-pressed={days === d} onClick={() => onChange(d)}>{d}D</button>)}
      <label className="hint">Custom <input type="number" min={2} max={90} placeholder="days" aria-label="Custom days" className="num" value={PRESETS.includes(days) ? '' : days}
        onChange={(e) => onChange(Math.min(90, Math.max(2, Number(e.target.value) || 2)))} /></label>
    </div>
  )
}
