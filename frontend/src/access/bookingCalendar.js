import { formatBookingStatus } from './bookingWorkflow.js'

export function toBookingCalendarEvents(bookings) {
  if (!Array.isArray(bookings)) return []

  return bookings
    .filter((booking) => booking?.startTime && booking?.endTime)
    .map((booking) => {
      const status = String(booking.status || 'UNKNOWN').toUpperCase()
      const isExternal = Boolean(
        booking.sharingAgreementId != null ||
        booking.isExternal ||
        booking.external
      )
      return {
        id: String(booking.id),
        title: `Equipment #${booking.equipmentId ?? '—'} · ${formatBookingStatus(status)}`,
        start: booking.startTime,
        end: booking.endTime,
        extendedProps: {
          bookingId: booking.id,
          equipmentId: booking.equipmentId,
          status,
          purpose: booking.purpose || '',
          ...(isExternal ? { isExternal: true, sharingAgreementId: booking.sharingAgreementId } : {}),
        },
      }
    })
}

export function getCalendarEventClass(event) {
  const props = event?.extendedProps || {}
  const status = String(props.status || '').toUpperCase()
  const isExternal = Boolean(
    props.isExternal ||
    props.sharingAgreementId != null ||
    status === 'EXTERNAL_SHARING' ||
    status === 'SHARING'
  )
  if (isExternal) {
    return 'fc-event-sharing'
  }
  if (
    status === 'MAINTENANCE' ||
    status === 'UNDER_MAINTENANCE' ||
    status === 'CALIBRATION' ||
    status === 'CANCELLED' ||
    status === 'REJECTED' ||
    status === 'OUT_OF_SERVICE'
  ) {
    return 'fc-event-maintenance'
  }
  if (
    status === 'PENDING' ||
    status === 'PENDING_APPROVAL' ||
    status === 'WAITLIST' ||
    status === 'OFFERED'
  ) {
    return 'fc-event-pending'
  }
  return 'fc-event-active'
}

