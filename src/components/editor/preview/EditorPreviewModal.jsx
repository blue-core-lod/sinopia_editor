// Copyright 2019 Stanford University see LICENSE for license

import React from "react"
import PropTypes from "prop-types"
import { useSelector } from "react-redux"
import { isCurrentModal } from "selectors/modals"
import ModalWrapper from "../../ModalWrapper"
import SaveAndPublishButton from "../actions/SaveAndPublishButton"
import ResourceDisplay from "./ResourceDisplay"

// Keyed by resource, as two resources can be shown side by side
export const previewModalName = (resourceKey) => `RDFModal-${resourceKey}`

const EditorPreviewModal = ({ resourceKey }) => {
  const modalName = previewModalName(resourceKey)
  const show = useSelector((state) => isCurrentModal(state, modalName))

  const header = <h4 className="modal-title">Preview</h4>

  const body = show ? (
    <ResourceDisplay
      resourceKey={resourceKey}
      defaultFormat="table"
      displayRelationships={false}
    />
  ) : null

  const footer = (
    <SaveAndPublishButton class="modal-save" resourceKey={resourceKey} />
  )

  return (
    <ModalWrapper
      modalName={modalName}
      header={header}
      body={body}
      footer={footer}
      data-testid="rdf-modal"
      ariaLabel="Preview"
      size="lg"
    />
  )
}

EditorPreviewModal.propTypes = {
  resourceKey: PropTypes.string.isRequired,
}

export default EditorPreviewModal
