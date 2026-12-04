import { clearSession } from '../context/authSession.js'

export function isTokenExpired(token) {
  if (!token) return true
  try {
    const parts = token.split('.')
    if (parts.length < 2) return true
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(
      typeof atob === 'function'
        ? atob(base64)
        : Buffer.from(base64, 'base64').toString('utf-8')
    )
    if (payload.exp && Date.now() >= payload.exp * 1000) {
      return true
    }
    return false
  } catch {
    return false
  }
}

export function formatApiErrorMessage(error, fallback = 'Operation failed.', forbiddenMessage = 'Access denied. Your account role does not permit this action.') {
  const status = error?.response?.status
  const backendMsg = error?.response?.data?.message || error?.response?.data?.detail || error?.response?.data?.error
  if (status === 403) {
    return backendMsg && backendMsg !== 'Forbidden' ? backendMsg : forbiddenMessage
  }
  if (status === 401) {
    if (error?.isRoleRestricted401) {
      return backendMsg && !/authentication required|please sign in/i.test(backendMsg)
        ? backendMsg
        : forbiddenMessage
    }
    return backendMsg || 'Your session has expired. Sign in again to continue.'
  }
  return backendMsg || error?.message || fallback
}

export function handleApiError(error, {
  storage = globalThis.localStorage,
  windowObject = globalThis.window,
} = {}) {
  const status = error.response?.status
  const url = error.config?.url || ''

  if (status === 401) {
    const currentToken = storage?.getItem?.('token')
    // Clear session and redirect to /login only when:
    // 1. It is a core auth validation check (e.g. /api/auth/me, /api/auth/user), OR
    // 2. The token is missing or expired, OR
    // 3. No request config url is present (direct test invocation or generic unauthenticated probe), OR
    // 4. The backend explicitly indicated an expired/invalid token error
    const isCoreAuthUrl = !url || url.includes('/api/auth/me') || url.includes('/api/auth/user') || url.includes('/api/users/me')
    const tokenExpired = !currentToken || isTokenExpired(currentToken)
    const msgLower = String(error.response?.data?.message || error.response?.data?.error || '').toLowerCase()
    const explicitTokenError = msgLower.includes('token')
      || msgLower.includes('expired')
      || error.response?.data?.code === 'TOKEN_EXPIRED'

    if (isCoreAuthUrl || tokenExpired || explicitTokenError) {
      clearSession(storage)
      error.response.data = {
        ...(error.response.data && typeof error.response.data === 'object'
          ? error.response.data
          : {}),
        message: 'Your session has expired. Sign in again to continue.',
      }
      if (windowObject) {
        windowObject.dispatchEvent(new Event('lab-auth-unauthorized'))
        if (windowObject.location?.pathname !== '/login') {
          windowObject.location?.replace?.('/login')
        }
      }
    } else {
      // Do not wipe valid tokens on role-specific sub-requests
      const rawMsg = error.response.data?.message
      const isGenericAuthPrompt = rawMsg && /authentication required|please sign in/i.test(rawMsg)
      error.isRoleRestricted401 = true
      error.response.data = {
        ...(error.response.data && typeof error.response.data === 'object'
          ? error.response.data
          : {}),
        message: rawMsg && !isGenericAuthPrompt
          ? rawMsg
          : 'Access denied. Your current role does not permit this resource.',
      }
    }
  } else if (status === 403) {
    if (
      error.response.data?.code === 'MEMBERSHIP_PENDING' ||
      error.response.data?.code === 'MEMBERSHIP_REJECTED'
    ) {
      return error
    }
    const rawMsg = error.response?.data?.message
    const safeMsg = rawMsg && rawMsg !== 'Forbidden'
      ? rawMsg
      : 'Access denied. Your account is not permitted to perform this action.'
    error.response.data = {
      ...(error.response.data && typeof error.response.data === 'object'
        ? error.response.data
        : {}),
      message: safeMsg,
    }
  }

  return error
}
