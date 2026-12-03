import { renderApp } from "testUtils"
import { fireEvent, screen } from "@testing-library/react"
import { featureSetup, resourceHeaderSelector } from "featureUtils"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

featureSetup()

describe("loading RDF with unused triples", () => {
  it("opens the resource and displays unused triples", async () => {
    renderApp()

    fireEvent.click(screen.getByText("Linked Data Editor", { selector: "a" }))
    fireEvent.click(screen.getByText("Load RDF", { selector: "a" }))

    screen.getByText("Load RDF into Editor")

    const rdf = `
<> <http://id.loc.gov/ontologies/bibframe/mainTitle> "foo"@en .
<> <http://sinopia.io/vocabulary/hasResourceTemplate> "ld4p:RT:bf2:Title:AbbrTitle" .
<> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://id.loc.gov/ontologies/bibframe/AbbreviatedTitle> .
<> <http://foo/bar/mainTitle> "bar"@en .
    `

    fireEvent.change(
      screen.getByLabelText(
        "RDF (Accepts JSON-LD, Turtle, TriG, N-Triples, N-Quads, and Notation3 (N3))",
      ),
      { target: { value: rdf } },
    )
    fireEvent.click(screen.getByText("Submit"))

    // Parsing the RDF and loading its template is slow under load in CI
    await screen.findByText(
      "Abbreviated Title",
      { selector: resourceHeaderSelector },
      { timeout: 5000 },
    )

    // Awaited: the unused-RDF link arrives in a separate state update, which
    // React 19 batches rather than flushing with the header render above.
    const toggle = await screen.findByRole("button", {
      name: "View triples not editable with this template",
    })

    // Collapsed until the link is clicked. toBeVisible checks the hidden panel
    // the notice sits in.
    const panel = await screen.findByText(
      /Some triples are not editable with this template/,
    )
    expect(panel).not.toBeVisible()
    expect(toggle).toHaveAttribute("aria-expanded", "false")

    fireEvent.click(toggle)
    expect(panel).toBeVisible()
    expect(toggle).toHaveAttribute("aria-expanded", "true")

    // And collapses again
    fireEvent.click(toggle)
    expect(panel).not.toBeVisible()
    fireEvent.click(toggle)

    // Switch to turtle
    fireEvent.change(screen.getByLabelText(/Format/), {
      target: { value: "turtle" },
    })

    await screen.findByText('<> <http://foo/bar/mainTitle> "bar"@en.')
  }, 10000)
})
