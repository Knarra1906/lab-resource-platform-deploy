import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  buildFeedbackPayload,
  canManageFeedback,
  getFeedbackCategoryMeta,
  getFeedbackStatusBadge,
  validateFeedbackSubmission,
} from '../src/access/feedbackWorkflow.js'

test('canManageFeedback permits only SYSTEM_ADMIN and INSTITUTION_ADMIN', () => {
  assert.equal(canManageFeedback(['SYSTEM_ADMIN']), true)
  assert.equal(canManageFeedback(['INSTITUTION_ADMIN']), true)
  assert.equal(canManageFeedback(['LAB_MANAGER']), false)
  assert.equal(canManageFeedback(['DEPARTMENT_HEAD']), false)
  assert.equal(canManageFeedback(['LAB_TECHNICIAN']), false)
  assert.equal(canManageFeedback(['RESEARCHER_STUDENT']), false)
  assert.equal(canManageFeedback(undefined), false)
})

test('validateFeedbackSubmission validates category, subject, message, and optional rating', () => {
  assert.match(
    validateFeedbackSubmission({ category: 'UNKNOWN', subject: 'Test', message: 'Valid body', rating: 5 }),
    /valid feedback category/i,
  )
  assert.match(
    validateFeedbackSubmission({ category: 'BUG_REPORT', subject: 'ab', message: 'Valid body', rating: null }),
    /Subject must be between/i,
  )
  assert.match(
    validateFeedbackSubmission({ category: 'BUG_REPORT', subject: 'Valid subject', message: 'tiny', rating: null }),
    /Message must be between/i,
  )
  assert.match(
    validateFeedbackSubmission({ category: 'BUG_REPORT', subject: 'Valid subject', message: 'Valid message body', rating: 6 }),
    /between 1 and 5/i,
  )
  assert.equal(
    validateFeedbackSubmission({ category: 'FEATURE_REQUEST', subject: 'Dark mode polish', message: 'Looks great!', rating: null }),
    null,
  )
  assert.equal(
    validateFeedbackSubmission({ category: 'GENERAL', subject: 'Great tool', message: 'Fast and reliable.', rating: 5 }),
    null,
  )
})

test('buildFeedbackPayload trims inputs and handles optional rating cleanly', () => {
  assert.deepEqual(
    buildFeedbackPayload({
      category: 'EQUIPMENT_ISSUE',
      subject: '  Oscilloscope probe  ',
      message: '  Channel 2 needs calibration check.  ',
      rating: '',
    }),
    {
      category: 'EQUIPMENT_ISSUE',
      subject: 'Oscilloscope probe',
      message: 'Channel 2 needs calibration check.',
      rating: null,
    },
  )

  assert.deepEqual(
    buildFeedbackPayload({
      category: 'BUG_REPORT',
      subject: 'UI bug',
      message: 'Details here',
      rating: 4,
    }),
    {
      category: 'BUG_REPORT',
      subject: 'UI bug',
      message: 'Details here',
      rating: 4,
    },
  )
})

test('feedback category and status helpers cover all defined statuses and categories', () => {
  assert.equal(FEEDBACK_CATEGORIES.length, 4)
  assert.equal(FEEDBACK_STATUSES.length, 3)
  assert.equal(getFeedbackCategoryMeta('BUG_REPORT').label, 'Bug Report')
  assert.equal(getFeedbackStatusBadge('OPEN').label, 'Open')
  assert.equal(getFeedbackStatusBadge('IN_REVIEW').label, 'In Review')
  assert.equal(getFeedbackStatusBadge('RESOLVED').label, 'Resolved')
})
