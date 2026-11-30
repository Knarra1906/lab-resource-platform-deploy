import { formatBookingStatus } from './bookingWorkflow.js'

export function toBookingCalendarEvents(bookings, equipmentMap = null) {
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
      const eqItem = equipmentMap && typeof equipmentMap === 'object'
        ? (equipmentMap instanceof Map ? equipmentMap.get(booking.equipmentId) : equipmentMap[booking.equipmentId])
        : null
      const eqName = booking.equipmentName || booking.equipment?.name || eqItem?.name || null
      const eqTag = booking.equipmentTag || booking.equipment?.assetTag || eqItem?.assetTag || null
      const equipmentDisplay = eqName
        ? `${eqName} (#${booking.equipmentId})`
        : `Equipment #${booking.equipmentId ?? '—'}`

      return {
        id: String(booking.id),
        title: `${equipmentDisplay} · ${formatBookingStatus(status)}`,
        start: booking.startTime,
        end: booking.endTime,
        extendedProps: {
          bookingId: booking.id,
          equipmentId: booking.equipmentId,
          status,
          purpose: booking.purpose || '',
          ...(eqName ? { equipmentName: eqName } : {}),
          ...(eqTag ? { equipmentTag: eqTag } : {}),
          ...(booking.userId != null ? { userId: booking.userId } : {}),
          ...(booking.userName ? { userName: booking.userName } : {}),
          ...(booking.userEmail ? { userEmail: booking.userEmail } : {}),
          ...(booking.type ? { type: booking.type } : {}),
          ...(isExternal ? { isExternal: true, sharingAgreementId: booking.sharingAgreementId } : {}),
        },
      }
    })
}

export function getCalendarEventClass(event) {
  const props = event?.extendedProps || event || {}
  const status = String(props.status || '').toUpperCase()

  if (
    status === 'CANCELLED' ||
    status === 'NO_SHOW' ||
    status === 'REJECTED'
  ) {
    return 'fc-event-cancelled'
  }

  if (
    status === 'PENDING' ||
    status === 'PENDING_APPROVAL' ||
    status === 'WAITLIST' ||
    status === 'OFFERED'
  ) {
    return 'fc-event-pending'
  }

  // Active / Confirmed / Completed (APPROVED, CONFIRMED, IN_USE, COMPLETED or default)
  return 'fc-event-active'
}
