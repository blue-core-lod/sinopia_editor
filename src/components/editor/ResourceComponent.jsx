// Copyright 2019 Stanford University see LICENSE for license

import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { useSelector } from "react-redux"
import { List } from "react-bootstrap-icons"
import PanelResource from "./property/PanelResource"
import CopyToNewMessage from "./CopyToNewMessage"
import ResourceURIMessage from "./ResourceURIMessage"
import TemplateUsageMessage from "./TemplateUsageMessage"
import TemplateVersionMessage from "./TemplateVersionMessage"
import ResourceHeading from "./ResourceHeading"
import WorkViewToggle from "./WorkViewToggle"
import UnusedRDFToggle from "./UnusedRDFToggle"
import SaveAlert from "./SaveAlert"
import EditorPreviewModal from "./preview/EditorPreviewModal"
import {
  selectCurrentResourceKey,
  selectNormSubject,
} from "selectors/resources"
import { selectSubjectTemplateForSubject } from "selectors/templates"
import { kindForSubjectTemplate, kindLabels } from "utilities/resourceKind"
import UnusedRDFDisplay from "./UnusedRDFDisplay"
import { isInViewport } from "utilities/Utilities"
import CloseButton from "./actions/CloseButton"
import SaveAndPublishButton from "./actions/SaveAndPublishButton"
import MarcButton from "./actions/MarcButton"
import TransferButtons from "./actions/TransferButtons"
import TopButton from "./actions/TopButton"

/**
 * This is the root component of the editor on the resource edit page. It shows
 * the current resource, or, side by side, a work (the current resource) or the
 * instance beside it (pairedWorkKey set).
 */
const ResourceComponent = ({
  resourceKey: resourceKeyProp,
  isSideBySide = false,
  pairedWorkKey,
}) => {
  const currentResourceKey = useSelector((state) =>
    selectCurrentResourceKey(state),
  )
  const resourceKey = resourceKeyProp || currentResourceKey
  const resource = useSelector((state) => selectNormSubject(state, resourceKey))
  const kind = useSelector((state) =>
    kindForSubjectTemplate(selectSubjectTemplateForSubject(state, resourceKey)),
  )
  const [isHeaderInViewport, setHeaderInViewport] = useState(true)
  const [isUnusedRDFOpen, setUnusedRDFOpen] = useState(false)
  // Side by side, the left navigation is collapsed until opened
  const [isNavOpen, setNavOpen] = useState(!isSideBySide)

  // Each resource opens with its unused triples collapsed, and its navigation
  // as above
  useEffect(() => {
    setUnusedRDFOpen(false)
    setNavOpen(!isSideBySide)
  }, [resourceKey, isSideBySide])

  useEffect(() => {
    // Side by side, neither resource has the sticky header
    if (isSideBySide) return
    const onScroll = () => {
      const currentlyInViewport = isInViewport(
        document.querySelector("#sticky-beacon"),
      )
      if (isHeaderInViewport !== currentlyInViewport) {
        setHeaderInViewport(currentlyInViewport)
      }
    }
    window.addEventListener("scroll", onScroll)

    return () => window.removeEventListener("scroll", onScroll)
  }, [isHeaderInViewport, isSideBySide])

  if (!resource) {
    return null
  }

  const stickyClasses = ["sticky-resource-header"]
  if (isHeaderInViewport) stickyClasses.push("d-none")
  const label = resource.label || kindLabels[kind] || "Untitled"
  // Templates and side-by-side resources can hide the left navigation
  const hasNavToggle = isSideBySide || kind === "template"

  const header = (
    <section className="resource-header">
      <div className="resource-heading-row">
        {hasNavToggle && (
          <button
            type="button"
            className={`btn resource-nav-toggle resource-nav-toggle-${kind}`}
            aria-label="Navigation menu"
            title="Navigation menu"
            aria-expanded={isNavOpen}
            onClick={() => setNavOpen(!isNavOpen)}
          >
            <List aria-hidden="true" />
          </button>
        )}
        <ResourceHeading
          resource={resource}
          // The sticky header and feature tests find the main resource by id
          id={pairedWorkKey ? undefined : "resource-header"}
        />
        <WorkViewToggle
          resourceKey={resourceKey}
          pairedWorkKey={pairedWorkKey}
        />
        <div className="resource-heading-links">
          <UnusedRDFToggle
            resourceKey={resourceKey}
            isOpen={isUnusedRDFOpen}
            onToggle={() => setUnusedRDFOpen(!isUnusedRDFOpen)}
          />
          <ResourceURIMessage resourceKey={resourceKey} />
        </div>
      </div>
      {!pairedWorkKey && <CopyToNewMessage />}
      <TemplateUsageMessage resourceKey={resourceKey} />
      <TemplateVersionMessage resourceKey={resourceKey} />
      <SaveAlert resourceKey={resourceKey} />
    </section>
  )

  if (isSideBySide) {
    return (
      <section className="resource-pane" aria-label={label}>
        <EditorPreviewModal resourceKey={resourceKey} />
        {/* Sticky, so Top and Save stay in reach while the pane scrolls */}
        <div className="resource-pane-actions">
          <TopButton />
          <MarcButton resourceKey={resourceKey} />
          <TransferButtons resourceKey={resourceKey} />
          <CloseButton
            css={"editor-action-close"}
            label={"Cancel"}
            resourceKey={resourceKey}
          />
          <SaveAndPublishButton class="editor-save" resourceKey={resourceKey} />
        </div>
        {header}
        <UnusedRDFDisplay resourceKey={resourceKey} isOpen={isUnusedRDFOpen} />
        <PanelResource resource={resource} showNav={isNavOpen} />
      </section>
    )
  }

  return (
    <div id="resourceTemplate">
      <EditorPreviewModal resourceKey={resourceKey} />
      {header}
      <div id="sticky-beacon" />
      <section className={stickyClasses.join(" ")} id="sticky-resource-header">
        <div className="row">
          <div className="col-md-9">
            <ResourceHeading resource={resource} />
          </div>
          <div className="col-md-1">
            <TopButton />
          </div>
          <div className="col-md-2">
            <div className="d-flex justify-content-end">
              <CloseButton css={"editor-action-close"} label={"Cancel"} />
              <SaveAndPublishButton class="editor-save" />
            </div>
          </div>
        </div>
        <CopyToNewMessage />
        <div className="row">
          <div className="col">
            <ResourceURIMessage resourceKey={resourceKey} />
          </div>
        </div>
      </section>
      <UnusedRDFDisplay resourceKey={resourceKey} isOpen={isUnusedRDFOpen} />
      <PanelResource resource={resource} showNav={isNavOpen} />
    </div>
  )
}

ResourceComponent.propTypes = {
  // Defaults to the current resource
  resourceKey: PropTypes.string,
  isSideBySide: PropTypes.bool,
  // The work this instance is shown beside
  pairedWorkKey: PropTypes.string,
}

export default ResourceComponent
