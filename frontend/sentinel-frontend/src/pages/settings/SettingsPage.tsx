import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getSettings, saveSettings } from '@/services/settingsService'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { ErrorState, LoadingState } from '@/components/ui/States'
import '@/components/ui/ui.css'

export default function SettingsPage() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({ queryKey: ['settings'], queryFn: getSettings })
  const [tab, setTab] = useState('Profile')
  const [vals, setVals] = useState<Record<string, string | boolean>>({})
  const toast = useToast()

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState message={(error as Error)?.message ?? 'Unknown error'} />

  const handleSave = async () => {
    const updatedSettings = { ...data }
    if (updatedSettings[tab]) {
      updatedSettings[tab] = updatedSettings[tab].map((field) => ({
        ...field,
        value: vals[field.key] !== undefined ? (vals[field.key] as any) : field.value
      }))
    }
    await saveSettings(updatedSettings)
    queryClient.setQueryData(['settings'], updatedSettings)
    toast(`${tab} preferences saved successfully`)
  }

  return (
    <>
      <div className="page-head">
        <h1>Settings</h1>
        <p>Platform security, scanning cadence, and compliance preferences</p>
      </div>
      <Tabs
        tabs={Object.keys(data).map((t) => ({ id: t, label: t }))}
        value={tab}
        onChange={setTab}
      />
      <section className="card" role="tabpanel" style={{ maxWidth: 560 }}>
        {data[tab].map((f) => {
          const v = vals[f.key] ?? f.value
          const set = (x: string | boolean) => setVals((s) => ({ ...s, [f.key]: x }))
          return f.kind === 'toggle' ? (
            <label key={f.key} className="field toggle">
              <input
                type="checkbox"
                checked={Boolean(v)}
                onChange={(e) => set(e.target.checked)}
              />
              {f.label}
            </label>
          ) : f.kind === 'select' ? (
            <label key={f.key} className="field">
              {f.label}
              <select
                value={String(v)}
                onChange={(e) => set(e.target.value)}
              >
                {f.options?.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          ) : (
            <label key={f.key} className="field">
              {f.label}
              <input
                value={String(v)}
                onChange={(e) => set(e.target.value)}
              />
            </label>
          )
        })}
        <button
          className="btn btn--primary"
          onClick={handleSave}
        >
          Save changes
        </button>
      </section>
    </>
  )
}
