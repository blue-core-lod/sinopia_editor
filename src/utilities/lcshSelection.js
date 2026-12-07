const normalize = (text) =>
  (text || "")
    .normalize("NFC")
    .replace(/\s*--\s*/g, "--")
    .trim()
    .toLowerCase()

/**
 * @param {string[]} chips - chip labels
 * @param {string} typed - text in the input
 * @return {string} chips and trimmed typed text joined with "--"
 */
export const headingText = (chips, typed) =>
  [...(chips || []), (typed || "").trim()].filter(Boolean).join("--")

export const sameHeading = (a, b) => normalize(a) === normalize(b)

/**
 * @param {Array<{kind?: string}>} chips
 * @return {boolean} true if the first chip is a subdivision, which can't
 *   start a heading
 */
export const startsWithSubdivision = (chips) =>
  ["subdiv", "geo"].includes(chips?.[0]?.kind)

const headingSelection = (hit) => ({
  kind: "heading",
  uri: hit.uri,
  label: hit.label,
})

/**
 * @param {Object} params
 * @param {Array<{label: string, uri?: string, kind?: string}>} params.chips
 * @param {string} params.typed
 * @param {Array} params.hits - hits currently shown
 * @param {Object|null} params.chosen - an explicitly chosen hit, or {kind: "literal"}
 * @return {Object|null} the heading or literal to commit, or null
 */
export const selectionFor = ({ chips, typed, hits, chosen }) => {
  const labels = (chips || []).map((chip) => chip.label)
  if (chosen?.kind === "literal")
    return { kind: "literal", text: headingText(labels, typed) }
  if (chosen) return headingSelection(chosen)
  if (startsWithSubdivision(chips)) return null

  const text = headingText(labels, typed)
  if (!text) return null
  if (chips?.length === 1 && !(typed || "").trim() && chips[0].uri)
    return headingSelection(chips[0])

  const isComplex = text.includes("--")
  const match = (hits || []).find(
    (hit) =>
      (hit.kind === "complex") === isComplex && sameHeading(hit.label, text),
  )
  return match ? headingSelection(match) : null
}
