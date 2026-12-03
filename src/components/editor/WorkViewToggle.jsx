// Copyright 2026 Stanford University see LICENSE for license

import React, { useState } from "react"
import PropTypes from "prop-types"
import { useDispatch, useSelector } from "react-redux"
import { Check } from "react-bootstrap-icons"
import { selectSubjectTemplateForSubject } from "selectors/templates"
import { selectSideBySideInstanceKey } from "selectors/resources"
import { selectInstanceUris, selectWorkUris } from "selectors/relationships"
import { hideSideBySide, setCurrentResource } from "actions/resources"
import {
  showInstanceBesideWork,
  showWorkBesideInstance,
} from "actionCreators/sideBySide"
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

// Switches between a work alone and the work beside its primary instance, or
// between an instance alone and the instance beside its work. Beside its work
// (pairedWorkKey set), "Instance" opens the instance alone.
const WorkViewToggle = ({ resourceKey, pairedWorkKey }) => {
  const dispatch = useDispatch()
  const errorKey = useAlerts()
  const { keycloak } = useKeycloak()
  const [isLoading, setLoading] = useState(false)
  const kind = useSelector((state) =>
    kindForSubjectTemplate(selectSubjectTemplateForSubject(state, resourceKey)),
  )
  const isSideBySide = useSelector(
    (state) => !!selectSideBySideInstanceKey(state, resourceKey),
  )
  const hasInstances = useSelector(
    (state) => selectInstanceUris(state, resourceKey).length > 0,
  )
  const hasWork = useSelector(
    (state) => selectWorkUris(state, resourceKey).length > 0,
  )

  const showSideBySide = (thunk) => {
    if (isLoading) return
    setLoading(true)
    dispatch(thunk(resourceKey, errorKey, keycloak)).finally(() =>
      setLoading(false),
    )
  }

  if (pairedWorkKey) {
    return (
      <div className="work-view-toggle" role="group" aria-label="Instance view">
        <Option
          isActive={false}
          onClick={() => {
            dispatch(hideSideBySide(pairedWorkKey))
            dispatch(setCurrentResource(resourceKey))
          }}
        >
          Instance
        </Option>
        <Option isActive={true}>Work and Instance</Option>
      </div>
    )
  }

  if (kind === "instance") {
    return (
      <div className="work-view-toggle" role="group" aria-label="Instance view">
        <Option isActive={true}>Instance</Option>
        <Option
          isActive={false}
          onClick={() => showSideBySide(showWorkBesideInstance)}
          disabled={!hasWork}
          title={hasWork ? undefined : "This instance has no work"}
          aria-busy={isLoading || undefined}
        >
          Work and Instance
        </Option>
      </div>
    )
  }

  if (kind !== "work") return null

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
        onClick={() => {
          if (!isSideBySide) showSideBySide(showInstanceBesideWork)
        }}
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
