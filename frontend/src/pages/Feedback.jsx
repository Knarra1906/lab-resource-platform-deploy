import { useState, useEffect, useCallback, useMemo } from 'react'
import api from '../api/axiosInstance'
import { formatApiErrorMessage } from '../api/responseError.js'
import { useAuth } from '../context/AuthContext'
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  buildFeedbackPayload,
  canManageFeedback,
  formatFeedbackDate,
  getFeedbackCategoryMeta,
  getFeedbackStatusBadge,
  validateFeedbackSubmission,
} from '../access/feedbackWorkflow.js'

function StarRatingInput({ value, onChange }) {
  const [hovered, setHovered] = useState(0)
  const displayValue = hovered || value || 0

  return (
    <div className="feedback-rating-row">
      <div
        className="feedback-stars"
        role="radiogroup"
        aria-label="Optional rating from 1 to 5 stars"
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= displayValue
          const selected = star === value
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
              className={`feedback-star-btn ${active ? 'active' : ''}`}
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(0)}
              onClick={() => onChange(selected ? null : star)}
            >
              ★
            </button>
          )
        })}
      </div>
      <span className="muted-text" style={{ fontSize: '0.85rem' }}>
        {value ? `${value} / 5 stars` : 'Optional (click to rate)'}
      </span>
      {value && (
        <button
          type="button"
          className="link-button"
          onClick={() => onChange(null)}
          style={{ fontSize: '0.8rem' }}
        >
          Clear
        </button>
      )}
    </div>
  )
}

function StarRatingDisplay({ rating }) {
  if (!rating) return null
  return (
    <span className="feedback-rating-pill" title={`Rated ${rating} out of 5`}>
      {'★'.repeat(rating)}
      {'☆'.repeat(Math.max(0, 5 - rating))}
    </span>
  )
}

