import { renderApp } from "testUtils"
import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { featureSetup, resourceHeaderSelector } from "featureUtils"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

featureSetup()

// The resource template editor's own controls (Figma: BLUE-CORE, node 488:5328)
// See https://github.com/blue-core-lod/sinopia_editor/issues/250
const openNewTemplate = async () => {
  renderApp()

  fireEvent.click(screen.getByText("Linked Data Editor", { selector: "a" }))
  fireEvent.click(screen.getByText("Resource templates", { selector: "a" }))
  fireEvent.click(screen.getByText("New template"))
  await screen.findByText(
    "Resource template",
    { selector: resourceHeaderSelector },
    { timeout: 15000 },
  )
}

const sectionLabels = () =>
  screen
    .getAllByTestId(/ panelProperty$/)
    .map((section) => section.getAttribute("data-label"))

// Sub-navigation starts collapsed, so these are the top-level rows
const navLabels = () =>
  screen
    .getAllByTestId(/^Go to /)
    .map((link) => link.getAttribute("aria-label").replace("Go to ", ""))

describe("editing a resource template", () => {
  it("hides and shows the left navigation", async () => {
    await openNewTemplate()

    const toggle = screen.getByRole("button", { name: "Navigation menu" })
    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByTestId("Go to Class")).toBeInTheDocument()

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByTestId("Go to Class")).not.toBeInTheDocument()
    // The form takes the nav's width
    /* eslint-disable testing-library/no-node-access */
    const formColumn = document.querySelector(
      "#resourceTemplate form",
    ).parentElement
    /* eslint-enable testing-library/no-node-access */
    expect(formColumn).toHaveClass("col-md-12")

    fireEvent.click(toggle)
    expect(screen.getByTestId("Go to Class")).toBeInTheDocument()
  }, 20000)

  it("collapses and expands a section", async () => {
    await openNewTemplate()

    const section = screen.getByTestId("Template ID panelProperty")
    expect(within(section).getByPlaceholderText("Template ID")).toBeVisible()

    fireEvent.click(within(section).getByTestId("Hide Template ID"))
    expect(within(section).getByTestId("Show Template ID")).toHaveAttribute(
      "aria-expanded",
      "false",
    )
    expect(
      within(section).queryByPlaceholderText("Template ID"),
    ).not.toBeInTheDocument()

    fireEvent.click(within(section).getByTestId("Show Template ID"))
    expect(within(section).getByPlaceholderText("Template ID")).toBeVisible()
  }, 20000)

  it("shows a section re-added after removing it collapsed", async () => {
    await openNewTemplate()

    const label = sectionLabels().find((sectionLabel) =>
      screen.queryByTestId(`Remove ${sectionLabel}`),
    )
    const section = screen.getByTestId(`${label} panelProperty`)

    fireEvent.click(within(section).getByTestId(`Hide ${label}`))
    fireEvent.click(within(section).getByTestId(`Remove ${label}`))
    fireEvent.click(await within(section).findByTestId(`Add ${label}`))

    expect(await within(section).findByTestId(`Hide ${label}`)).toHaveAttribute(
      "aria-expanded",
      "true",
    )
  }, 20000)

  it("moves sections up and down in the form and the navigation", async () => {
    await openNewTemplate()

    const [first, second] = sectionLabels()
    const last = sectionLabels().at(-1)
    expect(screen.queryByTestId(`Move up ${first}`)).not.toBeInTheDocument()
    expect(screen.queryByTestId(`Move down ${last}`)).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId(`Move down ${first}`))
    expect(sectionLabels().slice(0, 2)).toEqual([second, first])
    expect(navLabels().slice(0, 2)).toEqual([second, first])

    fireEvent.click(screen.getByTestId(`Move up ${first}`))
    expect(sectionLabels().slice(0, 2)).toEqual([first, second])
  }, 20000)

  it("closes without a warning after only moving sections", async () => {
    await openNewTemplate()

    const [first] = sectionLabels()
    fireEvent.click(screen.getByTestId(`Move down ${first}`))
    fireEvent.click(screen.getAllByText("Cancel", { selector: "button" })[0])

    await waitFor(() =>
      expect(
        screen.queryByText("Resource template", {
          selector: resourceHeaderSelector,
        }),
      ).not.toBeInTheDocument(),
    )
    expect(screen.queryByTestId("close-resource-modal")).not.toBeInTheDocument()
  }, 20000)

  it("warns before closing a template with unsaved changes", async () => {
    await openNewTemplate()

    fireEvent.change(screen.getByPlaceholderText("Template ID"), {
      target: { value: "resourceTemplate:testing:cancel" },
    })
    fireEvent.keyDown(screen.getByPlaceholderText("Template ID"), {
      key: "Enter",
      code: 13,
      charCode: 13,
    })

    fireEvent.click(screen.getAllByText("Cancel", { selector: "button" })[0])

    // Both Cancel buttons (header row and sticky header) render this modal,
    // so it opens twice, each copy hiding the other from the accessibility tree
    const [modal] = await screen.findAllByTestId("close-resource-modal")
    expect(
      within(modal).getByText("Are you sure? Unsaved changes will be lost."),
    ).toBeInTheDocument()
    fireEvent.click(within(modal).getByText("Close", { selector: "button" }))

    await waitFor(() =>
      expect(
        screen.queryByText("Resource template", {
          selector: resourceHeaderSelector,
        }),
      ).not.toBeInTheDocument(),
    )
  }, 20000)
})
