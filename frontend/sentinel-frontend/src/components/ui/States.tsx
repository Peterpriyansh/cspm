import { Skeleton } from './Skeleton'

export const LoadingState = () => (
  <div role="status" aria-label="Loading">
    <span className="sr-only">Loading security data</span>
    <Skeleton height={28} width="30%" />
    <div style={{ height: 12 }} />
    <Skeleton height={90} />
    <div style={{ height: 12 }} />
    <Skeleton height={220} />
  </div>
)

export const ErrorState = ({ message }: { message: string }) => (
  <div className="state state--error" role="alert">
    Failed to load: {message}
  </div>
)

export const EmptyState = ({
  text,
  title,
  message,
}: {
  text?: string
  title?: string
  message?: string
}) => (
  <div className="state" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
    {title && <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>{title}</h3>}
    <p style={{ margin: 0, color: 'var(--color-text-subtle)' }}>
      {message ?? text ?? 'No data available'}
    </p>
  </div>
)
