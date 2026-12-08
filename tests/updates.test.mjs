import { test, describe } from 'node:test'
import assert from 'node:assert'
import { sortUpdates, isRecent } from '../src/utils/updates.ts'

describe('sortUpdates', () => {
  test('returns array sorted descending by date', () => {
    const input = [
      { date: '2026-12-01', type: 'new', ar: 'a', en: 'a' },
      { date: '2026-12-05', type: 'new', ar: 'b', en: 'b' },
      { date: '2026-12-03', type: 'new', ar: 'c', en: 'c' },
    ]
    const result = sortUpdates(input)
    assert.strictEqual(result[0].date, '2026-12-05')
    assert.strictEqual(result[1].date, '2026-12-03')
    assert.strictEqual(result[2].date, '2026-12-01')
  })

  test('does not mutate original array', () => {
    const input = [
      { date: '2026-12-01', type: 'new', ar: 'a', en: 'a' },
      { date: '2026-12-05', type: 'new', ar: 'b', en: 'b' },
    ]
    const original = [...input]
    sortUpdates(input)
    assert.deepStrictEqual(input, original)
  })
})

describe('isRecent', () => {
  const now = new Date('2026-12-15T00:00:00')

  test('returns true for date 13 days ago', () => {
    assert.strictEqual(isRecent('2026-12-02', now, 14), true)
  })

  test('returns true for date 14 days ago (boundary)', () => {
    assert.strictEqual(isRecent('2026-12-01', now, 14), true)
  })

  test('returns false for date 15 days ago', () => {
    assert.strictEqual(isRecent('2026-11-30', now, 14), false)
  })

  test('returns true for today', () => {
    assert.strictEqual(isRecent('2026-12-15', now, 14), true)
  })

  test('respects custom days parameter', () => {
    assert.strictEqual(isRecent('2026-12-10', now, 7), true)
    assert.strictEqual(isRecent('2026-12-10', now, 10), true)
  })
})