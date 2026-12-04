import { useEffect, useState } from 'react'

/**
 * Reusable accessible confirmation and prompt dialog replacing native window.confirm / window.prompt.
 */
export default function ConfirmDialog({
  open,
  title = 'Confirm Action',
  message = '',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'primary',
  inputLabel = '',
  inputPlaceholder = '',
  requireInput = false,
  initialInputValue = '',
  secondaryFields = [],
  onCancel,
  onConfirm,
}) {
  const [inputValue, setInputValue] = useState(initialInputValue)
  const [extraValues, setExtraValues] = useState({})
  const [validationError, setValidationError] = useState('')

  useEffect(() => {
    if (!open) return
    setInputValue(initialInputValue || '')
    const initialExtra = {}
    for (const field of secondaryFields) {
      initialExtra[field.key] = field.defaultValue ?? ''
    }
    setExtraValues(initialExtra)
    setValidationError('')
  }, [open, initialInputValue, secondaryFields])

  if (!open) return null

  const handleSubmit = (e) => {
    e.preventDefault()
    if (requireInput && !inputValue.trim()) {
      setValidationError(`${inputLabel || 'Reason'} is required.`)
      return
    }
    onConfirm?.({ inputValue: inputValue.trim(), extraValues })
  }

  const confirmClass = variant === 'danger' ? 'btn btn-danger' : 'btn btn-primary'

  return (
    <div
      className="confirm-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel?.()
      }}
    >
      <form className="confirm-dialog-card" onSubmit={handleSubmit}>
        <div>
          <h3 id="confirm-dialog-title" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
            {title}
          </h3>
          {message && (
            <p style={{ margin: '8px 0 0', fontSize: '0.92rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              {message}
            </p>
          )}
        </div>

        {(inputLabel || requireInput) && (
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
              {inputLabel || 'Details'} {requireInput && <span style={{ color: 'var(--status-danger)' }}>*</span>}
            </label>
            <input
              type="text"
              className="input-text"
              style={{ width: '100%', padding: '8px 10px', boxSizing: 'border-box' }}
              placeholder={inputPlaceholder}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value)
                if (validationError) setValidationError('')
              }}
              autoFocus
            />
          </div>
        )}

        {secondaryFields.map((field) => (
          <div key={field.key}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
              {field.label}
            </label>
            <input
              type={field.type || 'text'}
              className="input-text"
              style={{ width: '100%', padding: '8px 10px', boxSizing: 'border-box' }}
              placeholder={field.placeholder || ''}
              value={extraValues[field.key] ?? ''}
              onChange={(e) =>
                setExtraValues((prev) => ({ ...prev, [field.key]: e.target.value }))
              }
            />
          </div>
        ))}

        {validationError && (
          <div className="alert alert-danger" style={{ padding: '8px 10px', fontSize: '0.82rem' }}>
            {validationError}
          </div>
        )}

        <div className="confirm-dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} style={{ padding: '8px 14px' }}>
            {cancelText}
          </button>
          <button type="submit" className={confirmClass} style={{ padding: '8px 16px' }}>
            {confirmText}
          </button>
        </div>
      </form>
    </div>
  )
}
