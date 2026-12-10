// Copyright 2019 Stanford University see LICENSE for license

import React from "react"
import PropTypes from "prop-types"
import PanelProperty from "./PanelProperty"
import LeftNav from "../leftNav/LeftNav"
import ResourceClass from "./ResourceClass"

// Top-level resource. showNav is false when the left navigation is collapsed
// (beside another resource).
const PanelResource = ({ resource, readOnly = false, showNav = true }) => {
  const hasNav = !readOnly && showNav
  const resourceDivClass = hasNav ? "col-md-7 col-lg-8 col-xl-9" : "col-md-12"
  const isTemplate = resource.subjectTemplateKey === "sinopia:template:resource"

  return (
    <div className="row">
      {hasNav && <LeftNav resource={resource} />}
      <div className={resourceDivClass}>
        <form>
          <div className="row">
            <div className="col">
              <ResourceClass readOnly={readOnly} resource={resource} />
            </div>
          </div>
          {resource.propertyKeys.map((propertyKey, index) => (
            <PanelProperty
              propertyKey={propertyKey}
              isTemplate={isTemplate}
              key={propertyKey}
              float={index}
              position={index + 1}
              propertyCount={resource.propertyKeys.length}
              id={propertyKey}
              readOnly={readOnly}
            />
          ))}
        </form>
      </div>
    </div>
  )
}

PanelResource.propTypes = {
  resource: PropTypes.object.isRequired,
  readOnly: PropTypes.bool,
  showNav: PropTypes.bool,
}

export default PanelResource
