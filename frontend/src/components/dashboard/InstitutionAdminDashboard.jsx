import { useEffect, useState, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../../api/axiosInstance'
import { formatApiErrorMessage } from '../../api/responseError'
import { useAuth } from '../../context/AuthContext'
import {
  normalizeInstitutionDashboard,
  normalizeLifecycleItem,
  normalizeProcurementRecommendation,
  normalizeSystemMonitoring,
} from '../../access/dashboardModel.js'

export default function InstitutionAdminDashboard() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const isSysAdmin = user?.roles?.includes('SYSTEM_ADMIN')
  const [institutions, setInstitutions] = useState([])
  const [institutionId, setInstitutionId] = useState(
    searchParams.get('institutionId') || (user?.institutionId ? String(user.institutionId) : '')
  )

  const activeTab = searchParams.get('tab') || 'OVERVIEW'

  // Tab 1 state
  const [overview, setOverview] = useState(null)
  const [loadingOverview, setLoadingOverview] = useState(false)
  const [overviewError, setOverviewError] = useState('')

  // Tab 2 state
  const [procurementList, setProcurementList] = useState([])
  const [loadingProcurement, setLoadingProcurement] = useState(false)
  const [procurementFilter, setProcurementFilter] = useState('ALL')

  // Tab 3 state (Lifecycle & ROI)
  const [lifecyclePage, setLifecyclePage] = useState(0)
  const [lifecycleData, setLifecycleData] = useState(null)
  const [loadingLifecycle, setLoadingLifecycle] = useState(false)

  // Tab 4 state (System & Users)
  const [systemData, setSystemData] = useState(null)
  const [loadingSystem, setLoadingSystem] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [error, setError] = useState('')
  const [govModal, setGovModal] = useState(null)
  const [govModalSubmitting, setGovModalSubmitting] = useState(false)

  // Fetch institutions for system admin
  useEffect(() => {
    if (isSysAdmin) {
      api.get('/api/institutions')
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data : []
          setInstitutions(list)
          if (!institutionId && list.length > 0) {
            setInstitutionId(String(list[0].id))
          }
        })
        .catch(() => {})
    }
  }, [isSysAdmin, institutionId])

  const handleTabChange = (tab) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next)
  }

  const handleInstitutionChange = (newInstId) => {
    setInstitutionId(newInstId)
    const next = new URLSearchParams(searchParams)
    if (newInstId) {
      next.set('institutionId', newInstId)
    } else {
      next.delete('institutionId')
    }
    setSearchParams(next)
  }

  // Load Tab 1: Overview
  const loadOverview = useCallback(async () => {
    if (isSysAdmin && !institutionId) return
    setLoadingOverview(true)
    setOverviewError('')
    try {
      const q = new URLSearchParams()
      if (institutionId) q.append('institutionId', institutionId)
      q.append('days', '30')
      const res = await api.get(`/api/dashboard/institution?${q.toString()}`)
      setOverview(res.data)
    } catch (err) {
      setOverviewError(err.response?.data?.message || err.message || 'Failed to load institution overview.')
    } finally {
      setLoadingOverview(false)
    }
  }, [institutionId, isSysAdmin])

  // Load Tab 2: Procurement
  const loadProcurement = useCallback(async () => {
    if (isSysAdmin && !institutionId) return
    setLoadingProcurement(true)
    try {
      const q = new URLSearchParams()
      if (institutionId) q.append('institutionId', institutionId)
      const res = await api.get(`/api/dashboard/institution/procurement?${q.toString()}`)
      setProcurementList(Array.isArray(res.data) ? res.data : [])
      setError('')
    } catch (err) {
      setError(formatApiErrorMessage(err, 'Unable to load procurement recommendations.'))
    } finally {
      setLoadingProcurement(false)
    }
  }, [institutionId, isSysAdmin])

  // Load Tab 3: Lifecycle & ROI
  const loadLifecycle = useCallback(async (page = 0) => {
    if (isSysAdmin && !institutionId) return
    setLoadingLifecycle(true)
    try {
      const q = new URLSearchParams()
      if (institutionId) q.append('institutionId', institutionId)
      q.append('page', String(page))
      q.append('size', '10')
      const res = await api.get(`/api/dashboard/institution/lifecycle?${q.toString()}`)
      setLifecycleData(res.data)
      setLifecyclePage(page)
      setError('')
    } catch (err) {
      setError(formatApiErrorMessage(err, 'Unable to load lifecycle & ROI metrics.'))
    } finally {
      setLoadingLifecycle(false)
    }
  }, [institutionId, isSysAdmin])

  // Load Tab 4: System Monitoring
  const loadSystem = useCallback(async () => {
    if (isSysAdmin && !institutionId) return
    setLoadingSystem(true)
    try {
      const q = new URLSearchParams()
      if (institutionId) q.append('institutionId', institutionId)
      const res = await api.get(`/api/dashboard/institution/system?${q.toString()}`)
      setSystemData(res.data)
      setError('')
    } catch (err) {
      setError(formatApiErrorMessage(err, 'Unable to load system monitoring metrics.'))
    } finally {
      setLoadingSystem(false)
    }
  }, [institutionId, isSysAdmin])

  useEffect(() => {
    if (isSysAdmin && !institutionId) return
    if (activeTab === 'OVERVIEW') loadOverview()
    if (activeTab === 'PROCUREMENT') loadProcurement()
    if (activeTab === 'LIFECYCLE') loadLifecycle(0)
    if (activeTab === 'SYSTEM') loadSystem()
  }, [activeTab, isSysAdmin, institutionId, loadOverview, loadProcurement, loadLifecycle, loadSystem])

  // Approve Department Head
  const handleApproveDeptHead = async (userId) => {
    setActionError('')
    try {
      await api.patch(`/api/users/${userId}/membership/approve`)
      setActionMessage('Department Head registration approved.')
      loadSystem()
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to approve Department Head.')
    }
  }

  // Reject Department Head
  const handleRejectDeptHead = (userId) => {
    setActionError('')
    setGovModal({
      type: 'REJECT_DEPT_HEAD',
      userId,
      reason: 'Registration details could not be verified',
    })
  }

  // Deactivate User
  const handleDeactivateUser = (userId, userEmail) => {
    setActionError('')
    setGovModal({
      type: 'DEACTIVATE_USER',
      userId,
      userEmail,
    })
  }

  const handleConfirmGovernanceModal = async (e) => {
    e.preventDefault()
    if (!govModal || govModalSubmitting) return
    setGovModalSubmitting(true)
    setActionError('')
    try {
      if (govModal.type === 'REJECT_DEPT_HEAD') {
        const reason = govModal.reason?.trim()
        if (!reason) {
          setActionError('Rejection reason is required.')
          setGovModalSubmitting(false)
          return
        }
        await api.patch(`/api/users/${govModal.userId}/membership/reject`, { reason })
        setActionMessage('Department Head registration rejected.')
      } else if (govModal.type === 'DEACTIVATE_USER') {
        await api.patch(`/api/users/${govModal.userId}/deactivate`)
        setActionMessage(`User ${govModal.userEmail} deactivated successfully.`)
      }
      setGovModal(null)
      loadSystem()
    } catch (err) {
      setActionError(err.response?.data?.message || 'Governance action failed.')
      setGovModal(null)
    } finally {
      setGovModalSubmitting(false)
    }
  }

  const normalizedOverview = overview ? normalizeInstitutionDashboard(overview) : null
  const normalizedSystem = systemData ? normalizeSystemMonitoring(systemData) : null

  return (
    <div style={{ maxWidth: 1300, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* 1. Header with Institution Switcher */}
      <section style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '20px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 16
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <span style={{
              background: 'var(--primary-light)',
              color: 'var(--primary)',
              fontSize: '0.75rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 6
            }}>
              {isSysAdmin ? 'SYSTEM ADMINISTRATOR' : 'INSTITUTION ADMINISTRATOR'}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Executive Platform Console</span>
          </div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, margin: 0, color: 'var(--text)' }}>
            Institution Overview & Governance
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {isSysAdmin && institutions.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>Institution:</span>
              <select
                value={institutionId}
                onChange={(e) => handleInstitutionChange(e.target.value)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                  color: 'var(--text)',
                  fontSize: '0.85rem',
                  fontWeight: 600
                }}
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>{inst.name}</option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'OVERVIEW') loadOverview()
              if (activeTab === 'PROCUREMENT') loadProcurement()
              if (activeTab === 'LIFECYCLE') loadLifecycle(lifecyclePage)
              if (activeTab === 'SYSTEM') loadSystem()
            }}
            style={{
              background: 'var(--surface-secondary)',
              border: '1px solid var(--border)',
              padding: '6px 14px',
              borderRadius: 6,
              fontSize: '0.85rem',
              cursor: 'pointer',
              color: 'var(--text)'
            }}
          >
            ↻ Refresh
          </button>
        </div>
      </section>

      {/* Action toast messages */}
      {actionMessage && (
        <div style={{
          padding: '10px 16px',
          background: 'var(--status-active-bg)',
          color: 'var(--status-active)',
          borderRadius: 8,
          border: '1px solid var(--status-active-border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.9rem'
        }}>
          <span>{actionMessage}</span>
          <button type="button" onClick={() => setActionMessage('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--status-active)' }}>✕</button>
        </div>
      )}

      {actionError && (
        <div className="module-alert" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}>✕</button>
        </div>
      )}

      {/* 2. Top Navigation Tabs */}
      <div style={{
        display: 'flex',
        gap: 8,
        borderBottom: '2px solid var(--border)',
        paddingBottom: 2,
        overflowX: 'auto'
      }}>
        {[
          { key: 'OVERVIEW', label: '📊 Overview & Sharing', icon: '📊' },
          { key: 'PROCUREMENT', label: '💡 Procurement Recommendations', icon: '💡' },
          { key: 'LIFECYCLE', label: '🔄 Equipment Lifecycle & ROI', icon: '🔄' },
          { key: 'SYSTEM', label: '🛡️ System & User Governance', icon: '🛡️' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => handleTabChange(tab.key)}
            style={{
              padding: '10px 18px',
              border: 'none',
              background: activeTab === tab.key ? 'var(--primary)' : 'transparent',
              color: activeTab === tab.key ? 'var(--primary-text)' : 'var(--text-muted)',
              borderRadius: '8px 8px 0 0',
              fontWeight: 600,
              fontSize: '0.9rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && activeTab !== 'OVERVIEW' && (
        <div style={{ padding: 14, marginBottom: 16, background: 'var(--status-danger-bg)', color: 'var(--status-danger)', border: '1px solid var(--status-danger-border)', borderRadius: 8 }}>
          {error}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'OVERVIEW' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {loadingOverview && (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
              Loading institution overview…
            </div>
          )}

          {overviewError && (
            <div style={{ padding: 14, background: 'var(--status-danger-bg)', color: 'var(--status-danger)', border: '1px solid var(--status-danger-border)', borderRadius: 8 }}>
              {overviewError}
            </div>
          )}

          {normalizedOverview && (
            <>
              {/* Cost & Budget Summary Cards */}
              <section className="dashboard-kpi-4col">
                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 18 }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>TOTAL USAGE REVENUE / COST</div>
                  <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--primary)', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
                    ₹{Number(normalizedOverview.costAndBudgetSummary.totalUsageCost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    All internal &amp; external usage charges
                  </div>
                </div>

                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 18 }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>BUDGET ALLOCATED</div>
                  <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text)', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
                    ₹{Number(normalizedOverview.costAndBudgetSummary.totalBudgetAllocated || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Department budgets for current fiscal year
                  </div>
                </div>

                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 18 }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>BUDGET SPENT</div>
                  <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--accent-ocean)', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
                    ₹{Number(normalizedOverview.costAndBudgetSummary.totalBudgetSpent || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Spent amount from internal department charges
                  </div>
                </div>

                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 18 }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>BUDGET UTILIZATION</div>
                  <div style={{ fontSize: '1.85rem', fontWeight: 800, color: normalizedOverview.costAndBudgetSummary.budgetUtilizationPercentage > 90 ? 'var(--status-danger)' : 'var(--status-active)', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
                    {normalizedOverview.costAndBudgetSummary.budgetUtilizationPercentage.toFixed(1)}%
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Overall fiscal consumption rate
                  </div>
                </div>
              </section>

              {/* Department Utilization Comparison vs Target (70%) */}
              <section style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 22
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <div>
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                      🏢 Department Utilization vs Target (70%)
                    </h2>
                    <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      Comparison of actual department instrument usage rates against institutional 70% threshold
                    </p>
                  </div>
                </div>

                {normalizedOverview.departmentUtilization.length === 0 ? (
                  <div style={{ padding: '20px 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    No department utilization data recorded yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {normalizedOverview.departmentUtilization.map((d) => {
                      const rate = d.averageUtilization
                      const isHigh = rate >= d.targetUtilization
                      const isMid = rate >= 40.0 && rate < d.targetUtilization
                      const barColor = isHigh ? 'var(--status-active)' : isMid ? 'var(--status-pending)' : 'var(--status-danger)'
                      return (
                        <div key={d.departmentId} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                            <strong style={{ color: 'var(--text)' }}>{d.departmentName}</strong>
                            <span style={{ fontWeight: 700, color: barColor, fontVariantNumeric: 'tabular-nums' }}>
                              {rate.toFixed(1)}% {rate >= d.targetUtilization ? '(Target Met)' : ''}
                            </span>
                          </div>
                          <div style={{ height: 10, background: 'var(--surface-secondary)', borderRadius: 5, overflow: 'hidden', position: 'relative' }}>
                            <div style={{ width: `${Math.min(100, rate)}%`, height: '100%', background: barColor }} />
                            <div style={{ position: 'absolute', top: 0, left: `${d.targetUtilization}%`, width: 2, height: '100%', background: 'var(--text)' }} title={`Target ${d.targetUtilization}%`} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* Monthly Trends & Idle Equipment Alerts */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 20 }}>
                {/* Monthly Trends Visual Column Chart */}
                <section style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 20
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                      📈 Monthly Utilization Trends
                    </h2>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target 70%</span>
                  </div>
                  {normalizedOverview.monthlyUtilizationTrends.length === 0 ? (
                    <div style={{ padding: '24px 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      Historical monthly snapshot trends will appear once daily utilization snapshots are captured.
                    </div>
                  ) : (
                    <div className="monthly-trends-chart" role="region" aria-label="Monthly utilization trends chart">
                      <div className="monthly-trends-plot">
                        <div className="monthly-trends-target-line" title="70% Target" />
                        {normalizedOverview.monthlyUtilizationTrends.map((t) => {
                          const barHeight = Math.max(4, Math.min(100, t.averageUtilization))
                          return (
                            <div
                              key={t.label}
                              className="monthly-trends-bar-col"
                              title={`${t.label}: ${t.averageUtilization.toFixed(1)}% (${t.sessionCount} sessions, ${t.totalUsedHours.toFixed(1)}h used)`}
                            >
                              <span className="monthly-trends-value">{t.averageUtilization.toFixed(1)}%</span>
                              <div className="monthly-trends-bar" style={{ height: `${barHeight}%` }} />
                            </div>
                          )
                        })}
                      </div>
                      <div className="monthly-trends-xlabels">
                        {normalizedOverview.monthlyUtilizationTrends.map((t) => (
                          <span key={`label-${t.label}`} className="monthly-trends-xlabel">{t.label}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* Idle Equipment Alerts */}
                <section style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 20
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                      ⚠️ Idle Equipment Alerts
                    </h2>
                    <span style={{
                      fontSize: '0.75rem',
                      color: 'var(--status-pending)',
                      background: 'var(--status-pending-bg)',
                      border: '1px solid var(--status-pending-border)',
                      padding: '2px 8px',
                      borderRadius: 6,
                      fontWeight: 700
                    }}>
                      14+ days idle
                    </span>
                  </div>

                  {normalizedOverview.idleEquipmentAlerts.length === 0 ? (
                    <div style={{ padding: '24px 0', color: 'var(--status-active)', fontSize: '0.85rem' }}>
                      ✓ Excellent! No idle equipment detected across the institution.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {normalizedOverview.idleEquipmentAlerts.slice(0, 5).map((item) => (
                        <div
                          key={item.equipmentId}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: 'var(--status-pending-bg)',
                            border: '1px solid var(--status-pending-border)',
                            borderRadius: 8,
                            padding: '8px 12px'
                          }}
                        >
                          <div>
                            <strong style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{item.equipmentName}</strong>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {item.departmentName || 'General'} • {item.daysIdle || 14}+ days idle
                            </div>
                          </div>
                          <Link
                            to="/equipment"
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              color: 'var(--status-pending)',
                              textDecoration: 'underline',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            Inspect →
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Inter-Institution Sharing & Cross-Department Sharing */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 20 }}>
                {/* Inter-Institution Sharing Analytics */}
                <section style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 20
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                      🤝 Inter-Institution Sharing
                    </h2>
                    <Link to="/sharing-analytics" style={{ fontSize: '0.85rem', color: 'var(--accent-ocean)', fontWeight: 600 }}>
                      Full Analytics →
                    </Link>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                    <div style={{ background: 'var(--surface-secondary)', border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>ACTIVE AGREEMENTS</span>
                      <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary)', marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
                        {normalizedOverview.sharingAnalytics.approvedAgreements}
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        of {normalizedOverview.sharingAnalytics.totalSharingRequests} total
                      </span>
                    </div>

                    <div style={{ background: 'var(--surface-secondary)', border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>SHARED BOOKING HOURS</span>
                      <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--accent-ocean)', marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
                        {normalizedOverview.sharingAnalytics.sharedBookingHours.toFixed(1)}h
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>External usage</span>
                    </div>

                    <div style={{ gridColumn: 'span 2', background: 'var(--status-active-bg)', border: '1px solid var(--status-active-border)', borderRadius: 8, padding: 12 }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--status-active)', fontWeight: 600 }}>ACCRUED SHARING REVENUE</span>
                      <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--status-active)', marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
                        ₹{Number(normalizedOverview.sharingAnalytics.accruedSharingRevenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Partner billing receivables
                      </span>
                    </div>
                  </div>
                </section>

                {/* Cross-Department Sharing */}
                <section style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 20
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                      🔄 Cross-Department Collaboration
                    </h2>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-ocean)', fontVariantNumeric: 'tabular-nums' }}>
                      {normalizedOverview.crossDepartmentSharing.totalCrossDepartmentHours.toFixed(1)} total hours
                    </span>
                  </div>

                  {normalizedOverview.crossDepartmentSharing.topDepartmentPairs.length === 0 ? (
                    <div style={{ padding: '24px 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      No cross-department bookings recorded in this period.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {normalizedOverview.crossDepartmentSharing.topDepartmentPairs.map((pair, idx) => (
                        <div
                          key={`${pair.equipmentDepartmentName}-${pair.userDepartmentName}-${idx}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: 'var(--surface-secondary)',
                            border: '1px solid var(--border)',
                            borderRadius: 8,
                            padding: '8px 12px',
                            fontSize: '0.85rem'
                          }}
                        >
                          <div>
                            <span style={{ fontWeight: 700, color: 'var(--text)' }}>{pair.equipmentDepartmentName}</span>
                            <span style={{ color: 'var(--text-muted)', margin: '0 6px' }}>↔</span>
                            <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{pair.userDepartmentName}</span>
                          </div>
                          <div style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                            <strong style={{ color: 'var(--accent-ocean)' }}>{pair.hoursUsed.toFixed(1)}h</strong>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: 6 }}>
                              ({pair.bookingCount} bookings)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: PROCUREMENT RECOMMENDATIONS */}
      {activeTab === 'PROCUREMENT' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Filter Pills */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {['ALL', 'HIGH_DEMAND', 'LOW_UTILIZATION', 'HIGH_MAINTENANCE'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setProcurementFilter(f)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 6,
                  border: '1px solid var(--border)',
                  background: procurementFilter === f ? 'var(--primary)' : 'var(--surface)',
                  color: procurementFilter === f ? 'var(--primary-text)' : 'var(--text)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {f.replaceAll('_', ' ')}
              </button>
            ))}
          </div>

          {loadingProcurement ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
              Calculating automated procurement and lifecycle recommendations…
            </div>
          ) : procurementList.length === 0 ? (
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 30, textAlign: 'center', color: 'var(--text-muted)' }}>
              No procurement recommendations triggered. All laboratory equipment operating within normal limits.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 14 }}>
              {procurementList
                .filter((r) => procurementFilter === 'ALL' || r.reasonCode === procurementFilter)
                .map((rawRec, idx) => {
                  const rec = normalizeProcurementRecommendation(rawRec, idx)
                  const badgeColor = rec.reasonCode === 'HIGH_DEMAND'
                    ? 'var(--status-pending)'
                    : rec.reasonCode === 'HIGH_MAINTENANCE'
                      ? 'var(--status-danger)'
                      : 'var(--accent-ocean)'
                  const badgeBg = rec.reasonCode === 'HIGH_DEMAND'
                    ? 'var(--status-pending-bg)'
                    : rec.reasonCode === 'HIGH_MAINTENANCE'
                      ? 'var(--status-danger-bg)'
                      : 'var(--accent-ocean-light)'
                  return (
                    <div
                      key={rec.key}
                      style={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        padding: 18,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 12
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <span style={{
                            background: badgeBg,
                            color: badgeColor,
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: 6
                          }}>
                            {rec.reasonCode.replaceAll('_', ' ')}
                          </span>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {rec.categoryName}
                          </span>
                        </div>
                        <strong style={{ display: 'block', fontSize: '1.05rem', color: 'var(--text)', marginTop: 8 }}>
                          {rec.equipmentName}
                        </strong>
                        <p style={{ margin: '8px 0 0', fontSize: '0.85rem', color: 'var(--text)' }}>
                          {rec.recommendationMessage}
                        </p>
                      </div>

                      <div style={{
                        borderTop: '1px solid var(--border)',
                        paddingTop: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 8,
                        alignItems: 'center',
                        fontSize: '0.8rem',
                        color: 'var(--text-muted)',
                        fontVariantNumeric: 'tabular-nums'
                      }}>
                        {rec.bookingRate != null && (
                          <span>Booking Rate: <strong>{Number(rec.bookingRate).toFixed(1)}%</strong></span>
                        )}
                        {rec.waitlistEntries != null && (
                          <span>Waitlist: <strong>{rec.waitlistEntries}</strong></span>
                        )}
                        {rec.utilizationRate != null && (
                          <span>Utilization (90d): <strong>{Number(rec.utilizationRate).toFixed(1)}%</strong></span>
                        )}
                        {rec.maintenanceCostRatio != null && (
                          <span>Maint/Cost: <strong>{Number(rec.maintenanceCostRatio).toFixed(1)}%</strong></span>
                        )}
                      </div>
                    </div>
                  )
                })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIFECYCLE & ROI */}
      {activeTab === 'LIFECYCLE' && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                Equipment Lifecycle & ROI Analysis
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                ROI formula: ((Usage Charges − Maintenance Cost) / Purchase Cost) × 100
              </p>
            </div>
          </div>

          {loadingLifecycle ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
              Loading equipment lifecycle and ROI ledger…
            </div>
          ) : (!lifecycleData?.content || lifecycleData.content.length === 0) ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)' }}>
              No equipment lifecycle records found.
            </div>
          ) : (
            <>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--text-muted)' }}>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>Equipment & Tag</th>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>Age</th>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>Status</th>
                      <th style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>Calibration</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>Work Orders</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>Downtime (h)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>Purchase Cost</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>Maint Cost</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>Usage Revenue</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>ROI %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lifecycleData.content.map((rawItem) => {
                      const item = normalizeLifecycleItem(rawItem)
                      const roi = item.roiPercentage
                      const roiColor = roi == null ? 'var(--text-muted)' : roi >= 0 ? 'var(--status-active)' : 'var(--status-danger)'
                      const roiBg = roi == null ? 'var(--surface-secondary)' : roi >= 0 ? 'var(--status-active-bg)' : 'var(--status-danger-bg)'
                      return (
                        <tr key={item.equipmentId} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td style={{ padding: '10px 12px' }}>
                            <div style={{ fontWeight: 600, color: 'var(--text)' }}>{item.equipmentName}</div>
                            <small style={{ color: 'var(--text-muted)' }}>{item.assetTag || 'Tag N/A'}</small>
                          </td>
                          <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                            {item.ageMonths != null ? `${item.ageMonths} mo` : '—'}
                          </td>
                          <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                            <span style={{
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              padding: '2px 6px',
                              borderRadius: 4,
                              background: item.currentStatus === 'AVAILABLE' ? 'var(--status-active-bg)' : 'var(--status-pending-bg)',
                              color: item.currentStatus === 'AVAILABLE' ? 'var(--status-active)' : 'var(--status-pending)'
                            }}>
                              {item.currentStatus}
                            </span>
                          </td>
                          <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                            <span style={{
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              padding: '2px 6px',
                              borderRadius: 4,
                              background: item.latestCalibrationState === 'VALID' ? 'var(--status-active-bg)' : item.latestCalibrationState === 'DUE_SOON' ? 'var(--status-pending-bg)' : 'var(--status-danger-bg)',
                              color: item.latestCalibrationState === 'VALID' ? 'var(--status-active)' : item.latestCalibrationState === 'DUE_SOON' ? 'var(--status-pending)' : 'var(--status-danger)'
                            }}>
                              {item.latestCalibrationState || 'NONE'}
                            </span>
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                            {item.workOrderCount ?? 0}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                            {item.totalDowntimeHours.toFixed(1)}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                            {item.purchaseCost != null ? `₹${Number(item.purchaseCost).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--status-warning-orange)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                            ₹{Number(item.maintenanceCost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ocean)', fontWeight: 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                            ₹{Number(item.usageCharges || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <span style={{
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: 6,
                              background: roiBg,
                              color: roiColor,
                              fontVariantNumeric: 'tabular-nums'
                            }}>
                              {roi != null ? `${Number(roi).toFixed(2)}%` : 'N/A'}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination controls */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Page {lifecyclePage + 1} of {lifecycleData.totalPages || 1} ({lifecycleData.totalElements || 0} total)
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    disabled={lifecyclePage <= 0}
                    onClick={() => loadLifecycle(lifecyclePage - 1)}
                    style={{
                      padding: '4px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--border)',
                      background: 'var(--surface-secondary)',
                      cursor: lifecyclePage <= 0 ? 'not-allowed' : 'pointer'
                    }}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={lifecyclePage >= (lifecycleData.totalPages || 1) - 1}
                    onClick={() => loadLifecycle(lifecyclePage + 1)}
                    style={{
                      padding: '4px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--border)',
                      background: 'var(--surface-secondary)',
                      cursor: lifecyclePage >= (lifecycleData.totalPages || 1) - 1 ? 'not-allowed' : 'pointer'
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: SYSTEM MONITORING & USER MANAGEMENT */}
      {activeTab === 'SYSTEM' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {loadingSystem ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
              Loading platform telemetry and governance records…
            </div>
          ) : normalizedSystem && (
            <>
              {/* Telemetry metrics */}
              <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>REGISTERED USERS</span>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text)', marginTop: 4 }}>
                    {normalizedSystem.totalUsers}
                  </div>
                </div>

                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>ACTIVE EQUIPMENT</span>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--status-active)', marginTop: 4 }}>
                    {normalizedSystem.activeEquipmentCount}
                  </div>
                </div>

                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>UNDER MAINTENANCE</span>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--status-pending)', marginTop: 4 }}>
                    {normalizedSystem.equipmentUnderMaintenanceCount}
                  </div>
                </div>

                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>FAILED NOTIFICATIONS (7D)</span>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color: normalizedSystem.failedNotificationsLast7Days > 0 ? 'var(--status-danger)' : 'var(--status-active)', marginTop: 4 }}>
                    {normalizedSystem.failedNotificationsLast7Days}
                  </div>
                  {normalizedSystem.failedNotificationsLast7Days > 0 && (
                    <small style={{ color: 'var(--status-danger)' }}>Delivery warnings detected</small>
                  )}
                </div>

                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>LAST SNAPSHOT DATE</span>
                  <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text)', marginTop: 8 }}>
                    {normalizedSystem.lastUtilizationSnapshotDate || 'None captured'}
                  </div>
                </div>
              </section>

              {/* Pending Department Heads Approvals */}
              {normalizedSystem.pendingDepartmentHeads.length > 0 && (
                <section style={{
                  background: 'var(--status-pending-bg)',
                  border: '1px solid var(--status-pending-border)',
                  borderRadius: 12,
                  padding: 20
                }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: '0 0 10px', color: 'var(--status-pending)' }}>
                    ⏳ Pending Department Head Registrations
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {normalizedSystem.pendingDepartmentHeads.map((u) => (
                      <div
                        key={u.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 10,
                          background: 'var(--surface)',
                          color: 'var(--text)',
                          padding: '10px 14px',
                          borderRadius: 8,
                          border: '1px solid var(--border)'
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <strong>{u.fullName || u.email}</strong>
                          <span style={{ color: 'var(--text-muted)', marginLeft: 8, fontSize: '0.85rem', overflowWrap: 'anywhere' }}>
                            ({u.email})
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            onClick={() => handleApproveDeptHead(u.id)}
                            style={{
                              background: '#16a34a',
                              color: '#ffffff',
                              border: 'none',
                              padding: '6px 12px',
                              borderRadius: 6,
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectDeptHead(u.id)}
                            style={{
                              background: '#dc2626',
                              color: '#ffffff',
                              border: 'none',
                              padding: '6px 12px',
                              borderRadius: 6,
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Active Users Table & Deactivation */}
              <section style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 20
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                      Institution Users & Account Controls
                    </h3>
                    <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      Manage staff and student permissions. Only non-admin users may be deactivated.
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      placeholder="Search users…"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 6,
                        border: '1px solid var(--border)',
                        background: 'var(--surface)',
                        color: 'var(--text)',
                        fontSize: '0.85rem'
                      }}
                    />

                    <select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 6,
                        border: '1px solid var(--border)',
                        background: 'var(--surface)',
                        color: 'var(--text)',
                        fontSize: '0.85rem'
                      }}
                    >
                      <option value="">All Roles</option>
                      <option value="RESEARCHER_STUDENT">Researcher / Student</option>
                      <option value="LAB_TECHNICIAN">Lab Technician</option>
                      <option value="LAB_MANAGER">Lab Manager</option>
                      <option value="DEPARTMENT_HEAD">Department Head</option>
                      <option value="INSTITUTION_ADMIN">Institution Admin</option>
                    </select>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--text-muted)' }}>
                        <th style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>Name & Email</th>
                        <th style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>Roles</th>
                        <th style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>Membership Status</th>
                        <th style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(normalizedSystem.users || [])
                        .filter((u) => {
                          const matchesSearch = !userSearch ||
                            (u.fullName && u.fullName.toLowerCase().includes(userSearch.toLowerCase())) ||
                            (u.email && u.email.toLowerCase().includes(userSearch.toLowerCase()))
                          const matchesRole = !userRoleFilter || (u.roles && u.roles.includes(userRoleFilter))
                          return matchesSearch && matchesRole
                        })
                        .map((u) => {
                          const isAdmin = (u.roles || []).some((r) => ['INSTITUTION_ADMIN', 'SYSTEM_ADMIN'].includes(r))
                          const isDeactivated = u.membershipStatus === 'DEACTIVATED'
                          return (
                            <tr key={u.id} style={{ borderBottom: '1px solid var(--border)' }}>
                              <td style={{ padding: '10px 12px' }}>
                                <div style={{ fontWeight: 600, color: 'var(--text)' }}>{u.fullName || '—'}</div>
                                <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{u.email}</div>
                              </td>
                              <td style={{ padding: '10px 12px' }}>
                                {(u.roles || []).map((r) => (
                                  <span
                                    key={r}
                                    style={{
                                      display: 'inline-block',
                                      background: 'var(--surface-secondary)',
                                      color: 'var(--text)',
                                      padding: '2px 6px',
                                      borderRadius: 4,
                                      fontSize: '0.75rem',
                                      fontWeight: 600,
                                      marginRight: 4,
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    {r.replaceAll('_', ' ')}
                                  </span>
                                ))}
                              </td>
                              <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                                <span style={{
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  background: u.membershipStatus === 'APPROVED' ? 'var(--status-active-bg)' : isDeactivated ? 'var(--status-danger-bg)' : 'var(--status-pending-bg)',
                                  color: u.membershipStatus === 'APPROVED' ? 'var(--status-active)' : isDeactivated ? 'var(--status-danger)' : 'var(--status-pending)'
                                }}>
                                  {u.membershipStatus}
                                </span>
                              </td>
                              <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                {!isAdmin && !isDeactivated && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeactivateUser(u.id, u.email)}
                                    style={{
                                      background: 'none',
                                      border: '1px solid var(--status-danger-border)',
                                      color: 'var(--status-danger)',
                                      padding: '4px 8px',
                                      borderRadius: 6,
                                      fontSize: '0.75rem',
                                      fontWeight: 600,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    Deactivate
                                  </button>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {govModal && (
        <div className="modal-backdrop" onClick={() => setGovModal(null)}>
          <div className="modal-card" style={{ maxWidth: 440, width: '100%', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px', fontSize: '1.1rem', fontWeight: 700 }}>
              {govModal.type === 'REJECT_DEPT_HEAD' ? 'Reject Department Head Registration' : 'Deactivate User Account'}
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              {govModal.type === 'REJECT_DEPT_HEAD'
                ? 'Provide a clear reason for rejecting this Department Head application.'
                : `Are you sure you want to deactivate ${govModal.userEmail}? They will no longer be able to sign in.`}
            </p>
            <form onSubmit={handleConfirmGovernanceModal} className="booking-form">
              {govModal.type === 'REJECT_DEPT_HEAD' && (
                <div className="form-field">
                  <label htmlFor="gov-reject-reason">Rejection Reason *</label>
                  <textarea
                    id="gov-reject-reason"
                    rows={3}
                    required
                    value={govModal.reason || ''}
                    onChange={(e) => setGovModal((prev) => ({ ...prev, reason: e.target.value }))}
                  />
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                <button type="button" className="secondary-button" onClick={() => setGovModal(null)} disabled={govModalSubmitting}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  style={{ background: 'var(--status-danger)', borderColor: 'var(--status-danger)' }}
                  disabled={govModalSubmitting}
                >
                  {govModalSubmitting
                    ? 'Processing…'
                    : govModal.type === 'REJECT_DEPT_HEAD'
                      ? 'Confirm Rejection'
                      : 'Confirm Deactivation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
