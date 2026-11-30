import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/react/daygrid'
import timeGridPlugin from '@fullcalendar/react/timegrid'
import '@fullcalendar/react/skeleton.css'
import api from '../api/axiosInstance'
import { getBookingRecordsUrl } from '../access/roleAccess.js'
import { getCalendarEventClass, toBookingCalendarEvents } from '../access/bookingCalendar.js'
import { formatBookingStatus } from '../access/bookingWorkflow.js'
import { useAuth } from '../context/AuthContext'

const EMPTY_BOOKINGS = Object.freeze([])

function getErrorMessage(error) {
  if (error?.response?.status === 403) {
    return 'Access denied. Your role or institution scope cannot view these bookings.'
  }
  return error?.response?.data?.message || error?.response?.data?.error || error?.message || 'Unable to load the booking schedule.'
}

export default function BookingCalendar() {
  const { user } = useAuth()
  const endpoint = useMemo(
    () => getBookingRecordsUrl(user?.roles, user?.id),
    [user?.id, user?.roles],
  )
  const requestKey = `${user?.id ?? ''}:${endpoint ?? ''}`
  const [result, setResult] = useState({ key: '', bookings: [], error: '' })
  const [equipmentList, setEquipmentList] = useState([])
  const [selectedEvent, setSelectedEvent] = useState(null)

  const loading = result.key !== requestKey
  const bookings = loading ? EMPTY_BOOKINGS : result.bookings
  const error = loading ? '' : result.error

  useEffect(() => {
    let active = true
    api.get('/api/equipment')
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setEquipmentList(res.data)
        }
      })
      .catch(() => {
        // Fallback gracefully if equipment catalog cannot be fetched
      })
    return () => {
      active = false
    }
  }, [])

  const equipmentMap = useMemo(() => {
    const map = {}
    if (Array.isArray(equipmentList)) {
      equipmentList.forEach((item) => {
        if (item?.id != null) {
          map[item.id] = item
        }
      })
    }
    return map
  }, [equipmentList])

  const events = useMemo(() => toBookingCalendarEvents(bookings, equipmentMap), [bookings, equipmentMap])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadBookings() {
      if (!endpoint) {
        setResult({ key: requestKey, bookings: [], error: 'Booking history is unavailable for this account.' })
        return
      }
      try {
        const response = await api.get(endpoint, { signal: controller.signal })
        if (active) {
          setResult({
            key: requestKey,
            bookings: Array.isArray(response.data) ? response.data : [],
            error: '',
          })
        }
      } catch (requestError) {
        if (active && requestError.name !== 'CanceledError') {
          setResult({ key: requestKey, bookings: [], error: getErrorMessage(requestError) })
        }
      }
    }

    loadBookings()
    return () => {
      active = false
      controller.abort()
    }
  }, [endpoint, requestKey])

  return (
    <div className="module-page">
      <section className="module-page-heading">
        <div>
          <span className="eyebrow">RESERVATION SCHEDULE</span>
          <h1>Booking calendar</h1>
          <p>Bookings visible to your account are shown in the laboratory’s local date and time.</p>
        </div>
      </section>

      <div className="auth-success" role="note">
        This calendar displays scheduled and existing booking records. Real-time slot conflict detection, unit capacity checks, and new reservations are managed on <Link to="/bookings" style={{ fontWeight: 600, textDecoration: 'underline' }}>/bookings</Link>.
      </div>

      <div className="calendar-status-legend" role="region" aria-label="Booking status guide">
        <div className="calendar-status-item">
          <span className="status-indicator-dot dot-confirmed" aria-hidden="true" />
          <span>Active / Confirmed / Completed</span>
        </div>
        <div className="calendar-status-item">
          <span className="status-indicator-dot dot-pending" aria-hidden="true" />
          <span>Pending Approval / Waitlist</span>
        </div>
        <div className="calendar-status-item">
          <span className="status-indicator-dot dot-cancelled" aria-hidden="true" />
          <span>Cancelled / No Show / Rejected</span>
        </div>
      </div>

      {loading ? (
        <div className="module-state" role="status"><span className="loading-spinner" /><p>Loading booking calendar…</p></div>
      ) : error ? (
        <div className="module-state" role="alert"><h2>Booking schedule unavailable</h2><p>{error}</p></div>
      ) : events.length === 0 ? (
        <div className="module-state"><h2>No bookings to display</h2><p>Your authorized booking collection is empty.</p></div>
      ) : (
        <section className="booking-form-card booking-calendar" aria-label="Booking schedule calendar">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' }}
            buttonText={{
              today: 'Today',
              month: 'Month',
              week: 'Week',
              day: 'Day',
              prev: 'Prev',
              next: 'Next',
            }}
            events={events}
            eventDisplay="block"
            eventClass={(arg) => `fc-event ${getCalendarEventClass(arg.event)}`}
            eventClassNames={(arg) => ['fc-event', getCalendarEventClass(arg.event)]}
            eventDidMount={(info) => {
              const cls = getCalendarEventClass(info.event)
              if (info.el) {
                info.el.classList.add('fc-event')
                if (cls) {
                  info.el.classList.add(cls)
                  info.el.setAttribute('data-status-class', cls)
                }
              }
            }}
            eventContent={(eventInfo) => {
              const { event, timeText, view } = eventInfo
              const props = event.extendedProps || {}
              const isMonth = view.type === 'dayGridMonth'

              if (isMonth) {
                return (
                  <div className="fc-event-pill-content fc-month-pill" title={`${event.title}${props.purpose ? ` — ${props.purpose}` : ''}`}>
                    {timeText && <span className="fc-pill-time">{timeText}</span>}
                    <span className="fc-pill-title">{event.title}</span>
                  </div>
                )
              }

              return (
                <div className="fc-event-pill-content fc-timegrid-pill" title={`${event.title}${props.purpose ? ` — ${props.purpose}` : ''}`}>
                  <div className="fc-timegrid-pill-time">{timeText || 'Scheduled'}</div>
                  <div className="fc-timegrid-pill-title">{event.title}</div>
                  {props.purpose && (
                    <div className="fc-timegrid-pill-purpose">{props.purpose}</div>
                  )}
                  {props.userName && (
                    <div className="fc-timegrid-pill-user">User: {props.userName}</div>
                  )}
                  {props.isExternal && (
                    <span className="fc-timegrid-pill-badge">External Sharing</span>
                  )}
                </div>
              )
            }}
            eventTimeFormat={{ hour: 'numeric', minute: '2-digit', hour12: true }}
            eventClick={({ event }) => {
              const props = event.extendedProps || {}
              setSelectedEvent({
                id: event.id,
                bookingId: props.bookingId || event.id,
                title: event.title,
                start: event.start?.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) || event.start?.toLocaleString() || 'Unavailable',
                end: event.end?.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) || event.end?.toLocaleString() || 'Unavailable',
                status: props.status || 'UNKNOWN',
                statusClass: getCalendarEventClass(event),
                equipmentId: props.equipmentId,
                equipmentName: props.equipmentName,
                purpose: props.purpose,
                userId: props.userId,
                userName: props.userName,
                userEmail: props.userEmail,
                isExternal: Boolean(props.isExternal || props.sharingAgreementId != null),
              })
            }}
            height="auto"
          />
          {selectedEvent && (
            <div className="calendar-event-details" role="status">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                    <strong style={{ fontSize: '1rem', color: 'var(--text)' }}>{selectedEvent.title}</strong>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 650,
                        padding: '2px 8px',
                        borderRadius: '4px',
                        backgroundColor: selectedEvent.statusClass === 'fc-event-pending' ? '#d97706' : selectedEvent.statusClass === 'fc-event-cancelled' ? '#64748b' : '#0d9488',
                        color: '#ffffff',
                      }}
                    >
                      {formatBookingStatus(selectedEvent.status)}
                    </span>
                    {selectedEvent.isExternal && (
                      <span className="sharing-badge-active" style={{ fontSize: '11px', padding: '2px 6px', borderRadius: '4px' }}>
                        External Sharing Slot (User Masked)
                      </span>
                    )}
                  </div>

                  <p style={{ margin: '4px 0', fontSize: '0.875rem' }}>
                    <strong>Schedule:</strong> {selectedEvent.start} – {selectedEvent.end}
                  </p>
                  {selectedEvent.purpose && (
                    <p style={{ margin: '4px 0', fontSize: '0.875rem' }}>
                      <strong>Purpose:</strong> {selectedEvent.purpose}
                    </p>
                  )}
                  {selectedEvent.equipmentName && (
                    <p style={{ margin: '4px 0', fontSize: '0.875rem' }}>
                      <strong>Equipment:</strong> {selectedEvent.equipmentName} (#{selectedEvent.equipmentId})
                    </p>
                  )}
                  {selectedEvent.userName && (
                    <p style={{ margin: '4px 0', fontSize: '0.875rem' }}>
                      <strong>Reserved By:</strong> {selectedEvent.userName}
                    </p>
                  )}

                  <p style={{ margin: '10px 0 0', fontSize: '0.813rem' }}>
                    <Link to="/bookings" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'underline' }}>
                      Manage reservations on Bookings page →
                    </Link>
                  </p>
                </div>

                <button
                  type="button"
                  className="ghost-button"
                  style={{ padding: '4px 10px', fontSize: '0.813rem', flexShrink: 0 }}
                  onClick={() => setSelectedEvent(null)}
                  aria-label="Close booking details"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