export default function Feedback() {
  const { user } = useAuth()
  const isAdmin = canManageFeedback(user?.roles)
  const [activeTab, setActiveTab] = useState('my')

  // Form state
  const [category, setCategory] = useState('GENERAL')
  const [rating, setRating] = useState(null)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [formSuccess, setFormSuccess] = useState('')

  // My feedback state
  const [myItems, setMyItems] = useState([])
  const [loadingMy, setLoadingMy] = useState(true)
  const [myError, setMyError] = useState('')

  // Admin inbox state
  const [inboxItems, setInboxItems] = useState([])
  const [loadingInbox, setLoadingInbox] = useState(false)
  const [inboxError, setInboxError] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [drafts, setDrafts] = useState({})
  const [savingId, setSavingId] = useState(null)
  const [inboxNotice, setInboxNotice] = useState('')

  const fetchMyFeedback = useCallback(async () => {
    setLoadingMy(true)
    setMyError('')
    try {
      const { data } = await api.get('/api/feedback/my')
      setMyItems(Array.isArray(data) ? data : [])
    } catch (err) {
      setMyError(formatApiErrorMessage(err, 'Unable to load your submitted feedback.'))
    } finally {
      setLoadingMy(false)
    }
  }, [])

  const fetchAdminInbox = useCallback(async () => {
    if (!isAdmin) return
    setLoadingInbox(true)
    setInboxError('')
    try {
      const params = {}
      if (statusFilter) params.status = statusFilter
      if (categoryFilter) params.category = categoryFilter
      const { data } = await api.get('/api/feedback', { params })
      const list = Array.isArray(data) ? data : []
      setInboxItems(list)
      setDrafts((prev) => {
        const next = { ...prev }
        for (const item of list) {
          next[item.id] = {
            status: item.status || 'OPEN',
            adminResponse: item.adminResponse || '',
          }
        }
        return next
      })
    } catch (err) {
      setInboxError(formatApiErrorMessage(err, 'Unable to load feedback inbox.'))
    } finally {
      setLoadingInbox(false)
    }
  }, [isAdmin, statusFilter, categoryFilter])

  useEffect(() => {
    fetchMyFeedback()
  }, [fetchMyFeedback])

  useEffect(() => {
    if (isAdmin && activeTab === 'inbox') {
      fetchAdminInbox()
    }
  }, [isAdmin, activeTab, fetchAdminInbox])

  const inboxSummary = useMemo(() => {
    return inboxItems.reduce(
      (acc, item) => {
        acc.total += 1
        if (item.status === 'OPEN') acc.open += 1
        else if (item.status === 'IN_REVIEW') acc.inReview += 1
        else if (item.status === 'RESOLVED') acc.resolved += 1
        return acc
      },
      { total: 0, open: 0, inReview: 0, resolved: 0 },
    )
  }, [inboxItems])

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setFormSuccess('')

    const validationError = validateFeedbackSubmission({ category, subject, message, rating })
    if (validationError) {
      setFormError(validationError)
      return
    }

    setSubmitting(true)
    try {
      const payload = buildFeedbackPayload({ category, subject, message, rating })
      const { data } = await api.post('/api/feedback', payload)
      setMyItems((prev) => [data, ...prev])
      setSubject('')
      setMessage('')
      setRating(null)
      setCategory('GENERAL')
      setFormSuccess('Thank you! Your feedback has been submitted to OptiLab administrators.')
    } catch (err) {
      setFormError(formatApiErrorMessage(err, 'Failed to submit feedback. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  function updateDraft(id, patch) {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        status: prev[id]?.status || 'OPEN',
        adminResponse: prev[id]?.adminResponse ?? '',
        ...patch,
      },
    }))
  }

  async function handleAdminUpdate(item, overrideStatus) {
    const draft = drafts[item.id] || {
      status: item.status || 'OPEN',
      adminResponse: item.adminResponse || '',
    }
    const targetStatus = overrideStatus || draft.status || item.status
    const responseText = draft.adminResponse ?? ''

    setSavingId(item.id)
    setInboxError('')
    setInboxNotice('')
    try {
      const { data } = await api.patch(`/api/feedback/${item.id}`, {
        status: targetStatus,
        adminResponse: responseText,
      })
      setInboxItems((prev) => prev.map((entry) => (entry.id === item.id ? data : entry)))
      setDrafts((prev) => ({
        ...prev,
        [item.id]: {
          status: data.status,
          adminResponse: data.adminResponse || '',
        },
      }))
      setMyItems((prev) => prev.map((entry) => (entry.id === item.id ? data : entry)))
      setInboxNotice(`Updated feedback #${item.id} (${data.status.replaceAll('_', ' ')}).`)
    } catch (err) {
      setInboxError(formatApiErrorMessage(err, 'Unable to save feedback update.'))
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="module-page">
      <header className="module-page-heading">
        <div>
          <span className="eyebrow">USER VOICE & CONTINUOUS IMPROVEMENT</span>
          <h1>Platform Feedback</h1>
          <p>
            Share bug reports, feature suggestions, or equipment notes directly with laboratory administrators.
          </p>
        </div>

        <div className="module-actions-row">
          <button
            type="button"
            className="secondary-button"
            onClick={() => (activeTab === 'inbox' ? fetchAdminInbox() : fetchMyFeedback())}
            disabled={loadingMy || loadingInbox}
          >
            Refresh
          </button>
        </div>
      </header>

      {isAdmin && (
        <div className="module-tabs" role="tablist" aria-label="Feedback views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'my'}
            className={`module-tab ${activeTab === 'my' ? 'active' : ''}`}
            onClick={() => setActiveTab('my')}
          >
            Submit &amp; My Feedback ({myItems.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'inbox'}
            className={`module-tab ${activeTab === 'inbox' ? 'active' : ''}`}
            onClick={() => setActiveTab('inbox')}
          >
            Admin Feedback Inbox
          </button>
        </div>
      )}

      {activeTab === 'my' && (
        <div className="feedback-grid">
          <section className="app-surface feedback-panel">
            <div className="feedback-panel-header">
              <h2>Submit Feedback</h2>
              <p className="muted-text">
                Select a topic and let us know what works well or needs attention.
              </p>
            </div>

            {formError && (
              <div className="auth-alert" role="alert">
                {formError}
              </div>
            )}
            {formSuccess && (
              <div className="auth-success" role="status">
                {formSuccess}
              </div>
            )}

            <form className="feedback-form" onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="feedback-category">Category</label>
                <div className="feedback-category-grid" id="feedback-category" role="group" aria-label="Feedback category">
                  {FEEDBACK_CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      type="button"
                      className={`feedback-category-chip ${category === cat.value ? 'active' : ''}`}
                      onClick={() => setCategory(cat.value)}
                    >
                      <span aria-hidden="true">{cat.icon}</span>
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Experience Rating</label>
                <StarRatingInput value={rating} onChange={setRating} />
              </div>

              <div className="form-group">
                <label htmlFor="feedback-subject">Subject</label>
                <input
                  id="feedback-subject"
                  type="text"
                  value={subject}
                  maxLength={200}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary (e.g., Add CSV export on utilization view)"
                  required
                />
              </div>

              <div className="form-group">
                <div className="feedback-label-row">
                  <label htmlFor="feedback-message">Details</label>
                  <span className="muted-text" style={{ fontSize: '0.78rem' }}>
                    {message.length} / 4000
                  </span>
                </div>
                <textarea
                  id="feedback-message"
                  rows={5}
                  value={message}
                  maxLength={4000}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe the issue, step-by-step reproduction, or suggestion..."
                  required
                />
              </div>

              <div className="feedback-form-actions">
                <button
                  type="submit"
                  className="primary-button"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting…' : 'Submit Feedback'}
                </button>
              </div>
            </form>
          </section>

          <section className="app-surface feedback-panel">
            <div className="feedback-panel-header">
              <h2>My Submissions</h2>
              <p className="muted-text">
                Track review status and administrator replies for your submitted items.
              </p>
            </div>

            {myError && (
              <div className="auth-alert" role="alert">
                {myError}
              </div>
            )}

            {loadingMy ? (
              <div className="module-state" role="status">Loading your submissions…</div>
            ) : myItems.length === 0 ? (
              <div className="module-empty-state">
                <p>No feedback submitted yet. Use the form to share your thoughts.</p>
              </div>
            ) : (
              <div className="feedback-list">
                {myItems.map((item) => {
                  const catMeta = getFeedbackCategoryMeta(item.category)
                  const badge = getFeedbackStatusBadge(item.status)
                  return (
                    <article className="feedback-card" key={item.id}>
                      <div className="feedback-card-top">
                        <div className="feedback-card-tags">
                          <span className="feedback-cat-pill">
                            <span aria-hidden="true">{catMeta.icon}</span> {catMeta.label}
                          </span>
                          <StarRatingDisplay rating={item.rating} />
                        </div>
                        <span className={badge.className}>{badge.label}</span>
                      </div>

                      <h3 className="feedback-card-title">{item.subject}</h3>
                      <p className="feedback-card-message">{item.message}</p>

                      <div className="feedback-card-meta">
                        <span>Submitted {formatFeedbackDate(item.createdAt)}</span>
                      </div>

                      {item.adminResponse && (
                        <div className="feedback-admin-reply">
                          <div className="feedback-admin-reply-header">
                            <strong>Administrator Response</strong>
                            {item.respondedAt && (
                              <span>
                                {item.respondedByName ? `${item.respondedByName} · ` : ''}
                                {formatFeedbackDate(item.respondedAt)}
                              </span>
                            )}
                          </div>
                          <p>{item.adminResponse}</p>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {isAdmin && activeTab === 'inbox' && (
        <section className="app-surface feedback-panel">
          <div className="feedback-inbox-toolbar">
            <div className="feedback-summary-chips">
              <span className="feedback-stat-chip">Total: <strong>{inboxSummary.total}</strong></span>
              <span className="feedback-stat-chip">Open: <strong>{inboxSummary.open}</strong></span>
              <span className="feedback-stat-chip">In Review: <strong>{inboxSummary.inReview}</strong></span>
              <span className="feedback-stat-chip">Resolved: <strong>{inboxSummary.resolved}</strong></span>
            </div>

            <div className="feedback-filters">
              <select
                aria-label="Filter feedback by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                {FEEDBACK_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter feedback by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                {FEEDBACK_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {inboxError && (
            <div className="auth-alert" role="alert">
              {inboxError}
            </div>
          )}
          {inboxNotice && (
            <div className="auth-success" role="status">
              {inboxNotice}
            </div>
          )}

          {loadingInbox ? (
            <div className="module-state" role="status">Loading feedback inbox…</div>
          ) : inboxItems.length === 0 ? (
            <div className="module-empty-state">
              <p>No feedback entries match the current filters.</p>
            </div>
          ) : (
            <div className="feedback-list">
              {inboxItems.map((item) => {
                const catMeta = getFeedbackCategoryMeta(item.category)
                const badge = getFeedbackStatusBadge(item.status)
                const draft = drafts[item.id] || {
                  status: item.status || 'OPEN',
                  adminResponse: item.adminResponse || '',
                }
                const isSaving = savingId === item.id

                return (
                  <article className="feedback-card feedback-card-admin" key={item.id}>
                    <div className="feedback-card-top">
                      <div className="feedback-card-tags">
                        <span className="feedback-cat-pill">
                          <span aria-hidden="true">{catMeta.icon}</span> {catMeta.label}
                        </span>
                        <StarRatingDisplay rating={item.rating} />
                        {item.institutionName && (
                          <span className="feedback-inst-pill">{item.institutionName}</span>
                        )}
                      </div>
                      <span className={badge.className}>{badge.label}</span>
                    </div>

                    <h3 className="feedback-card-title">{item.subject}</h3>
                    <p className="feedback-card-message">{item.message}</p>

                    <div className="feedback-card-meta">
                      <span>
                        From: <strong>{item.userName || item.userEmail || `User #${item.userId}`}</strong>
                        {item.userEmail && item.userName ? ` (${item.userEmail})` : ''}
                        {item.userRole ? ` · ${item.userRole.replaceAll('_', ' ')}` : ''}
                      </span>
                      <span>Submitted {formatFeedbackDate(item.createdAt)}</span>
                    </div>

                    <div className="feedback-admin-controls">
                      <div className="feedback-control-row">
                        <label htmlFor={`fb-status-${item.id}`}>Status</label>
                        <select
                          id={`fb-status-${item.id}`}
                          value={draft.status}
                          onChange={(e) => updateDraft(item.id, { status: e.target.value })}
                          disabled={isSaving}
                        >
                          {FEEDBACK_STATUSES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="feedback-control-reply">
                        <label htmlFor={`fb-reply-${item.id}`}>Admin Response</label>
                        <textarea
                          id={`fb-reply-${item.id}`}
                          rows={2}
                          value={draft.adminResponse}
                          maxLength={4000}
                          onChange={(e) => updateDraft(item.id, { adminResponse: e.target.value })}
                          placeholder="Write an administrator reply or resolution summary..."
                          disabled={isSaving}
                        />
                      </div>

                      <div className="feedback-control-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => handleAdminUpdate(item)}
                          disabled={isSaving}
                        >
                          {isSaving ? 'Saving…' : 'Save Update'}
                        </button>
                        {item.status !== 'RESOLVED' && (
                          <button
                            type="button"
                            className="primary-button"
                            onClick={() => handleAdminUpdate(item, 'RESOLVED')}
                            disabled={isSaving}
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
