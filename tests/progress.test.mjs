import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PROGRESS_KEY,
  LAST_LESSON_KEY,
  readProgress,
  writeProgress,
  markCompleted,
  setQuizScore,
  getResumeLesson,
  readLastLesson,
  writeLastLesson
} from '../src/utils/progress.ts'

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null
    },
    setItem(key, value) {
      data.set(key, String(value))
    },
    removeItem(key) {
      data.delete(key)
    },
    clear() {
      data.clear()
    },
    raw() {
      return Object.fromEntries(data)
    }
  }
}

test('empty storage returns empty progress and first lesson as resume target', () => {
  const storage = createStorage()
  assert.deepEqual(readProgress(storage), {})
  assert.equal(readLastLesson(storage), null)
  assert.equal(getResumeLesson(['lesson-1', 'lesson-2'], storage), 'lesson-1')
})

test('setQuizScore writes quiz data under physics-progress and keeps completed state', () => {
  const storage = createStorage()
  setQuizScore('lesson-1', 2, 3, storage, 1234)

  assert.deepEqual(JSON.parse(storage.getItem(PROGRESS_KEY)), {
    'lesson-1': { completed: false, quiz: { score: 2, total: 3, at: 1234 } }
  })

  markCompleted('lesson-1', storage)
  setQuizScore('lesson-1', 3, 3, storage, 5678)

  const progress = readProgress(storage)
  assert.equal(progress['lesson-1'].completed, true)
  assert.deepEqual(progress['lesson-1'].quiz, { score: 3, total: 3, at: 5678 })
})

test('setQuizScore stores valid answers for reload hydration and ignores malformed ones', () => {
  const storage = createStorage()
  setQuizScore('lesson-3', 2, 3, storage, 1234, [0, 2, 1])
  assert.deepEqual(readProgress(storage)['lesson-3'].quiz, {
    score: 2, total: 3, at: 1234, answers: [0, 2, 1]
  })

  setQuizScore('lesson-4', 1, 2, storage, 5678, [1])
  assert.deepEqual(readProgress(storage)['lesson-4'].quiz, {
    score: 1, total: 2, at: 5678
  })
})

test('markCompleted preserves existing quiz score', () => {
  const storage = createStorage()
  setQuizScore('lesson-2', 1, 4, storage, 42)
  markCompleted('lesson-2', storage)

  assert.deepEqual(readProgress(storage)['lesson-2'], {
    completed: true,
    quiz: { score: 1, total: 4, at: 42 }
  })
})

test('getResumeLesson picks first incomplete, then last visited when all complete', () => {
  const storage = createStorage()
  const ids = ['a', 'b', 'c']

  markCompleted('a', storage)
  assert.equal(getResumeLesson(ids, storage), 'b')

  writeLastLesson('c', storage)
  assert.equal(storage.getItem(LAST_LESSON_KEY), 'c')
  assert.equal(getResumeLesson(ids, storage), 'b')

  markCompleted('b', storage)
  markCompleted('c', storage)
  assert.equal(getResumeLesson(ids, storage), 'c')

  writeLastLesson('missing', storage)
  assert.equal(getResumeLesson(ids, storage), null)
})

test('corrupt or malformed progress JSON falls back safely', () => {
  const storage = createStorage({ [PROGRESS_KEY]: '{not valid json' })
  assert.deepEqual(readProgress(storage), {})

  storage.setItem(PROGRESS_KEY, JSON.stringify({
    valid: { completed: true, quiz: { score: 2, total: 3, at: 10 } },
    withAnswers: { completed: false, quiz: { score: 2, total: 3, at: 11, answers: [0, 2, 1] } },
    badAnswers: { completed: false, quiz: { score: 1, total: 2, at: 12, answers: [0, 'x'] } },
    badQuiz: { completed: 'yes', quiz: { score: 'x', total: 3, at: 10 } },
    nullEntry: null,
    arrayEntry: []
  }))
  assert.deepEqual(readProgress(storage), {
    valid: { completed: true, quiz: { score: 2, total: 3, at: 10 } },
    withAnswers: { completed: false, quiz: { score: 2, total: 3, at: 11, answers: [0, 2, 1] } },
    badAnswers: { completed: false, quiz: { score: 1, total: 2, at: 12 } },
    badQuiz: { completed: true, quiz: null }
  })

  storage.setItem(PROGRESS_KEY, '[]')
  assert.deepEqual(readProgress(storage), {})
})

test('throwing storage never throws and degrades safely', () => {
  const broken = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('blocked') }
  }

  assert.deepEqual(readProgress(broken), {})
  assert.equal(writeProgress({ a: { completed: true, quiz: null } }, broken), false)
  assert.equal(readLastLesson(broken), null)
  assert.equal(writeLastLesson('a', broken), false)
  assert.equal(getResumeLesson(['a', 'b'], broken), 'a')
  assert.doesNotThrow(() => markCompleted('a', broken))
  assert.doesNotThrow(() => setQuizScore('a', 1, 2, broken))
})

test('clearing storage resets progress, last lesson and resume target', () => {
  const storage = createStorage()
  markCompleted('a', storage)
  setQuizScore('a', 1, 2, storage, 5)
  writeLastLesson('b', storage)

  storage.clear()

  assert.deepEqual(readProgress(storage), {})
  assert.equal(readLastLesson(storage), null)
  assert.equal(getResumeLesson(['a', 'b'], storage), 'a')
})
