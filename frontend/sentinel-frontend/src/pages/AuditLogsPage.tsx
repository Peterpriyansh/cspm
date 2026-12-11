import { useEffect, useState } from 'react'

import '@/components/ui/ui.css'

import { request } from '@/services/http'

type AuditLog = {
  id: number
  action: string
  description: string
  timestamp: string
  ipAddress: string
  performedBy?: {
    id: number
    email: string
    name: string
    role: string
  }
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadLogs() {
      try {
        setLoading(true)
        setError('')

        const data = await request<AuditLog[]>(
          '/api/audit-logs',
          () => []
        )

        setLogs(data)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load audit logs'
        )
      } finally {
        setLoading(false)
      }
    }

    loadLogs()
  }, [])

  if (loading) {
    return (
      <div className="page-head">
        <h1>Audit Logs</h1>
        <p>Loading audit activity...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="page-head">
        <h1>Audit Logs</h1>
        <p>{error}</p>
      </div>
    )
  }

  return (
    <>
      <div className="page-head">
        <h1>Audit Logs</h1>

        <p>
          Review security and administrative
          activity across your CSPM environment.
        </p>
      </div>

      <section className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Action</th>
                <th>Description</th>
                <th>Performed By</th>
                <th>IP Address</th>
                <th>Timestamp</th>
              </tr>
            </thead>

            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      textAlign: 'center',
                      padding: 24,
                    }}
                  >
                    No audit logs found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <span className="pill">
                        {log.action}
                      </span>
                    </td>

                    <td>
                      {log.description}
                    </td>

                    <td>
                      {log.performedBy?.name ??
                        log.performedBy?.email ??
                        'Unknown'}
                    </td>

                    <td className="mono">
                      {log.ipAddress || 'UNKNOWN'}
                    </td>

                    <td>
                      {new Date(
                        log.timestamp
                      ).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}