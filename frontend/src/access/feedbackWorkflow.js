import { hasAnyRole } from './roleAccess.js'

export const FEEDBACK_ADMIN_ROLES = Object.freeze(['SYSTEM_ADMIN', 'INSTITUTION_ADMIN'])

export const FEEDBACK_CATEGORIES = Object.freeze([
  {
    value: 'BUG_REPORT',
    label: 'Bug Report',
    icon: '🐞',
    description: 'Report broken flows, errors, or UI glitches.',
  },
  {
    value: 'FEATURE_REQUEST',
    label: 'Feature Request',
    icon: '💡',
    description: 'Suggest workflow improvements or new capabilities.',
  },
  {
    value: 'EQUIPMENT_ISSUE',
    label: 'Equipment Issue',
    icon: '🔬',
    description: 'Flag lab hardware, calibration, or room issues.',
  },
  {
    value: 'GENERAL',
    label: 'General',
    icon: '💬',
    description: 'Share general platform experience and suggestions.',
  },
])

export const FEEDBACK_STATUSES = Object.freeze([
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_REVIEW', label: 'In Review' },
  { value: 'RESOLVED', label: 'Resolved' },
])

export function canManageFeedback(roles) {
  return hasAnyRole(roles, FEEDBACK_ADMIN_ROLES)
}

export function getFeedbackCategoryMeta(category) {
  return (
    FEEDBACK_CATEGORIES.find((item) => item.value === category) || {
      value: category || 'GENERAL',
      label: category ? category.replaceAll('_', ' ') : 'General',
      icon: '💬',
      description: '',
    }
  )
}

export function getFeedbackStatusBadge(status) {
  switch (status) {
    case 'RESOLVED':
      return { label: 'Resolved', className: 'status-badge status-active' }
    case 'IN_REVIEW':
      return { label: 'In Review', className: 'status-badge status-pending' }
    case 'OPEN':
    default:
      return { label: 'Open', className: 'status-badge status-neutral' }
  }
}

export function validateFeedbackSubmission({ category, subject, message, rating }) {
  const validCategory = FEEDBACK_CATEGORIES.some((item) => item.value === category)
  if (!validCategory) {
    return 'Please select a valid feedback category.'
  }

  const trimmedSubject = typeof subject === 'string' ? subject.trim() : ''
  if (trimmedSubject.length < 3 || trimmedSubject.length > 200) {
    return 'Subject must be between 3 and 200 characters.'
  }

  const trimmedMessage = typeof message === 'string' ? message.trim() : ''
  if (trimmedMessage.length < 5 || trimmedMessage.length > 4000) {
    return 'Message must be between 5 and 4000 characters.'
  }

  if (rating !== null && rating !== undefined && rating !== '') {
    const parsedRating = Number(rating)
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      return 'Rating must be between 1 and 5 stars.'
    }
  }

  return null
}

export function buildFeedbackPayload({ category, subject, message, rating }) {
  const parsedRating =
    rating !== null && rating !== undefined && rating !== '' ? Number(rating) : null
  return {
    category,
    subject: subject.trim(),
    message: message.trim(),
    rating: parsedRating,
  }
}

export function formatFeedbackDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
