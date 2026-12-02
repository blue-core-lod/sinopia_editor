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
import { headingText, selectionFor } from "utilities/lcshSelection"
import { otherAuthorities } from "utilities/lcshLookup"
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
  onSearchOtherAuthorities,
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

  const chipLabels = chips.map((chip) => chip.label)
  const { groups, isLoading } = useLcshTypeahead({
    tab,
    typed,
    chips: chipLabels,
    nameFilter,
  })

  const literalText = headingText(chipLabels, typed)
  const rows = resultRows(tab, groups, literalText)
  const hits = rows.filter((row) => row.kind !== "literal")
  const selection = selectionFor({ chips, typed, hits, chosen })
  const highlighted = rows.find((row) => rowKey(row) === highlightedKey)
  const others = otherAuthorities(propertyTemplate.authorities)

  const focusInput = () => inputRef.current?.focus()

  const reset = () => {
    setChips([])
    setTyped("")
    setChosen(null)
    setHighlightedKey(undefined)
  }

  const handleTypedChange = (text) => {
    setTyped(text)
    setChosen(null)
  }

  const handleRemoveChip = (index) => {
    setChips(chips.filter((_chip, i) => i !== index))
    setChosen(null)
  }

  const handleTabChange = (key) => {
    setTab(key)
    setChosen(null)
    setHighlightedKey(undefined)
    focusInput()
  }

  const choose = (row) => {
    setHighlightedKey(rowKey(row))
    if (row.kind === "literal") {
      setChosen({ kind: "literal" })
    } else if (row.kind === "complex") {
      setChips(row.label.split("--").map((label) => ({ label })))
      setTyped("")
      setChosen(row)
    } else if (row.kind === "hub") {
      setChosen(row)
    } else {
      setChips([...chips, { label: row.label, uri: row.uri, kind: row.kind }])
      setTyped("")
      setChosen(null)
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

  const handleSearchOtherAuthorities = () => {
    dispatch(hideModal())
    onSearchOtherAuthorities(literalText)
  }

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
        {others.length > 0 && (
          <button
            type="button"
            className="btn btn-link lcsh-other-authorities"
            onClick={handleSearchOtherAuthorities}
          >
            Search other authorities
          </button>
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
  onSearchOtherAuthorities: PropTypes.func.isRequired,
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
