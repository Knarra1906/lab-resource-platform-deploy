import { useState, useEffect, useCallback } from 'react'
import api from '../api/axiosInstance'
import { useAuth } from '../context/AuthContext'
import { formatApiErrorMessage } from '../api/responseError.js'
import {
  getAllowedReportTypes,
  formatReportCellValue,
  downloadReportFile,
} from '../access/reportWorkflow.js'

export default function Reports() {
  const { user } = useAuth()
  const roles = user?.roles || []
  const isSysAdmin = roles.includes('SYSTEM_ADMIN')
  const isPureDeptHead =
    roles.includes('DEPARTMENT_HEAD') &&
    !roles.some((r) => ['INSTITUTION_ADMIN', 'LAB_MANAGER', 'SYSTEM_ADMIN'].includes(r))

  const allowedReportTypes = getAllowedReportTypes(roles)
  const defaultReportType = allowedReportTypes[0]?.type || 'UTILIZATION'

  const [selectedType, setSelectedType] = useState(defaultReportType)
  const [institutions, setInstitutions] = useState([])
  const [institutionsReady, setInstitutionsReady] = useState(!isSysAdmin)
  const [institutionId, setInstitutionId] = useState(user?.institutionId ? String(user.institutionId) : '')
  const [departments, setDepartments] = useState([])
  const [departmentId, setDepartmentId] = useState('')

  // Default date range: last 30 days
  const todayStr = new Date().toISOString().split('T')[0]
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]
  const [startDate, setStartDate] = useState(thirtyDaysAgo)
  const [endDate, setEndDate] = useState(todayStr)

  const [reportResult, setReportResult] = useState(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [exportingFormat, setExportingFormat] = useState(null)
  const [error, setError] = useState('')

  // Sort state
  const [sortField, setSortField] = useState(null)
  const [sortDirection, setSortDirection] = useState('asc')

  // Fetch institutions if sysadmin
  useEffect(() => {
    if (!isSysAdmin) {
      setInstitutionsReady(true)
      return
    }
    api.get('/api/institutions')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : []
        setInstitutions(list)
        setInstitutionId((prev) => prev || (list.length > 0 ? String(list[0].id) : ''))
      })
      .catch((err) => console.warn('Could not load institutions for reports', err))
      .finally(() => setInstitutionsReady(true))
  }, [isSysAdmin])

  // Fetch departments
  useEffect(() => {
    api.get('/api/departments')
      .then((res) => {
        setDepartments(Array.isArray(res.data) ? res.data : [])
      })
      .catch((err) => console.warn('Could not load departments for reports', err))
  }, [])

  const fetchReportPreview = useCallback(async () => {
    if (isSysAdmin && (!institutionsReady || !institutionId)) return
    if (startDate && endDate && startDate > endDate) {
      setError('Start date cannot be after end date.')
      return
    }
    setLoadingPreview(true)
    setError('')
    try {
      const q = new URLSearchParams()
      if (institutionId) q.append('institutionId', institutionId)
      if (departmentId && !isPureDeptHead) q.append('departmentId', departmentId)
      if (startDate) q.append('startDate', startDate)
      if (endDate) q.append('endDate', endDate)

      const res = await api.get(`/api/reports/${selectedType}?${q.toString()}`)
      setReportResult(res.data)
      setSortField(null)
    } catch (err) {
      setError(formatApiErrorMessage(err, 'Failed to generate report preview.'))
      setReportResult(null)
    } finally {
      setLoadingPreview(false)
    }
  }, [selectedType, institutionId, departmentId, startDate, endDate, isSysAdmin, institutionsReady, isPureDeptHead])

  useEffect(() => {
    fetchReportPreview()
  }, [fetchReportPreview])

  const handleExport = async (format) => {
    setExportingFormat(format)
    setError('')
    try {
      await downloadReportFile(api, selectedType, format, {
        institutionId,
        departmentId: isPureDeptHead ? '' : departmentId,
        startDate,
        endDate,
      })
    } catch (err) {
      setError(formatApiErrorMessage(err, `Failed to export ${format.toUpperCase()} report.`))
    } finally {
      setExportingFormat(null)
    }
  }

  // Handle column sorting
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  const sortedRows = (reportResult?.rows || []).slice().sort((a, b) => {
    if (!sortField) return 0
    const valA = a[sortField]
    const valB = b[sortField]
    if (valA === valB) return 0
    if (valA === null || valA === undefined) return 1
    if (valB === null || valB === undefined) return -1
    const comparison = valA > valB ? 1 : -1
    return sortDirection === 'asc' ? comparison : -comparison
  })

  const currentReportMeta = allowedReportTypes.find((r) => r.type === selectedType)

  return (
    <div className="reports-page" style={{ maxWidth: 1300, width: '100%', minWidth: 0, boxSizing: 'border-box', margin: '0 auto', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <header>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <span style={{
            background: 'var(--primary-light, #ccfbf1)',
            color: 'var(--primary, #0f766e)',
            fontSize: '0.75rem',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: 6
          }}>
            ANALYTICS & AUDIT
          </span>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Enterprise Export Hub</span>
        </div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0, color: 'var(--text)' }}>
          Reports & Export Center
        </h1>
        <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.95rem' }}>
          Generate, preview, and download presentation-ready PDF reports and OpenXML Excel workbooks.
        </p>
      </header>

      {/* Report Types Selector Cards */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {allowedReportTypes.map((r) => {
          const isSelected = r.type === selectedType
          return (
            <button
              key={r.type}
              type="button"
              onClick={() => setSelectedType(r.type)}
              style={{
                textAlign: 'left',
                border: isSelected ? '2px solid var(--primary, #0f766e)' : '1px solid var(--border)',
                background: isSelected ? 'var(--surface)' : 'var(--surface-secondary)',
                borderRadius: 10,
                padding: '14px 16px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                boxShadow: isSelected ? '0 4px 12px rgba(15, 118, 110, 0.12)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '1.25rem' }}>{r.icon}</span>
                <strong style={{ fontSize: '0.9rem', color: isSelected ? 'var(--primary, #0f766e)' : 'var(--text)' }}>
                  {r.title}
                </strong>
              </div>
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                {r.description}
              </p>
            </button>
          )
        })}
      </section>

      {/* Filter & Action Toolbar */}
      <section style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '16px 20px',
        display: 'flex',
        flexWrap: 'wrap',
        gap: 14,
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          {isSysAdmin && institutions.length > 0 && (
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>
                Institution
              </label>
              <select
                className="report-filter-control"
                value={institutionId}
                onChange={(e) => setInstitutionId(e.target.value)}
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>{inst.name}</option>
                ))}
              </select>
            </div>
          )}

          {departments.length > 0 && !isPureDeptHead && (
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>
                Department
              </label>
              <select
                className="report-filter-control"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>
              Start Date
            </label>
            <input
              type="date"
              className="report-filter-control"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>
              End Date
            </label>
            <input
              type="date"
              className="report-filter-control"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div style={{ alignSelf: 'flex-end' }}>
            <button
              type="button"
              onClick={fetchReportPreview}
              disabled={loadingPreview}
              style={{
                background: 'var(--primary)',
                color: 'var(--primary-text)',
                border: 'none',
                padding: '7px 16px',
                borderRadius: 6,
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: loadingPreview ? 'not-allowed' : 'pointer'
              }}
            >
              {loadingPreview ? 'Loading…' : '↻ Apply Filters'}
            </button>
          </div>
        </div>

        {/* Export Buttons */}
        <div style={{ display: 'flex', gap: 10, alignSelf: 'flex-end' }}>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={exportingFormat != null || loadingPreview || !reportResult}
            style={{
              background: '#b91c1c',
              color: '#ffffff',
              border: 'none',
              padding: '8px 16px',
              borderRadius: 6,
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: exportingFormat != null || !reportResult ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            {exportingFormat === 'pdf' ? 'Generating PDF…' : '📄 Export PDF'}
          </button>

          <button
            type="button"
            onClick={() => handleExport('xlsx')}
            disabled={exportingFormat != null || loadingPreview || !reportResult}
            style={{
              background: '#15803d',
              color: '#ffffff',
              border: 'none',
              padding: '8px 16px',
              borderRadius: 6,
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: exportingFormat != null || !reportResult ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            {exportingFormat === 'xlsx' ? 'Generating Excel…' : '📊 Export Excel'}
          </button>
        </div>
      </section>

      {/* Error / 10,000 Row Guard alert */}
      {error && (
        <div className="alert alert-danger" style={{
          padding: '14px 18px',
          borderRadius: 8,
          fontSize: '0.9rem'
        }}>
          <strong>Notice:</strong> {error}
        </div>
      )}

      {/* Loading State */}
      {loadingPreview && !reportResult && (
        <div className="report-preview-card" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
          Generating report preview…
        </div>
      )}

      {/* Report Preview Container */}
      {reportResult && (
        <section className="report-preview-card">
          {/* Metadata Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, borderBottom: '1px solid var(--border)', paddingBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text)' }}>
                {reportResult.reportTitle || reportResult.title || currentReportMeta?.title}
              </h2>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                Generated on: {reportResult.generatedAt ? new Date(reportResult.generatedAt).toLocaleString() : new Date().toLocaleString()}
                {' '}| Total Records: <strong>{reportResult.rows?.length || 0}</strong>
              </div>
            </div>
            <div style={{ textAlign: 'right', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Active Period: <strong>{startDate || 'All'}</strong> to <strong>{endDate || 'All'}</strong>
            </div>
          </div>

          {/* Chart Preview Section (SVG Bar Chart) */}
          {reportResult.chartData && reportResult.chartData.length > 0 && (
            <div style={{
              background: 'var(--surface-secondary)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: 16,
              minWidth: 0
            }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: '0 0 12px', color: 'var(--text)' }}>
                📊 Visual Trend & Breakdown
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(() => {
                  const getChartMetric = (pt) => {
                    if (pt?.utilization !== undefined) return { value: Number(pt.utilization) || 0, suffix: '%' }
                    if (pt?.roi !== undefined) return { value: Number(pt.roi) || 0, suffix: '%' }
                    if (pt?.spend !== undefined) return { value: Number(pt.spend) || 0, prefix: '₹' }
                    if (pt?.revenue !== undefined) return { value: Number(pt.revenue) || 0, prefix: '₹' }
                    if (pt?.downtime !== undefined) return { value: Number(pt.downtime) || 0, suffix: ' hrs' }
                    return { value: Number(pt?.value ?? 0) || 0 }
                  }
                  const maxVal = Math.max(...reportResult.chartData.map((pt) => Math.max(0, getChartMetric(pt).value)), 1)
                  return reportResult.chartData.slice(0, 10).map((pt, idx) => {
                    const label = pt.name ?? pt.label ?? `Item ${idx + 1}`
                    const metric = getChartMetric(pt)
                    const pct = metric.value <= 0 ? 4 : Math.min(100, Math.max(5, (metric.value / maxVal) * 100))
                    const formattedVal = Number.isFinite(metric.value)
                      ? `${metric.prefix || ''}${metric.prefix ? metric.value.toLocaleString('en-IN', { maximumFractionDigits: 1 }) : metric.value.toFixed(1)}${metric.suffix || ''}`
                      : String(metric.value)
                    return (
                      <div key={idx} className="report-chart-row">
                        <span className="report-chart-label" title={label}>
                          {label}
                        </span>
                        <div className="report-chart-bar-wrap">
                          <div style={{ width: `${pct}%`, height: '100%', background: 'var(--primary, #0f766e)', borderRadius: 4 }} />
                        </div>
                        <span className="report-chart-value">
                          {formattedVal}
                        </span>
                      </div>
                    )
                  })
                })()}
              </div>
            </div>
          )}

          {/* Data Table */}
          {(!reportResult.rows || reportResult.rows.length === 0) ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No records found matching the specified report filters.
            </div>
          ) : (
            <div className="report-table-scroll">
              <table className="report-preview-table">
                <thead>
                  <tr>
                    {(reportResult.columns || []).map((col) => {
                      const colKey = col.key ?? col.name
                      const colLabel = col.label ?? col.header
                      const isSorted = sortField === colKey
                      const isNum = col.type === 'NUMBER' || col.type === 'CURRENCY' || col.type === 'PERCENTAGE'
                      return (
                        <th
                          key={colKey}
                          onClick={() => handleSort(colKey)}
                          style={{
                            color: isSorted ? 'var(--primary, #0f766e)' : 'var(--text)',
                            textAlign: isNum ? 'right' : 'left'
                          }}
                        >
                          {colLabel}
                          {isSorted && (sortDirection === 'asc' ? ' ↑' : ' ↓')}
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map((row, rowIdx) => (
                    <tr
                      key={rowIdx}
                      style={{
                        background: rowIdx % 2 === 0 ? 'var(--surface)' : 'var(--surface-secondary)'
                      }}
                    >
                      {(reportResult.columns || []).map((col) => {
                        const colKey = col.key ?? col.name
                        const isNum = col.type === 'NUMBER' || col.type === 'CURRENCY' || col.type === 'PERCENTAGE'
                        return (
                          <td
                            key={colKey}
                            style={{
                              textAlign: isNum ? 'right' : 'left'
                            }}
                          >
                            {formatReportCellValue(row[colKey], col.type)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>

                {/* Summary / Totals Row */}
                {reportResult.totals && Object.keys(reportResult.totals).length > 0 && (
                  <tfoot>
                    <tr>
                      {(reportResult.columns || []).map((col, idx) => {
                        const colKey = col.key ?? col.name
                        const totalFallbackMap = {
                          operatingHours: 'totalOperatingHours',
                          usedHours: 'totalUsedHours',
                          utilizationPercentage: 'averageUtilization',
                          utilizationRate: 'averageUtilization',
                          hoursUsed: 'totalHoursUsed',
                          totalSpend: 'totalSpend',
                          allocatedBudget: 'totalBudget',
                          maintenanceCost: 'totalMaintenanceCost',
                          totalDowntimeHours: 'totalDowntimeHours',
                          purchaseCost: 'totalPurchaseCost',
                          usageRevenue: 'totalUsageRevenue',
                          roiPercentage: 'averageRoi',
                          sharedHours: 'totalSharedHours',
                          accruedRevenue: 'totalAccruedRevenue',
                          bookingCount: 'totalBookings',
                          totalBookings: 'totalBookings',
                          externalBookings: 'totalExternalBookings',
                          workOrderCount: 'totalWorkOrders',
                          workOrdersCount: 'totalWorkOrders',
                          totalWorkOrders: 'totalWorkOrders',
                        }
                        const totalVal = reportResult.totals[colKey] ?? (totalFallbackMap[colKey] ? reportResult.totals[totalFallbackMap[colKey]] : undefined)
                        const isNum = col.type === 'NUMBER' || col.type === 'CURRENCY' || col.type === 'PERCENTAGE'
                        return (
                          <td
                            key={colKey}
                            style={{
                              textAlign: isNum ? 'right' : 'left'
                            }}
                          >
                            {idx === 0
                              ? `Total (${reportResult.rows.length} rows)`
                              : totalVal !== undefined
                                ? formatReportCellValue(totalVal, col.type)
                                : '—'}
                          </td>
                        )
                      })}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
