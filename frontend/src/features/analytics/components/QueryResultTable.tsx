import type { AnalysisResponse } from '../../analysis-chat/types'

export function QueryResultTable({ rows }: { rows: AnalysisResponse['rows'] }) {
  const columns = Object.keys(rows[0] ?? {})
  if (!columns.length) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-surface-2/60 px-4 py-8 text-center text-sm text-muted">
        No matching rows.
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface-1">
      <div className="flex items-center justify-between border-b border-line bg-surface-2/70 px-4 py-2 font-mono text-[10px] text-muted">
        <span>QUERY RESULT</span>
        <span className="tabular-nums">{rows.length.toLocaleString()} {rows.length === 1 ? 'row' : 'rows'}</span>
      </div>
      <div className="max-h-96 overflow-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="sticky top-0 z-10 border-b border-line bg-surface-2/95 font-mono text-[11px] uppercase tracking-wider text-text-soft backdrop-blur-md">
            <tr>
              {columns.map(column => (
                <th key={column} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">
                  {column.replaceAll('_', ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row, index) => (
              <tr key={index} className="transition-colors hover:bg-surface-2/60">
                {columns.map(column => {
                  const value = row[column]
                  const isNumeric = typeof value === 'number'
                  return (
                    <td
                      key={column}
                      className={`max-w-72 break-words px-4 py-2.5 tabular-nums ${
                        isNumeric ? 'font-mono text-text' : 'text-text-soft'
                      }`}
                    >
                      {isNumeric
                        ? value.toLocaleString(undefined, { maximumFractionDigits: 6 })
                        : String(value ?? '—')}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
