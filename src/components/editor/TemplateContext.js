// Copyright 2026 Stanford University see LICENSE for license

import React, { useContext } from "react"

// True inside a resource template's form, whose controls have their own look
// (Figma: BLUE-CORE, resource template editor)
export const TemplateContext = React.createContext(false)

export const useIsTemplate = () => useContext(TemplateContext)
