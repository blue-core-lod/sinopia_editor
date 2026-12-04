import React from "react"
import PropTypes from "prop-types"

const LcshChipsInput = ({
  chips,
  typed,
  onTypedChange,
  onRemoveChip,
  inputRef,
  onNavigate,
  onChooseHighlighted,
  activeDescendantId,
  listboxId,
  expanded,
}) => {
  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!onNavigate) return
      event.preventDefault()
      onNavigate(event.key === "ArrowDown" ? 1 : -1)
    } else if (event.key === "Enter") {
      if (!onChooseHighlighted) return
      event.preventDefault()
      onChooseHighlighted()
    } else if (event.key === "Backspace" && typed === "" && chips.length > 0) {
      onRemoveChip(chips.length - 1)
    }
  }

  return (
    <div className="lcsh-chips-input">
      {chips.map((chip, index) => (
        <span className="lcsh-chip" key={`${chip.label}-${index}`}>
          {chip.label}
          <button
            type="button"
            className="lcsh-chip-remove"
            aria-label={`Remove ${chip.label}`}
            onClick={() => onRemoveChip(index)}
          >
            ×
          </button>
        </span>
      ))}
      <input
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={Boolean(expanded)}
        aria-controls={listboxId}
        aria-activedescendant={activeDescendantId || undefined}
        className="lcsh-chips-text"
        aria-label="Search LCSH"
        ref={inputRef}
        value={typed}
        onChange={(event) => onTypedChange(event.target.value)}
        onKeyDown={handleKeyDown}
      />
    </div>
  )
}

LcshChipsInput.propTypes = {
  chips: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      uri: PropTypes.string,
      kind: PropTypes.string,
    }),
  ).isRequired,
  typed: PropTypes.string.isRequired,
  onTypedChange: PropTypes.func.isRequired,
  onRemoveChip: PropTypes.func.isRequired,
  onNavigate: PropTypes.func,
  onChooseHighlighted: PropTypes.func,
  activeDescendantId: PropTypes.string,
  listboxId: PropTypes.string,
  expanded: PropTypes.bool,
  inputRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
}

export default LcshChipsInput
