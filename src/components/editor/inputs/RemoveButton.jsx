import React from "react"
import PropTypes from "prop-types"
import TrashIcon from "../TrashIcon"

const RemoveButton = ({ content, handleClick }) => (
  <button
    type="button"
    className="btn btn-sm"
    aria-label={`Remove ${content}`}
    data-testid={`Remove ${content}`}
    onClick={handleClick}
  >
    <TrashIcon />
  </button>
)

RemoveButton.propTypes = {
  content: PropTypes.string.isRequired,
  handleClick: PropTypes.func.isRequired,
}

export default RemoveButton
