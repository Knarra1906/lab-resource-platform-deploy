export const DEFAULT_REQUEST_TIMEOUT_MS = 65000
export const SLOW_REQUEST_HINT_MS = 4000
export const COLD_START_HINT_MESSAGE =
  'Server is waking up from sleep — first request can take up to 45 seconds...'

/**
 * Creates a deduplicated warm-up runner so concurrent mounts across routes share
 * a single health ping and silently ignore cold-start or network failures.
 */
export function createWarmUpRunner(pingFn) {
  let inFlight = null

  return function warmUp() {
    if (!inFlight) {
      let resultPromise
      try {
        resultPromise = Promise.resolve(pingFn())
      } catch (err) {
        resultPromise = Promise.reject(err)
      }
      inFlight = resultPromise
        .catch(() => {})
        .finally(() => {
          inFlight = null
        })
    }
    return inFlight
  }
}
