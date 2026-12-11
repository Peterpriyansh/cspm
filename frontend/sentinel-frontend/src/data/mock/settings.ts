import type { SettingField } from '@/types'
const t = (key: string, label: string, value: string): SettingField => ({ key, label, kind: 'text', value })
const b = (key: string, label: string, value: boolean): SettingField => ({ key, label, kind: 'toggle', value })
const s = (key: string, label: string, value: string, options: string[]): SettingField => ({ key, label, kind: 'select', value, options })
export const settings: Record<string, SettingField[]> = {
  Profile: [t('name', 'Display name', 'A. Rao'), t('email', 'Email', 'a.rao@example.com'), s('tz', 'Time zone', 'Asia/Kolkata', ['Asia/Kolkata', 'UTC', 'Europe/London'])],
  Security: [b('mfa', 'Require MFA', true), s('session', 'Session timeout', '30 minutes', ['15 minutes', '30 minutes', '60 minutes'])],
  Notifications: [b('critEmail', 'Email on critical findings', true), b('scanDone', 'Notify when scans complete', true), b('digest', 'Weekly digest', false)],
  Scanning: [s('freq', 'Scheduled scan frequency', 'Daily', ['Hourly', 'Daily', 'Weekly']), b('autoNew', 'Scan new accounts automatically', true)],
  Risk: [s('threshold', 'Alert threshold', 'High and above', ['Critical only', 'High and above', 'Medium and above']), b('weightExposure', 'Weight internet exposure higher', true)],
  Compliance: [s('framework', 'Default framework', 'CIS AWS Foundations', ['CIS AWS Foundations', 'NIST', 'ISO 27001', 'SOC 2']), s('coverage', 'Minimum coverage target', '80%', ['70%', '80%', '90%'])],
  Appearance: [s('theme', 'Theme', 'Dark', ['Dark']), s('density', 'Table density', 'Comfortable', ['Comfortable', 'Compact'])],
  Integrations: [b('slack', 'Slack notifications (simulated)', false), b('jira', 'Jira ticketing (simulated)', false), t('webhook', 'Webhook URL', '')],
}
