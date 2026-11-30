// Copyright 2019 Stanford University see LICENSE for license

import React, { useEffect } from "react"
import PropTypes from "prop-types"
import { useDispatch, useSelector } from "react-redux"
import ResourceComponent from "./ResourceComponent"
import Header from "../Header"
import EditorActions from "./EditorActions"
import ErrorMessages from "./ErrorMessages"
import ContextSuccess from "components/alerts/ContextSuccess"
import RecentlyOpened from "./RecentlyOpened"
import SideBySide from "./SideBySide"
import {
  displayResourceValidations,
  hasValidationErrors as hasValidationErrorsSelector,
} from "selectors/errors"
import {
  selectCurrentResourceKey,
  selectResourceId,
  selectSideBySideInstanceKey,
} from "selectors/resources"
import { useNavigate, useMatch } from "react-router-dom"
// Previews a related resource or a template from the recently opened row
import PreviewModal from "./preview/PreviewModal"
import { selectSubjectTemplateForSubject } from "selectors/templates"
import AlertsContextProvider from "components/alerts/AlertsContextProvider"
import ContextAlert from "components/alerts/ContextAlert"
import { resourceEditErrorKey } from "utilities/errorKeyFactory"
import InputLang from "./inputs/InputLang"
import MarcModal from "./actions/MarcModal"
import TemplateVersionWarningModal from "./actions/TemplateVersionWarningModal"
import ResourceTemplateChoiceModal from "components/ResourceTemplateChoiceModal"
import { completeResourceLoadingWithTemplate } from "actionCreators/resources"

const Editor = (props) => {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const editorTemplateMatch = useMatch("/editor/:templateId")
  const editorResourceMatch = useMatch("/editor/resource/:collection/:id")

  const resourceKey = useSelector((state) => selectCurrentResourceKey(state))
  // Resource ID is extracted from the URI. Presence indicates the resource has been saved.
  const resourceId = useSelector((state) =>
    selectResourceId(state, resourceKey),
  )
  const subjectTemplate = useSelector((state) =>
    selectSubjectTemplateForSubject(state, resourceKey),
  )
  // id, not key: /editor/:templateId matches a single path segment and means
  // "create a new resource from this template", for which the latest version
  // is the right target. A version-pinned template keys on a URI, which the
  // route could not match.
  const subjectTemplateId = subjectTemplate?.id

  const instanceKey = useSelector((state) =>
    selectSideBySideInstanceKey(state, resourceKey),
  )

  const displayErrors = useSelector((state) =>
    displayResourceValidations(state, resourceKey),
  )
  const hasValidationErrors = useSelector((state) =>
    hasValidationErrorsSelector(state, resourceKey),
  )

  useEffect(() => {
    if (!resourceKey) return
    // If resource has been saved.
    if (resourceId) {
      if (
        !editorResourceMatch ||
        `${editorResourceMatch.params.collection}/${editorResourceMatch.params.id}` !==
          resourceId
      ) {
        navigate(`/editor/resource/${resourceId}`, { replace: true })
      }
    } else if (
      !editorTemplateMatch ||
      editorTemplateMatch.params.templateId !== subjectTemplateId
    ) {
      navigate(`/editor/${subjectTemplateId}`, { replace: true })
    }
  }, [
    resourceKey,
    editorTemplateMatch,
    editorResourceMatch,
    subjectTemplateId,
    resourceId,
    navigate,
  ])

  // A resource opened from the editor (e.g. an instance shown beside its work)
  // that names no template is finished loading once the user chooses one.
  const chooseResourceTemplate = (resourceTemplateId) =>
    dispatch(completeResourceLoadingWithTemplate(resourceTemplateId))

  if (!resourceKey) return <div id="editor">Loading ...</div>

  return (
    <AlertsContextProvider value={resourceEditErrorKey(resourceKey)}>
      <div id="editor">
        <Header triggerEditorMenu={props.triggerHandleOffsetMenu} />
        <PreviewModal />
        <ContextAlert />
        <ContextSuccess />
        {displayErrors && hasValidationErrors && (
          <ErrorMessages resourceKey={resourceKey} />
        )}
        <TemplateVersionWarningModal />
        <MarcModal />
        <ResourceTemplateChoiceModal choose={chooseResourceTemplate} />
        <InputLang />
        <RecentlyOpened />
        {instanceKey ? (
          // Each side has its own actions
          <SideBySide workKey={resourceKey} instanceKey={instanceKey} />
        ) : (
          <React.Fragment>
            <EditorActions />
            <ResourceComponent />
          </React.Fragment>
        )}
      </div>
    </AlertsContextProvider>
  )
}

Editor.propTypes = {
  triggerHandleOffsetMenu: PropTypes.func,
  isMenuOpened: PropTypes.bool,
}

export default Editor
