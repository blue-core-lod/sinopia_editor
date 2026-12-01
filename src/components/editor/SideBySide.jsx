// Copyright 2026 Stanford University see LICENSE for license

import React from "react"
import PropTypes from "prop-types"
import { useSelector } from "react-redux"
import ResourceComponent from "./ResourceComponent"
import ErrorMessages from "./ErrorMessages"
import AlertsContextProvider from "components/alerts/AlertsContextProvider"
import ContextAlert from "components/alerts/ContextAlert"
import ContextSuccess from "components/alerts/ContextSuccess"
import {
  displayResourceValidations,
  hasValidationErrors as hasValidationErrorsSelector,
} from "selectors/errors"
import { resourceEditErrorKey } from "utilities/errorKeyFactory"

// A work and its instance side by side (Figma: BLUE-CORE, work instance side
// by side). The work's alerts are shown above both, as for a single resource;
// the instance's are shown in its pane.
const SideBySide = ({ workKey, instanceKey }) => {
  const displayErrors = useSelector((state) =>
    displayResourceValidations(state, instanceKey),
  )
  const hasValidationErrors = useSelector((state) =>
    hasValidationErrorsSelector(state, instanceKey),
  )

  return (
    <div className="side-by-side">
      <ResourceComponent resourceKey={workKey} isSideBySide={true} />
      <AlertsContextProvider value={resourceEditErrorKey(instanceKey)}>
        <div className="side-by-side-instance">
          <ContextAlert />
          <ContextSuccess />
          {displayErrors && hasValidationErrors && (
            <ErrorMessages resourceKey={instanceKey} />
          )}
          <ResourceComponent
            resourceKey={instanceKey}
            isSideBySide={true}
            pairedWorkKey={workKey}
          />
        </div>
      </AlertsContextProvider>
    </div>
  )
}

SideBySide.propTypes = {
  workKey: PropTypes.string.isRequired,
  instanceKey: PropTypes.string.isRequired,
}

export default SideBySide
