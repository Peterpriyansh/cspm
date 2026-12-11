import '@/components/ui/ui.css'
const TOPICS: [string, string][] = [
  ['Getting started', 'Connect a cloud account, run a scan, then review findings by severity. In this demo every account, scan and finding is simulated.'],
  ['Understanding findings', 'A finding is a resource whose configuration fails a security rule. Each shows the rule, evidence, impact and remediation steps.'],
  ['Understanding the risk score', 'The posture score summarises open findings weighted by severity and exposure. Here it is a fixed demo value; a backend will compute it.'],
  ['Cloud accounts', 'Accounts are the environments being monitored. Status shows whether the last connection test and sync succeeded.'],
  ['Security rules', 'Rules are checks such as public S3 access or missing MFA. Pass rate is the share of evaluated resources that comply.'],
  ['Compliance', 'Frameworks map rules to controls. Scores reflect configuration coverage and are not an official certification or audit result.'],
  ['Remediation', 'Assign an owner, start work, then resolve. Accept risk or suppress only with a documented reason and expiry via an exception.'],
]
export default function HelpPage() {
  return (
    <>
      <div className="page-head"><h1>Help</h1><p>How this product works</p></div>
      <section className="card" style={{ maxWidth: 720 }}>{TOPICS.map(([t, d]) => <details key={t}><summary>{t}</summary><p>{d}</p></details>)}</section>
    </>
  )
}
