interface Props { page: number; pages: number; total: number; onChange: (p: number) => void }
export function Pagination({ page, pages, total, onChange }: Props) {
  return (
    <nav className="pager" aria-label="Pagination"><span className="hint">Page {page + 1} of {pages} · {total} rows</span>
      <button className="btn" disabled={page === 0} onClick={() => onChange(page - 1)}>Previous</button>
      <button className="btn" disabled={page + 1 >= pages} onClick={() => onChange(page + 1)}>Next</button></nav>
  )
}
