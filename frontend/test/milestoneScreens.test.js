import assert from 'node:assert/strict'
import test from 'node:test'
import { getProfileDetails } from '../src/access/profile.js'
import { getCalendarEventClass, toBookingCalendarEvents } from '../src/access/bookingCalendar.js'

test('profile uses trusted session fields and resolves the six role labels', () => {
  assert.deepEqual(getProfileDetails({
    id: 17,
    email: 'researcher@example.edu',
    institutionId: 4,
    roles: ['RESEARCHER_STUDENT', 'LAB_TECHNICIAN'],
  }), {
    email: 'researcher@example.edu',
    userId: 17,
    institutionId: 4,
    roles: ['Researcher / Student', 'Lab Technician'],
  })
  assert.equal(getProfileDetails(null), null)
})

test('calendar events preserve LocalDateTime wall-clock strings and skip incomplete rows', () => {
  assert.deepEqual(toBookingCalendarEvents([
    { id: 3, equipmentId: 8, status: 'PENDING', startTime: '2030-04-03T09:15:00', endTime: '2030-04-03T10:30:00', purpose: 'Microscopy' },
    { id: 4, equipmentId: 9, status: 'APPROVED', startTime: '2030-04-04T09:00:00', endTime: null },
  ]), [{
    id: '3',
    title: 'Equipment #8 · Pending Approval',
    start: '2030-04-03T09:15:00',
    end: '2030-04-03T10:30:00',
    extendedProps: { bookingId: 3, equipmentId: 8, status: 'PENDING', purpose: 'Microscopy' },
  }])
  assert.deepEqual(toBookingCalendarEvents(null), [])
})

test('calendar event classes map uniformly to theme accent class', () => {
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'CONFIRMED' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'APPROVED' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'IN_USE' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'PENDING' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'WAITLIST' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'CONFIRMED', isExternal: true } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'CONFIRMED', sharingAgreementId: 5 } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'MAINTENANCE' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'UNDER_MAINTENANCE' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'CALIBRATION' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'CANCELLED' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'COMPLETED' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'OFFERED' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'PENDING_APPROVAL' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'REJECTED' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'OUT_OF_SERVICE' } }), 'fc-event')
  assert.equal(getCalendarEventClass({ extendedProps: { status: 'NO_SHOW' } }), 'fc-event')
})
