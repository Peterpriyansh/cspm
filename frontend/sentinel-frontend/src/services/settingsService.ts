import type { SettingField } from '@/types'
import { request } from './http'

const t = (key: string, label: string, value: string): SettingField => ({ key, label, kind: 'text', value })
const b = (key: string, label: string, value: boolean): SettingField => ({ key, label, kind: 'toggle', value })
const s = (key: string, label: string, value: string, options: string[]): SettingField => ({ key, label, kind: 'select', value, options })

const DEFAULT_SETTINGS: Record<string, SettingField[]> = {
  Profile: [
    t('name', 'Display Name', 'Sentinel Operator'),
    t('email', 'Email Address', 'admin@sentinel.local'),
    s('tz', 'Time Zone', 'UTC', ['UTC', 'Asia/Kolkata', 'America/New_York', 'Europe/London'])
  ],
  Security: [
    b('mfa', 'Require MFA for Sentinel Login', true),
    s('session', 'Session Timeout', '30 minutes', ['15 minutes', '30 minutes', '60 minutes'])
  ],
  Notifications: [
    b('critEmail', 'Alert on Critical Findings', true),
    b('scanDone', 'Notify on Scan Completion', true),
    b('digest', 'Weekly Security Digest', false)
  ],
  Scanning: [
    s('freq', 'Scheduled Scan Cadence', 'Daily', ['Hourly', 'Daily', 'Weekly']),
    b('autoNew', 'Scan newly connected accounts automatically', true)
  ],
  Risk: [
    s('threshold', 'Alert Severity Threshold', 'High and above', ['Critical only', 'High and above', 'Medium and above']),
    b('weightExposure', 'Prioritize Internet Exposed Resources', true)
  ],
  Compliance: [
    s('framework', 'Primary Benchmark', 'CIS AWS Foundations v3.0.0', ['CIS AWS Foundations v3.0.0', 'NIST CSF', 'SOC 2']),
    s('coverage', 'Minimum Target Compliance', '85%', ['75%', '85%', '95%'])
  ],
  Appearance: [
    s('theme', 'Interface Theme', 'Dark Mode', ['Dark Mode']),
    s('density', 'Table Display Density', 'Comfortable', ['Comfortable', 'Compact'])
  ]
}

export const getSettings = async (): Promise<Record<string, SettingField[]>> => {
  try {
    const backendSettings = await request<Record<string, SettingField[]>>('/api/settings')
    if (backendSettings && Object.keys(backendSettings).length > 0) {
      localStorage.setItem('sentinel_settings', JSON.stringify(backendSettings))
      return backendSettings
    }
  } catch {
    // Fallback to local cache if offline or unauthenticated
  }

  const saved = localStorage.getItem('sentinel_settings')
  if (saved) {
    try {
      return JSON.parse(saved)
    } catch {
      // fallback
    }
  }

  // Populate email from auth user if available
  const authUser = localStorage.getItem('cspm_user') || localStorage.getItem('sentinel_user')
  if (authUser) {
    try {
      const parsed = JSON.parse(authUser)
      if (parsed.email) {
        DEFAULT_SETTINGS.Profile[1].value = parsed.email
      }
      if (parsed.name || parsed.username) {
        DEFAULT_SETTINGS.Profile[0].value = parsed.name || parsed.username
      }
    } catch {
      // fallback
    }
  }

  return DEFAULT_SETTINGS
}

export const saveSettings = async (settings: Record<string, SettingField[]>): Promise<void> => {
  localStorage.setItem('sentinel_settings', JSON.stringify(settings))

  // Flatten settings payload to persist to backend
  const flatPayload: Record<string, any> = {}
  for (const category of Object.values(settings)) {
    for (const field of category) {
      flatPayload[field.key] = field.value
    }
  }

  try {
    await request('/api/settings', undefined, {
      method: 'PUT',
      body: flatPayload,
    })
  } catch (err) {
    // If backend call fails, local state is still preserved
    console.warn('Backend settings persistence warning:', err)
  }
}
