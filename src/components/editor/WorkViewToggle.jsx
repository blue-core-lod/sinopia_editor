// Copyright 2026 Stanford University see LICENSE for license

import React, { useState } from "react"
import PropTypes from "prop-types"
import { useDispatch, useSelector } from "react-redux"
import { Check } from "react-bootstrap-icons"
import { selectSubjectTemplateForSubject } from "selectors/templates"
import { selectSideBySideInstanceKey } from "selectors/resources"
import { selectInstanceUris } from "selectors/relationships"
import { hideSideBySide, setCurrentResource } from "actions/resources"
import { showInstanceBesideWork } from "actionCreators/sideBySide"
import { kindForSubjectTemplate } from "utilities/resourceKind"
import useAlerts from "hooks/useAlerts"
import { useKeycloak } from "KeycloakContext"

const Option = ({ isActive, children, ...props }) => (
  <button
    type="button"
    className={`work-view-option${isActive ? " active" : ""}`}
    aria-pressed={isActive}
    {...props}
  >
    {isActive && <Check aria-hidden="true" />} {children}
  </button>
)

Option.propTypes = {
  isActive: PropTypes.bool.isRequired,
  children: PropTypes.node.isRequired,
}

// Switches between a work alone and the work beside its primary instance. On
// the instance's side (pairedWorkKey set), "Instance" opens the instance alone.
const WorkViewToggle = ({ resourceKey, pairedWorkKey }) => {
  const dispatch = useDispatch()
  const errorKey = useAlerts()
  const { keycloak } = useKeycloak()
  const [isLoading, setLoading] = useState(false)
  const workKey = pairedWorkKey || resourceKey
  const kind = useSelector((state) =>
    kindForSubjectTemplate(selectSubjectTemplateForSubject(state, resourceKey)),
  )
  const isSideBySide = useSelector(
    (state) => !!selectSideBySideInstanceKey(state, workKey),
  )
  const hasInstances = useSelector(
    (state) => selectInstanceUris(state, workKey).length > 0,
  )

  if (pairedWorkKey) {
    return (
      <div className="work-view-toggle" role="group" aria-label="Instance view">
        <Option
          isActive={false}
          onClick={() => {
            dispatch(hideSideBySide(workKey))
            dispatch(setCurrentResource(resourceKey))
          }}
        >
          Instance
        </Option>
        <Option isActive={true}>Work and Instance</Option>
      </div>
    )
  }

  if (kind !== "work") return null

  const handleShowInstance = () => {
    if (isSideBySide || isLoading) return
    setLoading(true)
    dispatch(showInstanceBesideWork(resourceKey, errorKey, keycloak)).finally(
      () => setLoading(false),
    )
  }

  return (
    <div className="work-view-toggle" role="group" aria-label="Work view">
      <Option
        isActive={!isSideBySide}
        onClick={() => dispatch(hideSideBySide(resourceKey))}
      >
        Work
      </Option>
      <Option
        isActive={isSideBySide}
        onClick={handleShowInstance}
        disabled={!hasInstances}
        title={hasInstances ? undefined : "This work has no instances"}
        aria-busy={isLoading || undefined}
      >
        Work and Instance
      </Option>
    </div>
  )
}

WorkViewToggle.propTypes = {
  resourceKey: PropTypes.string.isRequired,
  // The work this instance is shown beside
  pairedWorkKey: PropTypes.string,
}

export default WorkViewToggle
