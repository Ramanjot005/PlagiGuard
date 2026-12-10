import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildFeedbackPayload,
  countWords,
  DEADLINE_PASSED_MESSAGE,
  filterPairsByThreshold,
  getFeedbackStatusLabel,
  isAssignmentDeadlinePassed,
} from '../src/utils/workflow.js'

test('countWords handles empty text and repeated whitespace', () => {
  assert.equal(countWords(' \n\t '), 0)
  assert.equal(countWords('one   two\nthree'), 3)
})

test('filterPairsByThreshold includes the threshold and preserves backend flags', () => {
  const pairs = [
    { similarity: 70, flagged: false },
    { similarity: 69.9, flagged: true },
    { similarity: 92, flagged: true },
  ]

  assert.deepEqual(filterPairsByThreshold(pairs, 70), [pairs[0], pairs[2]])
  assert.equal(pairs[0].flagged, false)
  assert.equal(pairs[2].flagged, true)
})

test('isAssignmentDeadlinePassed enforces strict server-time cutoff', () => {
  const dueDate = '2026-12-10T12:00:00.000Z'
  const deadlineMs = Date.parse(dueDate)

  // Before deadline: allowed
  assert.equal(isAssignmentDeadlinePassed(dueDate, deadlineMs - 1), false)

  // Exactly at deadline: rejected
  assert.equal(isAssignmentDeadlinePassed(dueDate, deadlineMs), true)

  // After deadline: rejected
  assert.equal(isAssignmentDeadlinePassed(dueDate, deadlineMs + 1), true)

  // Assignment without due date: existing behavior preserved
  assert.equal(isAssignmentDeadlinePassed(null, deadlineMs + 100000), false)
  assert.equal(isAssignmentDeadlinePassed(undefined, deadlineMs + 100000), false)
  assert.equal(isAssignmentDeadlinePassed('', deadlineMs + 100000), false)

  assert.equal(
    DEADLINE_PASSED_MESSAGE,
    'Submission deadline has passed. You can no longer submit this assignment.',
  )
})

test('getFeedbackStatusLabel resolves Pending Feedback vs Feedback Provided accurately', () => {
  assert.equal(getFeedbackStatusLabel({}), 'Pending Feedback')
  assert.equal(getFeedbackStatusLabel({ feedback: '   ' }), 'Pending Feedback')
  assert.equal(
    getFeedbackStatusLabel({ feedbackStatus: 'Feedback Provided' }),
    'Feedback Provided',
  )
  assert.equal(
    getFeedbackStatusLabel({ feedback: 'Well structured solution.' }),
    'Feedback Provided',
  )
  assert.equal(
    getFeedbackStatusLabel({}, { writtenFeedback: 'Solid analysis', status: 'Feedback Provided' }),
    'Feedback Provided',
  )
})

test('buildFeedbackPayload normalizes optional marks and grade cleanly', () => {
  assert.deepEqual(
    buildFeedbackPayload({
      writtenFeedback: '  Good start  ',
      improvementSuggestions: '  Add citations  ',
      marks: '',
      grade: '  ',
    }),
    {
      writtenFeedback: 'Good start',
      improvementSuggestions: 'Add citations',
      marks: null,
      grade: '',
    },
  )

  assert.deepEqual(
    buildFeedbackPayload({
      writtenFeedback: 'Strong work',
      improvementSuggestions: 'Minor formatting polish',
      marks: '88',
      grade: 'A',
      status: 'Approved',
    }),
    {
      writtenFeedback: 'Strong work',
      improvementSuggestions: 'Minor formatting polish',
      marks: 88,
      grade: 'A',
      status: 'Approved',
    },
  )
})
