import assert from 'node:assert/strict'
import test from 'node:test'
import {
  COLD_START_HINT_MESSAGE,
  DEFAULT_REQUEST_TIMEOUT_MS,
  SLOW_REQUEST_HINT_MS,
  createWarmUpRunner,
} from '../src/api/coldStartConfig.js'

test('cold-start timeout and slow-wake hint constants match Render free-tier thresholds', () => {
  assert.equal(DEFAULT_REQUEST_TIMEOUT_MS, 65000)
  assert.equal(SLOW_REQUEST_HINT_MS, 4000)
  assert.match(COLD_START_HINT_MESSAGE, /waking up from sleep/i)
})

test('createWarmUpRunner deduplicates concurrent pings and suppresses errors silently', async () => {
  let calls = 0
  let resolvePing
  const runner = createWarmUpRunner(() => {
    calls += 1
    return new Promise((resolve) => {
      resolvePing = resolve
    })
  })

  const first = runner()
  const second = runner()
  assert.equal(calls, 1)
  resolvePing({ status: 200 })
  await Promise.all([first, second])

  const failingRunner = createWarmUpRunner(() => Promise.reject(new Error('cold start timeout')))
  await assert.doesNotReject(() => failingRunner())
})
