import { test, describe } from 'node:test'
import assert from 'node:assert'
import { validateFeedback, cooldownRemaining } from '../src/utils/feedback.ts'

describe('validateFeedback', () => {
  test('returns empty object when type and message are valid', () => {
    const result = validateFeedback({ type: 'suggestion', message: 'This is a valid message' })
    assert.deepStrictEqual(result, {})
  })

  test('returns type error when type is empty', () => {
    const result = validateFeedback({ type: '', message: 'Valid message here' })
    assert.strictEqual(result.type, 'Please select a message type')
    assert.strictEqual(result.message, undefined)
  })

  test('returns message error when message is 9 characters', () => {
    const result = validateFeedback({ type: 'suggestion', message: '123456789' })
    assert.strictEqual(result.message, 'Message is required (at least 10 characters)')
    assert.strictEqual(result.type, undefined)
  })

  test('returns message error when message is empty', () => {
    const result = validateFeedback({ type: 'suggestion', message: '' })
    assert.strictEqual(result.message, 'Message is required (at least 10 characters)')
  })

  test('returns both errors when both are invalid', () => {
    const result = validateFeedback({ type: '', message: 'short' })
    assert.strictEqual(result.type, 'Please select a message type')
    assert.strictEqual(result.message, 'Message is required (at least 10 characters)')
  })

  test('returns no error when message is exactly 10 characters', () => {
    const result = validateFeedback({ type: 'suggestion', message: '1234567890' })
    assert.deepStrictEqual(result, {})
  })
})

describe('cooldownRemaining', () => {
  const now = 1000000

  test('returns 0 when lastTs is null', () => {
    assert.strictEqual(cooldownRemaining(null, now, 60000), 0)
  })

  test('returns 0 when cooldown expired (61 seconds ago)', () => {
    const lastTs = now - 61000
    assert.strictEqual(cooldownRemaining(lastTs, now, 60000), 0)
  })

  test('returns 30 when 30 seconds remaining', () => {
    const lastTs = now - 30000
    assert.strictEqual(cooldownRemaining(lastTs, now, 60000), 30)
  })

  test('returns 60 when just submitted (0 seconds elapsed)', () => {
    const lastTs = now
    assert.strictEqual(cooldownRemaining(lastTs, now, 60000), 60)
  })

  test('returns 0 when exactly at boundary (60 seconds elapsed)', () => {
    const lastTs = now - 60000
    assert.strictEqual(cooldownRemaining(lastTs, now, 60000), 0)
  })

  test('returns correct value with custom ms parameter', () => {
    const lastTs = now - 15000
    assert.strictEqual(cooldownRemaining(lastTs, now, 30000), 15)
  })
})