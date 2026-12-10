// Copyright 2026 Stanford University see LICENSE for license

import React from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faTrashAlt } from "@fortawesome/free-solid-svg-icons"
import { Trash3 } from "react-bootstrap-icons"
import { useIsTemplate } from "./TemplateContext"

// Templates use the redesigned outline trash can; other resources keep theirs
const TrashIcon = () =>
  useIsTemplate() ? (
    <Trash3 className="trash-icon" aria-hidden="true" />
  ) : (
    <FontAwesomeIcon className="trash-icon" icon={faTrashAlt} />
  )

export default TrashIcon
