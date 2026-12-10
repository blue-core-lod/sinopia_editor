import React from "react"
import { createStore, renderComponent } from "testUtils"
import { fireEvent, screen } from "@testing-library/react"
import { createState } from "stateUtils"
import PanelProperty from "components/editor/property/PanelProperty"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

const renderPanelProperty = (props = {}) => {
  const store = createStore(createState({ hasResourceWithLiteral: true }))
  renderComponent(
    <PanelProperty propertyKey="JQEtq-vmq8" readOnly={false} {...props} />,
    store,
  )
}

describe("<PanelProperty />", () => {
  describe("in a resource template", () => {
    it("collapses and expands the section from its caret", () => {
      renderPanelProperty({ isTemplate: true, position: 1, propertyCount: 1 })

      const caret = screen.getByTestId("Hide Abbreviated Title")
      expect(caret).toHaveAttribute("aria-expanded", "true")
      expect(screen.getByPlaceholderText("Abbreviated Title")).toBeVisible()

      fireEvent.click(caret)
      const collapsedCaret = screen.getByTestId("Show Abbreviated Title")
      expect(collapsedCaret).toHaveAttribute("aria-expanded", "false")
      expect(
        screen.queryByPlaceholderText("Abbreviated Title"),
      ).not.toBeInTheDocument()

      fireEvent.click(collapsedCaret)
      expect(screen.getByPlaceholderText("Abbreviated Title")).toBeVisible()
    })

    it("points the caret at the section body it controls", () => {
      renderPanelProperty({ isTemplate: true, position: 1, propertyCount: 1 })

      const bodyId = screen
        .getByTestId("Hide Abbreviated Title")
        .getAttribute("aria-controls")
      // eslint-disable-next-line testing-library/no-node-access
      const body = document.getElementById(bodyId)
      expect(body).toContainElement(
        screen.getByPlaceholderText("Abbreviated Title"),
      )
    })

    it("shows only move down on the first section", () => {
      renderPanelProperty({ isTemplate: true, position: 1, propertyCount: 3 })

      expect(screen.getByTestId("Move down Abbreviated Title")).toBeVisible()
      expect(
        screen.queryByTestId("Move up Abbreviated Title"),
      ).not.toBeInTheDocument()
    })

    it("shows only move up on the last section", () => {
      renderPanelProperty({ isTemplate: true, position: 3, propertyCount: 3 })

      expect(screen.getByTestId("Move up Abbreviated Title")).toBeVisible()
      expect(
        screen.queryByTestId("Move down Abbreviated Title"),
      ).not.toBeInTheDocument()
    })

    it("uses the outline trash icon", () => {
      renderPanelProperty({ isTemplate: true, position: 1, propertyCount: 1 })

      const removeButton = screen.getByTestId("Remove Abbreviated Title")
      // eslint-disable-next-line testing-library/no-node-access
      expect(removeButton.querySelector(".bi-trash3")).toBeInTheDocument()
    })
  })

  describe("in a work or instance", () => {
    it("has no caret, move buttons or outline trash icon", () => {
      renderPanelProperty({ position: 2, propertyCount: 3 })

      expect(
        screen.queryByTestId("Hide Abbreviated Title"),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByTestId("Move up Abbreviated Title"),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByTestId("Move down Abbreviated Title"),
      ).not.toBeInTheDocument()
      const removeButton = screen.getByTestId("Remove Abbreviated Title")
      // eslint-disable-next-line testing-library/no-node-access
      expect(removeButton.querySelector(".bi-trash3")).toBeNull()
    })
  })
})
