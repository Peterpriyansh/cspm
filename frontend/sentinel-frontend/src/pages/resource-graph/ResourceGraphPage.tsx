import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Background, Controls, ReactFlow, type Edge, type Node } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useScope } from '@/app/providers/ScopeProvider'
import { getGraph } from '@/services/graphService'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import type { Severity } from '@/types'
import '@/components/ui/ui.css'

export default function ResourceGraphPage() {
  const { selectedAccountId } = useScope()
  const { data, isLoading, error } = useQuery({
    queryKey: ['graph', selectedAccountId],
    queryFn: () => getGraph(selectedAccountId),
  })
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)

  useEffect(() => {
    setSel(null)
  }, [selectedAccountId])

  const nodes = useMemo<Node[]>(() => (data?.nodes ?? []).map((n) => {
    const hit = !q || `${n.label} ${n.kind}`.toLowerCase().includes(q.toLowerCase())
    return {
      id: n.id,
      position: { x: n.x, y: n.y },
      data: { label: `${n.kind}: ${n.label}` },
      style: {
        background: 'var(--color-surface-elevated)',
        color: 'var(--color-text)',
        fontSize: 12,
        width: 190,
        opacity: hit ? 1 : 0.25,
        border: `2px solid var(--severity-${n.risk.toLowerCase()})`
      }
    }
  }), [data, q])

  const edges = useMemo<Edge[]>(() => (data?.edges ?? []).map(([s, t]) => ({
    id: `${s}-${t}`,
    source: s,
    target: t,
    animated: false
  })), [data])

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState message={(error as Error)?.message ?? 'Unknown error'} />

  if (data.nodes.length === 0) {
    return (
      <>
        <div className="page-head">
          <h1>Resource Graph</h1>
          <p>Visual cloud resource topology and live security risk mapping</p>
        </div>
        <section className="card" style={{ padding: '48px 24px', textAlign: 'center' }}>
          <EmptyState text="No discovered cloud resources found. Connect an AWS account and run a security scan to visualize resource topology." />
        </section>
      </>
    )
  }

  const node = data.nodes.find((n) => n.id === sel)

  return (
    <>
      <div className="page-head">
        <h1>Resource Graph</h1>
        <p>Visual cloud resource topology and live security risk mapping</p>
      </div>
      <div className="toolbar">
        <input
          type="search"
          aria-label="Search graph"
          placeholder="Search resources…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="graph-layout">
        <div className="graph-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            colorMode="dark"
            fitView
            nodesDraggable={false}
            onNodeClick={(_, n) => setSel(n.id)}
            onPaneClick={() => setSel(null)}
          >
            <Background />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
        <aside className="card" aria-label="Node details">
          <h2>Details</h2>
          {node ? (
            <dl className="kv" style={{ gridTemplateColumns: '80px 1fr' }}>
              <dt>Name</dt>
              <dd>{node.label}</dd>
              <dt>Type</dt>
              <dd>{node.kind}</dd>
              <dt>Risk</dt>
              <dd><SeverityBadge severity={(node.risk as Severity) || 'INFO'} /></dd>
              <dt>Note</dt>
              <dd>{node.note}</dd>
            </dl>
          ) : (
            <p className="hint">Select a node to inspect it. Border color and the badge show risk.</p>
          )}
        </aside>
      </div>
    </>
  )
}
