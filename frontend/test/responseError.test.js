import assert from 'node:assert/strict'
import test from 'node:test'
import { formatApiErrorMessage, handleApiError } from '../src/api/responseError.js'

function memoryStorage() {
  const values = new Map([['token', 'opaque-test-token'], ['user', '{"id":42}']])
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  }
}

function mockWindow(pathname = '/dashboard') {
  const events = []
  const redirects = []
  return {
    events,
    redirects,
    location: { pathname, replace: (path) => redirects.push(path) },
    dispatchEvent: (event) => events.push(event.type),
  }
}

test('401 clears session and redirects once unless already on login', () => {
  const storage = memoryStorage()
  const windowObject = mockWindow('/bookings')
  const error = { response: { status: 401, data: {} } }

  assert.equal(handleApiError(error, { storage, windowObject }), error)
  assert.equal(storage.getItem('token'), null)
  assert.equal(storage.getItem('user'), null)
  assert.deepEqual(windowObject.redirects, ['/login'])
  assert.deepEqual(windowObject.events, ['lab-auth-unauthorized'])

  const loginWindow = mockWindow('/login')
  handleApiError({ response: { status: 401, data: {} } }, {
    storage: memoryStorage(),
    windowObject: loginWindow,
  })
  assert.deepEqual(loginWindow.redirects, [])
})

test('403 provides one access-denied message and preserves the session', () => {
  const storage = memoryStorage()
  const windowObject = mockWindow('/dashboard')
  const error = { response: { status: 403, data: { error: 'Forbidden' } } }

  handleApiError(error, { storage, windowObject })
  assert.equal(error.response.data.message, 'Access denied. Your account is not permitted to perform this action.')
  assert.equal(storage.getItem('token'), 'opaque-test-token')
  assert.deepEqual(windowObject.redirects, [])
  assert.deepEqual(windowObject.events, [])
})

test('pending membership 403 keeps its specific login message without clearing a session', () => {
  const storage = memoryStorage()
  const windowObject = mockWindow('/login')
  const error = { response: { status: 403, data: {
    code: 'MEMBERSHIP_PENDING',
    message: 'Your institution membership is awaiting administrator approval.',
  } } }

  handleApiError(error, { storage, windowObject })

  assert.equal(error.response.data.message, 'Your institution membership is awaiting administrator approval.')
  assert.equal(storage.getItem('token'), 'opaque-test-token')
  assert.deepEqual(windowObject.redirects, [])
})

test('rejected membership 403 keeps its specific login message without clearing a session', () => {
  const storage = memoryStorage()
  const windowObject = mockWindow('/login')
  const error = { response: { status: 403, data: {
    code: 'MEMBERSHIP_REJECTED',
    message: 'Your institution membership request was rejected by the administrator.',
  } } }

  handleApiError(error, { storage, windowObject })

  assert.equal(error.response.data.message, 'Your institution membership request was rejected by the administrator.')
  assert.equal(storage.getItem('token'), 'opaque-test-token')
  assert.deepEqual(windowObject.redirects, [])
})

test('403 on role-restricted work-orders endpoint never shows session expired', () => {
  const storage = memoryStorage()
  const windowObject = mockWindow('/maintenance')
  const error = {
    config: { url: '/api/maintenance/work-orders' },
    response: { status: 403, data: { message: 'You do not have permission to view work orders.' } },
  }

  handleApiError(error, { storage, windowObject })
  const msg = formatApiErrorMessage(error, 'Unable to load work orders.', 'Access denied. Your role does not allow this maintenance operation.')
  assert.equal(msg, 'You do not have permission to view work orders.')
  assert.equal(/session has expired/i.test(msg), false)
  assert.equal(storage.getItem('token'), 'opaque-test-token')
  assert.deepEqual(windowObject.redirects, [])
})

test('401 on non-auth sub-request with valid non-expired token preserves session and avoids session-expired banner', () => {
  const futureExp = Math.floor(Date.now() / 1000) + 3600
  const payload = Buffer.from(JSON.stringify({ exp: futureExp })).toString('base64url')
  const validJwt = `header.${payload}.sig`
  const storage = memoryStorage()
  storage.setItem('token', validJwt)
  const windowObject = mockWindow('/maintenance')
  const error = {
    config: { url: '/api/maintenance/work-orders' },
    response: { status: 401, data: {} },
  }

  handleApiError(error, { storage, windowObject })
  const msg = formatApiErrorMessage(error, 'Unable to load work orders.')
  assert.equal(error.isRoleRestricted401, true)
  assert.equal(/session has expired/i.test(msg), false)
  assert.equal(storage.getItem('token'), validJwt)
  assert.deepEqual(windowObject.redirects, [])
})

test('401 with generic sign-in prompt on invoice endpoint with valid JWT does not ask authenticated user to sign in', () => {
  const futureExp = Math.floor(Date.now() / 1000) + 3600
  const payload = Buffer.from(JSON.stringify({ exp: futureExp })).toString('base64url')
  const validJwt = `header.${payload}.sig`
  const storage = memoryStorage()
  storage.setItem('token', validJwt)
  const windowObject = mockWindow('/invoices')
  const error = {
    config: { url: '/api/billing/invoices/issued' },
    response: { status: 401, data: { code: 'UNAUTHORIZED', message: 'Authentication required. Please sign in.' } },
  }

  handleApiError(error, { storage, windowObject })
  const msg = formatApiErrorMessage(error, 'Unable to load invoices.')
  assert.equal(error.isRoleRestricted401, true)
  assert.equal(/authentication required|please sign in|session has expired/i.test(msg), false)
  assert.equal(storage.getItem('token'), validJwt)
  assert.deepEqual(windowObject.redirects, [])
})

test('401 on /api/users/me core profile endpoint clears session and redirects to login', () => {
  const storage = memoryStorage()
  const windowObject = mockWindow('/profile')
  const error = {
    config: { url: '/api/users/me' },
    response: { status: 401, data: {} },
  }

  handleApiError(error, { storage, windowObject })
  assert.equal(storage.getItem('token'), null)
  assert.deepEqual(windowObject.redirects, ['/login'])
  assert.deepEqual(windowObject.events, ['lab-auth-unauthorized'])
})
