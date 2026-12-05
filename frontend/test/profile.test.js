import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildPersonalProfilePayload,
  mergeUpdatedUserSession,
  validatePersonalProfileForm,
} from '../src/access/profile.js'

test('validatePersonalProfileForm enforces non-blank fullName up to 120 chars and valid optional phone', () => {
  assert.match(validatePersonalProfileForm({ fullName: '   ', phoneNumber: '' }), /required/i)
  assert.match(validatePersonalProfileForm({ fullName: 'A'.repeat(121), phoneNumber: '' }), /120 characters/i)
  assert.match(validatePersonalProfileForm({ fullName: 'Aarav Mehta', phoneNumber: 'not-a-phone!!' }), /valid phone/i)
  assert.match(validatePersonalProfileForm({ fullName: 'Aarav Mehta', phoneNumber: '1'.repeat(31) }), /30 characters/i)

  assert.equal(validatePersonalProfileForm({ fullName: '  Dr. Aarav Mehta ', phoneNumber: '' }), null)
  assert.equal(validatePersonalProfileForm({ fullName: 'Dr. Aarav Mehta', phoneNumber: '+91 98490-99999' }), null)
})

test('buildPersonalProfilePayload trims inputs and normalizes blank phone to null', () => {
  assert.deepEqual(
    buildPersonalProfilePayload({ fullName: '  Aarav Mehta  ', phoneNumber: '   ' }),
    { fullName: 'Aarav Mehta', phoneNumber: null },
  )
  assert.deepEqual(
    buildPersonalProfilePayload({ fullName: 'Aarav Mehta', phoneNumber: ' +91 9988776655 ' }),
    { fullName: 'Aarav Mehta', phoneNumber: '+91 9988776655' },
  )
})

test('mergeUpdatedUserSession updates name and phone while preserving governed session fields', () => {
  const existing = {
    id: 9,
    email: 'researcher@mrec.test',
    fullName: 'Old Name',
    phoneNumber: null,
    institutionId: 1,
    departmentId: 1,
    roles: ['RESEARCHER_STUDENT'],
  }

  const merged = mergeUpdatedUserSession(existing, {
    id: 9,
    email: 'escalated@evil.test',
    fullName: 'Dr. Aarav Mehta',
    phoneNumber: '+91 9988776655',
    roles: ['SYSTEM_ADMIN'],
    institutionId: 99,
  })

  assert.equal(merged.fullName, 'Dr. Aarav Mehta')
  assert.equal(merged.phoneNumber, '+91 9988776655')
  assert.equal(merged.email, 'researcher@mrec.test')
  assert.deepEqual(merged.roles, ['RESEARCHER_STUDENT'])
  assert.equal(merged.institutionId, 1)
  assert.equal(merged.departmentId, 1)
})
