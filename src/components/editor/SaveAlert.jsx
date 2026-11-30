// Copyright 2019 Stanford University see LICENSE for license

import React from "react"
import PropTypes from "prop-types"
import { useSelector } from "react-redux"
import ExpiringMessage from "./ExpiringMessage"
import { selectCurrentResourceKey, selectLastSave } from "selectors/resources"

const SaveAlert = (props) => {
  const currentResourceKey = useSelector((state) =>
    selectCurrentResourceKey(state),
  )
  const resourceKey = props.resourceKey || currentResourceKey
  const lastSave = useSelector((state) => selectLastSave(state, resourceKey))

  return (
    <ExpiringMessage timestamp={lastSave} scroll={false}>
      Saved
    </ExpiringMessage>
  )
}

SaveAlert.propTypes = {
  // Defaults to the current resource
  resourceKey: PropTypes.string,
}

export default SaveAlert
