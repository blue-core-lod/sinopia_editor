import React, { useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import PropTypes from "prop-types"
import ModalWrapper from "components/ModalWrapper"
import LcshChipsInput from "components/editor/inputs/lcsh/LcshChipsInput"
import LcshResults, {
  resultRows,
  rowKey,
  nextRow,
  optionId,
} from "components/editor/inputs/lcsh/LcshResults"
import LcshDetailsPanel from "components/editor/inputs/lcsh/LcshDetailsPanel"
import useLcshTypeahead from "hooks/useLcshTypeahead"
import {
  headingText,
  selectionFor,
  startsWithSubdivision,
} from "utilities/lcshSelection"
import { newBlankLookupValue } from "utilities/valueFactory"
import { addValue, updateLiteralValue, updateURIValue } from "actions/resources"
import { hideModal } from "actions/modals"
import { isCurrentModal } from "selectors/modals"

export const lcshModalName = (propertyKey) => `LcshLookupModal-${propertyKey}`

const TABS = [
  { key: "lcsh", label: "LCSH / NAF" },
  { key: "geo", label: "Geo Subdiv." },
  { key: "hubs", label: "Hubs" },
]

const LcshLookupModalContent = ({
  property,
  propertyTemplate,
  valueKey,
  initialText,
  defaultLang,
}) => {
  const dispatch = useDispatch()
  const modalName = lcshModalName(property.key)
  const listboxId = `${modalName}-results`
  const inputRef = useRef(null)
  // After the first Save, a repeatable field writes each heading to a new value
  const hasSaved = useRef(false)

  const [tab, setTab] = useState("lcsh")
  const [chips, setChips] = useState([])
  const [typed, setTyped] = useState(initialText || "")
  const [nameFilter, setNameFilter] = useState("all")
  const [chosen, setChosen] = useState(null)
  const [highlightedKey, setHighlightedKey] = useState(undefined)
  // The chips and text that produced the results, kept while a picked row is
  // reviewed, so clicking another row replaces the pick instead of searching
  // again. Cleared once the user types, removes a chip or switches tabs.
  const [searchFrom, setSearchFrom] = useState(null)

  const searchChips = searchFrom ? searchFrom.chips : chips
  const searchTyped = searchFrom ? searchFrom.typed : typed
  const searchChipLabels = searchChips.map((chip) => chip.label)
  const { groups, isLoading } = useLcshTypeahead({
    tab,
    typed: searchTyped,
    chips: searchChipLabels,
    nameFilter,
  })

  const literalText = headingText(searchChipLabels, searchTyped)
  const rows = resultRows(tab, groups, literalText)
  const hits = rows.filter((row) => row.kind !== "literal")
  const selection = selectionFor({ chips, typed, hits, chosen })
  const highlighted = rows.find((row) => rowKey(row) === highlightedKey)

  const focusInput = () => inputRef.current?.focus()

  const reset = () => {
    setChips([])
    setTyped("")
    setChosen(null)
    setHighlightedKey(undefined)
    setSearchFrom(null)
  }

  // Puts back the chips and text of the search, dropping the picked row
  const restoreSearch = () => {
    if (!searchFrom) return
    setChips(searchFrom.chips)
    setTyped(searchFrom.typed)
    setSearchFrom(null)
  }

  const handleTypedChange = (text) => {
    setTyped(text)
    setChosen(null)
    setSearchFrom(null)
  }

  const handleRemoveChip = (index) => {
    setChosen(null)
    // Removing the picked row's chip goes back to the search that found it
    if (searchFrom && index >= searchFrom.chips.length) {
      restoreSearch()
      return
    }
    setChips(chips.filter((_chip, i) => i !== index))
    setSearchFrom(null)
  }

  const handleTabChange = (key) => {
    setTab(key)
    setChosen(null)
    setHighlightedKey(undefined)
    // A new tab adds to the picked heading instead of replacing it
    setSearchFrom(null)
    focusInput()
  }

  const choose = (row) => {
    setHighlightedKey(rowKey(row))
    if (row.kind === "literal") {
      restoreSearch()
      setChosen({ kind: "literal" })
    } else if (row.kind === "hub") {
      setChosen(row)
    } else {
      // Keep searching from what produced these results, so another row can
      // replace this pick
      setSearchFrom({ chips: searchChips, typed: searchTyped })
      setTyped("")
      if (row.kind === "complex") {
        setChips(row.label.split("--").map((label) => ({ label })))
        setChosen(row)
      } else {
        setChips([
          ...searchChips,
          { label: row.label, uri: row.uri, kind: row.kind },
        ])
        setChosen(null)
      }
    }
    focusInput()
  }

  const handleNavigate = (delta) => {
    const row = nextRow(rows, highlightedKey, delta)
    if (row) setHighlightedKey(rowKey(row))
  }

  const handleChooseHighlighted = () => {
    if (highlighted) choose(highlighted)
  }

  // Returns true if anything was saved
  const save = () => {
    if (!selection) return false
    let key = valueKey
    if (hasSaved.current) {
      const newValue = newBlankLookupValue(
        property,
        propertyTemplate.defaultUri,
      )
      dispatch(addValue(newValue))
      key = newValue.key
    }
    hasSaved.current = true
    const lang = propertyTemplate.languageSuppressed ? null : defaultLang
    if (selection.kind === "literal") {
      dispatch(
        updateLiteralValue(key, selection.text, lang, "InputLiteralValue"),
      )
    } else {
      dispatch(
        updateURIValue(
          key,
          selection.uri,
          selection.label,
          lang,
          "InputURIValue",
        ),
      )
    }
    return true
  }

  const handleSave = () => {
    if (!save()) return
    if (!propertyTemplate.repeatable) {
      dispatch(hideModal())
      return
    }
    reset()
    focusInput()
  }

  const handleSaveAndClose = () => {
    if (save()) dispatch(hideModal())
  }

  const handleCancel = () => dispatch(hideModal())

  const header = (
    <div className="lcsh-tabs">
      <span className="lcsh-tabs-label" id={`${modalName}-tabs`}>
        Search in
      </span>
      <div role="tablist" aria-labelledby={`${modalName}-tabs`}>
        {TABS.map(({ key, label }) => (
          <button
            type="button"
            role="tab"
            key={key}
            aria-selected={tab === key}
            className={`btn btn-sm lcsh-tab${tab === key ? " btn-primary" : " btn-outline-primary"}`}
            onClick={() => handleTabChange(key)}
          >
            {tab === key && <span aria-hidden="true">✓ </span>}
            {label}
          </button>
        ))}
      </div>
    </div>
  )

  const body = (
    <>
      <LcshChipsInput
        chips={chips}
        typed={typed}
        onTypedChange={handleTypedChange}
        onRemoveChip={handleRemoveChip}
        onNavigate={handleNavigate}
        onChooseHighlighted={handleChooseHighlighted}
        activeDescendantId={
          highlighted ? optionId(listboxId, highlighted) : undefined
        }
        listboxId={listboxId}
        expanded={rows.length > 0}
        inputRef={inputRef}
      />
      <div className="lcsh-actions">
        <button type="button" className="btn btn-link" onClick={handleCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!selection}
          onClick={handleSave}
        >
          Save
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!selection}
          onClick={handleSaveAndClose}
        >
          Save and close window
        </button>
        {startsWithSubdivision(chips) && (
          <span className="form-text mt-0">
            A subdivision can&apos;t start a heading. Add a main heading first,
            or remove it.
          </span>
        )}
      </div>
      <div className="lcsh-modal-body">
        <LcshResults
          tab={tab}
          groups={groups}
          nameFilter={nameFilter}
          onNameFilterChange={setNameFilter}
          highlightedKey={highlightedKey}
          onChoose={choose}
          selection={selection}
          literalText={literalText}
          listboxId={listboxId}
          isLoading={isLoading}
        />
        <div className="lcsh-details-col">
          <LcshDetailsPanel
            hit={highlighted?.kind === "literal" ? undefined : highlighted}
          />
        </div>
      </div>
    </>
  )

  return (
    <ModalWrapper
      modalName={modalName}
      header={header}
      body={body}
      size="lg"
      className="lcsh-modal"
      ariaLabel="Search LCSH"
      initialInputRef={inputRef}
    />
  )
}

LcshLookupModalContent.propTypes = {
  property: PropTypes.object.isRequired,
  propertyTemplate: PropTypes.object.isRequired,
  valueKey: PropTypes.string,
  initialText: PropTypes.string,
  defaultLang: PropTypes.string,
}

// Mounts the content only while shown, so each opening starts fresh from
// initialText and in-flight searches are dropped on close. A modal pushed on
// top also unmounts the content, resetting chips, typed text and hasSaved.
const LcshLookupModal = (props) => {
  const show = useSelector((state) =>
    isCurrentModal(state, lcshModalName(props.property.key)),
  )
  if (!show) return null
  return <LcshLookupModalContent {...props} />
}

LcshLookupModal.propTypes = LcshLookupModalContent.propTypes

export default LcshLookupModal
