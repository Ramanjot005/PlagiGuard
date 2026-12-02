export function countWords(text) {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

export function filterPairsByThreshold(pairs, threshold) {
  return pairs.filter(
    (pair) => Number.isFinite(pair.similarity) && pair.similarity >= threshold,
  )
}
