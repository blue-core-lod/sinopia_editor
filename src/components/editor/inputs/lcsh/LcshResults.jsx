import React, { useEffect, useRef } from "react"
import PropTypes from "prop-types"

const TAGS = { simple: "(Auth Hd)", subdiv: "(SubDiv)", lcnaf: "[LCNAF]" }
const NAME_FILTERS = ["all", "auth", "person", "corp", "conf", "geo"]

const SINGLE_GROUP = { geo: "Geo Subdiv.", hubs: "Hubs" }

const sectionsFor = (tab) =>
  tab === "lcsh"
    ? [
        { key: "simple", title: "Simple" },
        { key: "lcnaf", title: "LCNAF" },
        { key: "complex", title: "Complex" },
      ]
    : [{ key: tab, title: SINGLE_GROUP[tab] || tab }]

/**
 * Identity of a row, for highlight, ids and "Selected" marks.
 * @param {Object} row - a hit or the literal row
 * @return {string}
 */
export const rowKey = (row) =>
  row.kind === "literal" ? "literal" : `${row.kind}-${row.uri}`

/**
 * The rows in display order (the literal row leads Simple), for keyboard
 * navigation.
 * @param {string} tab - lcsh, geo or hubs
 * @param {Object} groups - groups from the typeahead hook
 * @param {string} [literalText] - text for the [Literal] row; none when empty
 * @return {Array<Object>} hits and, when literalText is set, the literal row
 */
export const resultRows = (tab, groups, literalText) =>
  sectionsFor(tab).flatMap(({ key }) => [
    ...(key === "simple" && literalText
      ? [{ kind: "literal", label: literalText }]
      : []),
    ...(groups?.[key]?.hits || []),
  ])

/**
 * The row `delta` steps from the current one, clamped to the ends. Starts at
 * the first row when nothing (or an unknown row) is current.
 * @param {Array<Object>} rows
 * @param {string} [currentKey]
 * @param {number} delta - 1 for down, -1 for up
 * @return {Object|undefined}
 */
export const nextRow = (rows, currentKey, delta) => {
  if (rows.length === 0) return undefined
  const current = rows.findIndex((row) => rowKey(row) === currentKey)
  if (current === -1) return rows[0]
  return rows[Math.min(Math.max(current + delta, 0), rows.length - 1)]
}

/**
 * DOM id of a row's option, for the input's aria-activedescendant.
 * @param {string} listboxId
 * @param {Object} row
 * @return {string}
 */
export const optionId = (listboxId, row) => `${listboxId}-${rowKey(row)}`

const LcshResults = ({
  tab,
  groups,
  nameFilter,
  onNameFilterChange,
  highlightedKey,
  onChoose,
  selection,
  literalText,
  listboxId,
  isLoading,
}) => {
  const highlightedRef = useRef(null)

  // Keep the highlighted row visible in the scrolling list
  useEffect(() => {
    highlightedRef.current?.scrollIntoView?.({ block: "nearest" })
  }, [highlightedKey])

  // Only the first row for the selected uri is marked, even if it is listed
  // in more than one group
  const rows = resultRows(tab, groups, literalText)
  const match =
    selection?.kind === "literal"
      ? rows.find((row) => row.kind === "literal")
      : selection?.kind === "heading"
        ? rows.find(
            (row) => row.kind !== "literal" && row.uri === selection.uri,
          )
        : undefined
  const selectedKey = match && rowKey(match)

  const renderRow = (row) => {
    const key = rowKey(row)
    const literal = row.kind === "literal"
    const highlighted = key === highlightedKey
    const selected = key === selectedKey
    return (
      // Combobox pattern: the keyboard drives options from the text input
      // eslint-disable-next-line jsx-a11y/click-events-have-key-events
      <li
        key={key}
        id={listboxId ? optionId(listboxId, row) : undefined}
        ref={highlighted ? highlightedRef : undefined}
        role="option"
        aria-selected={highlighted}
        className={`lcsh-result-row${highlighted ? " lcsh-result-row--highlighted" : ""}`}
        onClick={() => onChoose(row)}
      >
        <span className="lcsh-result-item">
          {literal ? row.label : row.suggestLabel}
          {(literal || TAGS[row.kind]) && (
            <span className="lcsh-result-tag">
              {" "}
              {literal ? "[Literal]" : TAGS[row.kind]}
            </span>
          )}
        </span>
        {selected && <span className="lcsh-result-selected">✓ Selected</span>}
        {highlighted && (
          <button
            type="button"
            tabIndex={-1}
            className="btn btn-sm btn-primary lcsh-select-button"
            onClick={(event) => {
              event.stopPropagation()
              onChoose(row)
            }}
          >
            Select
          </button>
        )}
      </li>
    )
  }

  const renderGroup = ({ key, title }) => {
    const group = groups?.[key]
    const groupRows = [
      ...(key === "simple" && literalText
        ? [{ kind: "literal", label: literalText }]
        : []),
      ...(group?.hits || []),
    ]
    const headingId = `${listboxId || "lcsh"}-${key}-heading`
    return (
      <section
        className="lcsh-result-group"
        key={key}
        role="group"
        aria-labelledby={headingId}
      >
        <h3 className="lcsh-result-group-heading" id={headingId}>
          {title}
        </h3>
        {group?.error ? (
          <p className="lcsh-result-message">{group.error}</p>
        ) : (
          <>
            {groupRows.length === 0 && (
              <p className="lcsh-result-message">
                {isLoading ? "Searching..." : "No results"}
              </p>
            )}
            <ul className="lcsh-result-list" role="presentation">
              {groupRows.map(renderRow)}
            </ul>
          </>
        )}
      </section>
    )
  }

  return (
    <div className="lcsh-results-list">
      {tab === "lcsh" && (
        <div
          className="lcsh-name-filters"
          role="group"
          aria-label="Name filters"
        >
          {NAME_FILTERS.map((filter) => (
            <button
              type="button"
              key={filter}
              className="lcsh-name-filter"
              aria-pressed={nameFilter === filter}
              onClick={() => onNameFilterChange(filter)}
            >
              {filter}
            </button>
          ))}
        </div>
      )}
      <div id={listboxId} role="listbox" aria-label="Search results">
        {sectionsFor(tab).map(renderGroup)}
      </div>
    </div>
  )
}

LcshResults.propTypes = {
  tab: PropTypes.string.isRequired,
  groups: PropTypes.object,
  nameFilter: PropTypes.string,
  onNameFilterChange: PropTypes.func.isRequired,
  highlightedKey: PropTypes.string,
  onChoose: PropTypes.func.isRequired,
  selection: PropTypes.object,
  literalText: PropTypes.string,
  listboxId: PropTypes.string,
  isLoading: PropTypes.bool,
}

export default LcshResults
