import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import '@/components/ui/ui.css'

const STEPS = ['Welcome', 'Choose provider', 'Connect account', 'Run first scan', 'Review findings', 'Improve posture']

export default function OnboardingPage() {
  const [step, setStep] = useState(0)
  const [provider, setProvider] = useState('AWS')
  const [name, setName] = useState('Engineering Production')
  const [scan, setScan] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (scan === null) return
    if (scan >= 100) { setDone(true); setScan(null); return }
    const t = setTimeout(() => setScan(scan + 20), 500)
    return () => clearTimeout(t)
  }, [scan])
  const canNext = step === 3 ? done : step === 2 ? name.trim().length > 2 : true
  return (
    <>
      <div className="page-head"><h1>Getting started</h1><p>Step {step + 1} of {STEPS.length}: {STEPS[step]} · all steps are simulated</p></div>
      <div className="progress" style={{ marginBottom: 16, maxWidth: 560 }} role="progressbar" aria-valuenow={Math.round(((step + 1) / STEPS.length) * 100)}><div style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
      <section className="card" style={{ maxWidth: 560 }}>
        {step === 0 && <p>Welcome. This demo walks through the CSPM lifecycle: connect, discover, assess, prioritise and fix. No real cloud access is used.</p>}
        {step === 1 && <div className="row">{['AWS', 'Azure', 'GCP'].map((p) => <button key={p} className="btn" aria-pressed={provider === p} disabled={p !== 'AWS'} onClick={() => setProvider(p)}>{p}{p !== 'AWS' ? ' (coming later)' : ''}</button>)}</div>}
        {step === 2 && <><label className="field">Account name<input value={name} onChange={(e) => setName(e.target.value)} /></label><p className="hint">No credentials are collected. A backend will later use a read-only role.</p></>}
        {step === 3 && <><span className="sim-tag">SIMULATED SCAN</span><div style={{ margin: '12px 0' }}><button className="btn btn--primary" disabled={scan !== null || done} onClick={() => setScan(0)}>{done ? 'Scan complete' : 'Run first scan'}</button></div>
          {(scan !== null || done) && <div className="progress" role="progressbar" aria-valuenow={done ? 100 : scan ?? 0}><div style={{ width: `${done ? 100 : scan}%` }} /></div>}</>}
        {step === 4 && <p>The simulated scan of <strong>{name}</strong> produced 61 findings, 4 of them critical. <Link to="/findings">Open the Findings list</Link>.</p>}
        {step === 5 && <p>Start with critical findings in <Link to="/remediation">Remediation</Link>, then track progress under <Link to="/trends">Security Trends</Link>.</p>}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
          {step < STEPS.length - 1 ? <button className="btn btn--primary" disabled={!canNext} onClick={() => setStep(step + 1)}>Next</button> : <Link to="/dashboard" className="btn btn--primary" style={{ lineHeight: '28px' }}>Go to dashboard</Link>}
        </div>
      </section>
    </>
  )
}
