export const ROLE_LABELS = Object.freeze({
  RESEARCHER_STUDENT: 'Researcher / Student',
  LAB_TECHNICIAN: 'Lab Technician',
  LAB_MANAGER: 'Lab Manager',
  DEPARTMENT_HEAD: 'Department Head',
  INSTITUTION_ADMIN: 'Institution Administrator',
  SYSTEM_ADMIN: 'System Administrator',
})

export const PHONE_PATTERN = /^[+0-9()\-\s.]{5,30}$/

export function getProfileDetails(user) {
  if (!user || !Array.isArray(user.roles)) return null

  return {
    email: user.email || 'Unavailable',
    userId: user.id ?? 'Unavailable',
    institutionId: user.institutionId ?? 'Unavailable',
    roles: user.roles.map((role) => ROLE_LABELS[role] || role),
  }
}

export function validatePersonalProfileForm({ fullName, phoneNumber }) {
  const trimmedName = typeof fullName === 'string' ? fullName.trim() : ''
  if (!trimmedName) {
    return 'Full name is required.'
  }
  if (trimmedName.length > 120) {
    return 'Full name must be 120 characters or fewer.'
  }

  const trimmedPhone = typeof phoneNumber === 'string' ? phoneNumber.trim() : ''
  if (trimmedPhone) {
    if (trimmedPhone.length > 30) {
      return 'Phone number must be 30 characters or fewer.'
    }
    if (!PHONE_PATTERN.test(trimmedPhone)) {
      return 'Please enter a valid phone number.'
    }
  }

  return null
}

export function buildPersonalProfilePayload({ fullName, phoneNumber }) {
  const trimmedPhone = typeof phoneNumber === 'string' ? phoneNumber.trim() : ''
  return {
    fullName: fullName.trim(),
    phoneNumber: trimmedPhone || null,
  }
}

export function mergeUpdatedUserSession(currentUser, updatedProfile) {
  if (!currentUser || typeof currentUser !== 'object') return currentUser
  if (!updatedProfile || typeof updatedProfile !== 'object') return currentUser

  const next = { ...currentUser }
  if (Object.prototype.hasOwnProperty.call(updatedProfile, 'fullName')) {
    next.fullName = updatedProfile.fullName || null
  }
  if (Object.prototype.hasOwnProperty.call(updatedProfile, 'phoneNumber')) {
    next.phoneNumber = updatedProfile.phoneNumber || null
  }
  return next
}
