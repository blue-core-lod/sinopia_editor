// Copyright 2019 Stanford University see LICENSE for license

import React, { useState } from "react"
import { useSelector, useDispatch, shallowEqual } from "react-redux"
import PropTypes from "prop-types"
import Config from "Config"
import {
  saveNewResource,
  saveResource as saveResourceAction,
} from "actionCreators/resources"
import { checkTemplateChange } from "actionCreators/templateUsage"
import {
  resourceHasChangesSinceLastSave,
  selectPickSubject,
  selectCurrentResourceKey,
  selectTemplateUsage,
} from "selectors/resources"
import { selectSubjectTemplateForSubject } from "selectors/templates"
import { kindForSubjectTemplate } from "utilities/resourceKind"
import {
  displayResourceValidations,
  hasValidationErrors as hasValidationErrorsSelector,
} from "selectors/errors"
import { showModal as showModalAction } from "actions/modals"
import {
  showValidationErrors as showValidationErrorsAction,
  hideValidationErrors as hideValidationErrorsAction,
} from "actions/errors"
import { useKeycloak } from "../../../KeycloakContext"

import useAlerts from "hooks/useAlerts"

const SaveAndPublishButton = (props) => {
  const dispatch = useDispatch()
  const errorKey = useAlerts()
  const { keycloak } = useKeycloak()

  const currentResourceKey = useSelector((state) =>
    selectCurrentResourceKey(state),
  )
  const resourceKey = props.resourceKey || currentResourceKey
  // selectPickSubject and shallowEqual prevents rerender from unrelated changed.
  const resource = useSelector(
    (state) =>
      selectPickSubject(state, resourceKey, ["group", "editGroups", "uri"]),
    shallowEqual,
  )
  const resourceHasChanged = useSelector((state) =>
    resourceHasChangesSinceLastSave(state, resourceKey),
  )
  const hasValidationErrors = useSelector((state) =>
    hasValidationErrorsSelector(state, resourceKey),
  )
  const validationErrorsAreShowing = useSelector((state) =>
    displayResourceValidations(state, resourceKey),
  )
  // Only template resources have usage, so only they are checked before saving.
  const templateUsage = useSelector((state) =>
    selectTemplateUsage(state, resourceKey),
  )
  const isTemplate = useSelector(
    (state) =>
      kindForSubjectTemplate(
        selectSubjectTemplateForSubject(state, resourceKey),
      ) === "template",
  )
  const [isChecking, setChecking] = useState(false)

  const isSaved = !!resource.uri
  const isDisabled =
    isChecking ||
    !resourceHasChanged ||
    (validationErrorsAreShowing && hasValidationErrors)

  const formIsValid = () => {
    if (hasValidationErrors) {
      dispatch(showValidationErrorsAction(resourceKey))
      return false
    }
    dispatch(hideValidationErrorsAction(resourceKey))
    return true
  }

  const handleClick = (event) => {
    event.preventDefault()
    if (formIsValid()) {
      const save = () =>
        dispatch(
          saveResourceAction(
            resourceKey,
            resource.group,
            resource.editGroups,
            errorKey,
            keycloak,
          ),
        )
      if (isSaved && templateUsage?.instance_count && !templateUsage.copied) {
        // Warning 2 of #209. A check that fails resolves null and saves.
        setChecking(true)
        dispatch(checkTemplateChange(resourceKey, keycloak)).then((result) => {
          setChecking(false)
          if (result?.requires_new_version) {
            dispatch(showModalAction("TemplateVersionWarningModal"))
          } else {
            save()
          }
        })
      } else if (isSaved) {
        save()
      } else {
        // Everything is owned by Blue Core, so there is no group to choose.
        dispatch(
          saveNewResource(
            resourceKey,
            Config.defaultGroup,
            [Config.defaultGroup],
            errorKey,
            keycloak,
          ),
        )
      }
    }
  }

  return (
    <button
      className={`btn btn-primary ${props.class}`}
      onClick={handleClick}
      disabled={isDisabled}
    >
      {isTemplate ? "Save resource template" : "Save resource"}
    </button>
  )
}

SaveAndPublishButton.propTypes = {
  class: PropTypes.string,
  // Defaults to the current resource
  resourceKey: PropTypes.string,
}

export default SaveAndPublishButton
