import assert from 'node:assert/strict'
import test from 'node:test'
import { countWords, filterPairsByThreshold } from '../src/utils/workflow.js'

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
