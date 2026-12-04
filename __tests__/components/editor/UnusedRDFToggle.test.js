import React from "react"
import { screen } from "@testing-library/react"
import UnusedRDFToggle from "components/editor/UnusedRDFToggle"
import { createStore, renderComponent } from "testUtils"
import { createState } from "stateUtils"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

describe("<UnusedRDFToggle />", () => {
  const unusedRDF = '<> <http://foo/bar/mainTitle> "bar"@en .'
  const linkName = "View triples not editable with this template"

  const renderToggle = (state) =>
    renderComponent(
      <UnusedRDFToggle isOpen={false} onToggle={jest.fn()} />,
      createStore(state),
    )

  it("links to the unused triples of a resource", () => {
    const state = createState({ hasResourceWithLiteral: true })
    state.editor.unusedRDF = { t9zVwg2zO: unusedRDF }

    renderToggle(state)

    screen.getByRole("button", { name: linkName })
  })

  it("doesn't link to them for a resource template", () => {
    const state = createState({ hasTemplateWithLiteral: true })
    state.editor.unusedRDF = { "8VrbxGPeF": unusedRDF }

    renderToggle(state)

    expect(
      screen.queryByRole("button", { name: linkName }),
    ).not.toBeInTheDocument()
  })

  it("doesn't link to them when there are none", () => {
    renderToggle(createState({ hasResourceWithLiteral: true }))

    expect(
      screen.queryByRole("button", { name: linkName }),
    ).not.toBeInTheDocument()
  })
})
