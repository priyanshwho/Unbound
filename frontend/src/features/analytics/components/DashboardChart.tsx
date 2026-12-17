import { useId } from 'react'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { AnalysisResponse } from '../../analysis-chat/types'
import type { DashboardChartType } from '../dashboard-types'
import { QueryResultTable } from './QueryResultTable'

const COLORS = ['#4c91ff', '#c8ee79', '#ff9d72', '#a78bfa', '#43d9c7', '#f2cf5b']

export function DashboardChart({ result, type: requestedType }: { result: AnalysisResponse; type: DashboardChartType }) {
  const gradientId = useId().replace(/:/g, '')
  if (result.kind === 'table') return <QueryResultTable rows={result.rows} />

  const rows = result.rows
    .map(row => ({
      category: String(row.category ?? '(missing group)'),
      value: row.value == null ? null : Number(row.value),
    }))
    .filter(row => row.value === null || Number.isFinite(row.value))

  const measurable = rows.some(row => row.value !== null)
  const type = requestedType === 'pie' && (rows.length > 8 || rows.some(row => row.value === null || row.value < 0) || !rows.some(row => row.value !== null && row.value > 0))
    ? 'bar'
    : requestedType

  const common = { data: rows, margin: { top: 14, right: 16, bottom: 8, left: 0 } }
  const axisColor = 'var(--muted)'
  const tooltipStyle = {
    background: 'var(--surface-1)',
    border: '1px solid var(--line-strong)',
    borderRadius: 12,
    boxShadow: '0 16px 36px -12px var(--shadow)',
    color: 'var(--text)',
    fontSize: 12,
    padding: '8px 12px',
  }

  if (!measurable) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-surface-2/50 px-4 py-8 text-center text-sm text-muted">
        No matching values to chart.
      </div>
    )
  }

  if (type === 'table') {
    return (
      <div className="overflow-hidden rounded-xl border border-line bg-surface-1">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-surface-2/70 font-mono text-[10px] uppercase tracking-wider text-text-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Group</th>
                <th className="px-4 py-3 text-right font-medium">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row, index) => (
                <tr className="transition-colors hover:bg-surface-2/50" key={`${row.category}-${index}`}>
                  <td className="px-4 py-3 text-text">{row.category}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-text-soft">
                    {row.value?.toLocaleString() ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  if (type === 'pie') {
    return (
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip contentStyle={tooltipStyle} />
            <Legend formatter={value => <span style={{ color: axisColor, fontSize: 11 }}>{value}</span>} />
            <Pie
              data={rows}
              dataKey="value"
              nameKey="category"
              innerRadius={56}
              outerRadius={96}
              paddingAngle={3}
              stroke="var(--surface-1)"
              strokeWidth={2}
            >
              {rows.map((row, index) => (
                <Cell key={`${row.category}-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
    )
  }

  if (type === 'line') {
    return (
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart {...common}>
            <CartesianGrid stroke="var(--grid-line)" vertical={false} />
            <XAxis dataKey="category" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={56} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '4 4' }} />
            <Line
              type="monotone"
              dataKey="value"
              name={result.plan.measure ?? 'Rows'}
              stroke={COLORS[0]}
              strokeWidth={3}
              dot={{ fill: COLORS[1], stroke: 'var(--surface-1)', strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6, fill: COLORS[0], stroke: 'var(--surface-1)', strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    )
  }

  const horizontal = type === 'horizontal_bar'
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart {...common} layout={horizontal ? 'vertical' : 'horizontal'}>
          <defs>
            <linearGradient id={`bar-${gradientId}`} x1="0" y1="0" x2={horizontal ? '1' : '0'} y2={horizontal ? '0' : '1'}>
              <stop offset="0%" stopColor="var(--accent-strong)" stopOpacity={0.95} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.72} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--grid-line)" vertical={!horizontal} horizontal={horizontal} />
          {horizontal ? (
            <>
              <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="category" width={114} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
            </>
          ) : (
            <>
              <XAxis dataKey="category" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={56} />
            </>
          )}
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--accent-soft)' }} />
          <Bar
            dataKey="value"
            name={result.plan.measure ?? 'Rows'}
            fill={`url(#bar-${gradientId})`}
            radius={horizontal ? [0, 8, 8, 0] : [8, 8, 0, 0]}
            maxBarSize={44}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
