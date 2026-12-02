import React, { useRef, useEffect, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import PropTypes from "prop-types"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faSearch } from "@fortawesome/free-solid-svg-icons"
import {
  updateLiteralValue,
  updateURIValue,
  removeValue,
  addValue,
} from "actions/resources"
import { newLiteralValue } from "utilities/valueFactory"
import DiacriticsSelection from "components/editor/diacritics/DiacriticsSelection"
import ScriptShifterSelection from "components/editor/diacritics/ScriptShifterSelection"
import useDiacritics from "hooks/useDiacritics"
import DiacriticsButton from "./DiacriticsButton"
import Lookup from "./Lookup"
import ResourceList from "../property/ResourceList"
import RemoveButton from "./RemoveButton"
import ValuePropertyURI from "../property/ValuePropertyURI"
import { selectDefaultLang } from "selectors/languages"
import { chooseLang } from "utilities/Language"
import _ from "lodash"

const InputLookupValue = ({
  value,
  propertyTemplate,
  displayValidations,
  shouldFocus,
  onOpenLcsh,
  otherAuthoritiesSearch,
  onOtherAuthoritiesSearchShown,
}) => {
  const dispatch = useDispatch()
  const inputRef = useRef(null)
  const defaultLang = useSelector((state) =>
    selectDefaultLang(state, value.rootSubjectKey),
  )
  const [focusHasBeenSet, setFocusHasBeenSet] = useState(false)
  const [showLookup, setShowLookup] = useState(false)
  // currentContent is what appears in the input. Query is sent to Lookup.
  const [query, setQuery] = useState("")
  // Authorities for the inline Lookup; undefined means the template's
  const [lookupAuthorities, setLookupAuthorities] = useState(undefined)
  const [showScriptShifter, setShowScriptShifter] = useState(false)
  const [scriptShifterError, setScriptShifterError] = useState(null)
  const id = `inputlookup-${value.key}`
  const diacriticsId = `diacritics-${value.key}`
  const diacriticsBtnId = `diacritics-btn-${value.key}`
  const scriptShifterId = `script-shifter-${value.key}`
  const {
    showDiacritics,
    toggleDiacritics,
    closeDiacritics,
    handleBlurDiacritics,
    currentContent,
    handleChangeDiacritics,
    handleKeyDownDiacritics,
    handleAddCharacter,
    handleClickDiacritics,
  } = useDiacritics(inputRef, id, diacriticsId, diacriticsBtnId, "")

  useEffect(() => {
    if (value.literal === "" && !focusHasBeenSet && shouldFocus) {
      inputRef.current.focus()
      setFocusHasBeenSet(true)
    }
  }, [focusHasBeenSet, shouldFocus, value.literal])

  // "Search other authorities" in the LCSH modal shows the inline Lookup
  useEffect(() => {
    if (!otherAuthoritiesSearch) return
    setLookupAuthorities(otherAuthoritiesSearch.authorityConfigs)
    setQuery(otherAuthoritiesSearch.text)
    setShowLookup(true)
    // So that a remount can't reopen it
    if (onOtherAuthoritiesSearchShown) onOtherAuthoritiesSearchShown()
  }, [otherAuthoritiesSearch, onOtherAuthoritiesSearchShown])

  const handleDiacriticsClick = (event) => {
    setShowScriptShifter(false)
    toggleDiacritics(event)
  }

  const handleOpenScriptShifter = () => {
    closeDiacritics()
    setShowScriptShifter(true)
  }

  const handleCloseScriptShifter = () => {
    setShowScriptShifter(false)
    setScriptShifterError(null)
    inputRef.current.focus()
  }

  const handleTranslate = (translatedText, marcCode) => {
    dispatch(
      addValue(
        newLiteralValue(
          value.property,
          value.propertyUri,
          translatedText,
          marcCode,
        ),
        value.key,
      ),
    )
  }

  const handleRemoveClick = (event) => {
    dispatch(removeValue(value.key))
    event.preventDefault()
  }

  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      lookup()
      event.preventDefault()
    }
    // Handle any position changing
    handleKeyDownDiacritics(event)
  }

  const handleLookupClick = (event) => {
    lookup()
    event.preventDefault()
  }

  const hideLookup = (event) => {
    if (event) event.preventDefault()
    setShowLookup(false)
  }

  const handleOwnUriClick = (event) => {
    hideLookup()
    closeDiacritics()
    dispatch(
      updateURIValue(
        value.key,
        null,
        null,
        chooseLang(propertyTemplate.languageSuppressed, defaultLang),
        "InputURIValue",
      ),
    )
    event.preventDefault()
  }

  const lookup = () => {
    closeDiacritics()
    if (onOpenLcsh) {
      setShowLookup(false)
      onOpenLcsh(value.key, currentContent)
      return
    }
    setShowLookup(true)
    setQuery(currentContent)
  }

  // These are passed down to Lookup components.
  const handleUpdateURI = (uri, label, lang) => {
    hideLookup()
    closeDiacritics()
    dispatch(updateURIValue(value.key, uri, label, lang, "InputURIValue"))
  }

  const handleUpdateLiteral = (literal) => {
    hideLookup()
    closeDiacritics()
    dispatch(
      updateLiteralValue(
        value.key,
        literal,
        propertyTemplate.languageSuppressed ? null : defaultLang,
        "InputLiteralValue",
      ),
    )
  }

  const authorityLabels = propertyTemplate.authorities.map(
    (authority) => authority.label,
  )

  const controlClasses = ["form-control"]
  if (displayValidations && !_.isEmpty(value.errors))
    controlClasses.push("is-invalid")

  return (
    <React.Fragment>
      <ValuePropertyURI propertyTemplate={propertyTemplate} value={value} />
      <div className="row my-2">
        <div className="col">
          <div className="form-label text-end">
            <button
              type="button"
              className="btn btn-link py-0 pe-0"
              onClick={handleOwnUriClick}
            >
              Enter your own URI and label
            </button>
          </div>
          <div className="input-group">
            <input
              type="text"
              className={controlClasses.join(" ")}
              placeholder={`Enter lookup query for ${propertyTemplate.label}`}
              aria-label={`Enter lookup query for ${propertyTemplate.label}`}
              onChange={handleChangeDiacritics}
              onKeyDown={handleKeyDown}
              onBlur={handleBlurDiacritics}
              onClick={handleClickDiacritics}
              value={currentContent}
              ref={inputRef}
              id={id}
            />
            <button
              className="btn btn-outline-secondary"
              type="button"
              onClick={handleLookupClick}
              aria-label={`Submit lookup`}
              data-testid={`Submit lookup`}
            >
              <FontAwesomeIcon icon={faSearch} />
            </button>
            <div className="invalid-feedback">{value.errors.join(", ")}</div>
          </div>
        </div>
        <div className="col-md-auto d-flex align-items-end">
          <DiacriticsButton
            id={diacriticsBtnId}
            content={currentContent}
            handleClick={handleDiacriticsClick}
            handleBlur={handleBlurDiacritics}
            onScriptShifter={handleOpenScriptShifter}
          />
        </div>
        <div className="col-sm-1 d-flex align-items-end">
          <RemoveButton
            content={currentContent}
            handleClick={handleRemoveClick}
          />
        </div>
      </div>
      <div className="row">
        <div className="col">
          <div className="form-text mt-0 mb-2">
            Lookup with: {authorityLabels.join(", ")}
          </div>
        </div>
      </div>
      {scriptShifterError && (
        <div className="row my-1">
          <div className="col">
            <div className="alert alert-danger" role="alert">
              {scriptShifterError}
            </div>
          </div>
        </div>
      )}
      <div className="row">
        <DiacriticsSelection
          id={diacriticsId}
          handleAddCharacter={handleAddCharacter}
          closeDiacritics={closeDiacritics}
          showDiacritics={showDiacritics}
        />
        <ScriptShifterSelection
          id={scriptShifterId}
          show={showScriptShifter}
          text={currentContent}
          onTranslate={handleTranslate}
          close={handleCloseScriptShifter}
          onError={setScriptShifterError}
        />
      </div>
      <ResourceList property={value.property} />
      <div className="row">
        <Lookup
          property={value.property}
          propertyTemplate={propertyTemplate}
          show={showLookup}
          hideLookup={hideLookup}
          handleUpdateLiteral={handleUpdateLiteral}
          handleUpdateURI={handleUpdateURI}
          query={query}
          authorityConfigs={lookupAuthorities}
        />
      </div>
    </React.Fragment>
  )
}

InputLookupValue.propTypes = {
  value: PropTypes.object.isRequired,
  propertyTemplate: PropTypes.object.isRequired,
  displayValidations: PropTypes.bool.isRequired,
  shouldFocus: PropTypes.bool.isRequired,
  // When set, Enter and the search button open the LCSH modal instead
  onOpenLcsh: PropTypes.func,
  // { text, authorityConfigs }; a new object shows the inline Lookup
  otherAuthoritiesSearch: PropTypes.object,
  // Called once otherAuthoritiesSearch has been applied
  onOtherAuthoritiesSearchShown: PropTypes.func,
}

export default InputLookupValue
