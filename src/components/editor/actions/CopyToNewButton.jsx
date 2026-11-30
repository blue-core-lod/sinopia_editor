// Copyright 2019 Stanford University see LICENSE for license

import React from "react"
import { useDispatch, useSelector } from "react-redux"
import PropTypes from "prop-types"
import { showCopyNewMessage } from "actions/messages"
import { Copy } from "react-bootstrap-icons"
import {
  selectCurrentResourceKey,
  selectNormSubject,
} from "selectors/resources"
import { newResourceCopy } from "actionCreators/resources"

const CopyToNewButton = (props) => {
  const dispatch = useDispatch()
  const currentResourceKey = useSelector((state) =>
    selectCurrentResourceKey(state),
  )
  const resourceKey = props.resourceKey || currentResourceKey
  const resource = useSelector((state) => selectNormSubject(state, resourceKey))

  const handleClick = () => {
    dispatch(newResourceCopy(resource.key))
    dispatch(showCopyNewMessage(resource.uri))
  }

  return (
    <button
      type="button"
      className="btn btn-link"
      id={props.id}
      disabled={!resource.uri}
      onClick={handleClick}
      title="Copy"
      data-testid="Copy this resource to a new resource"
      aria-label="Copy this resource to a new resource"
    >
      <Copy aria-hidden="true" />
    </button>
  )
}

CopyToNewButton.propTypes = {
  copyResourceToEditor: PropTypes.func,
  id: PropTypes.string,
  // Defaults to the current resource
  resourceKey: PropTypes.string,
}

export default CopyToNewButton
