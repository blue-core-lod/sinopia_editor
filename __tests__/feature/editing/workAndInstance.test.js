import { renderApp, createHistory, createStore } from "testUtils"
import { act, fireEvent, screen, within } from "@testing-library/react"
import { featureSetup, resourceHeaderSelector } from "featureUtils"
import * as sinopiaSearch from "sinopiaSearch"
import { addSuccess } from "actions/errors"
import { resourceEditErrorKey } from "utilities/errorKeyFactory"
import { loadResourceForEditor } from "actionCreators/resources"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

featureSetup()

// side_by_side_work.json has a secondary and a primary instance. Its
// template has no label property, so it is shown with the template's label.
const workPath = "/editor/resource/works/0a1b2c3d-1111-4aaa-8bbb-000000000001"

const pane = (label) => screen.getByRole("region", { name: label })

describe("showing a work and its instance side by side", () => {
  it("toggles between the work alone and the work beside its primary instance", async () => {
    renderApp(null, createHistory([workPath]))

    const workToggle = await screen.findByRole("group", { name: "Work view" })
    expect(
      within(workToggle).getByRole("button", { name: "Work" }),
    ).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(
      within(workToggle).getByRole("button", { name: "Work and Instance" }),
    )

    // The instance is shown in its own pane beside the work
    await screen.findByRole("region", { name: "Primary Instance" })
    expect(screen.queryByText("Secondary Instance")).not.toBeInTheDocument()
    // Each pane has its own save button, and the left navs start collapsed
    within(pane("BF Work")).getByRole("button", { name: "Save resource" })
    within(pane("Primary Instance")).getByRole("button", {
      name: "Save resource",
    })
    expect(
      within(pane("Primary Instance")).getByRole("button", {
        name: "Navigation menu",
      }),
    ).toHaveAttribute("aria-expanded", "false")
    // The work is still the page's resource
    expect(
      within(
        within(pane("BF Work")).getByRole("group", { name: "Work view" }),
      ).getByRole("button", { name: "Work and Instance" }),
    ).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(
      within(
        within(pane("BF Work")).getByRole("group", { name: "Work view" }),
      ).getByRole("button", { name: "Work" }),
    )

    expect(
      screen.queryByRole("region", { name: "Primary Instance" }),
    ).not.toBeInTheDocument()
    screen.getByRole("group", { name: "Work view" })
  }, 15000)

  it("opens and closes a pane's left navigation", async () => {
    renderApp(null, createHistory([workPath]))

    await screen.findByRole("group", { name: "Work view" })
    fireEvent.click(screen.getByRole("button", { name: "Work and Instance" }))
    await screen.findByRole("region", { name: "Primary Instance" })

    const instancePane = pane("Primary Instance")
    const navButton = within(instancePane).getByRole("button", {
      name: "Navigation menu",
    })
    expect(
      within(instancePane).queryByRole("button", { name: "Versions" }),
    ).not.toBeInTheDocument()

    fireEvent.click(navButton)

    expect(navButton).toHaveAttribute("aria-expanded", "true")
    within(instancePane).getByRole("button", { name: "Versions" })
  }, 15000)

  const showSideBySide = async () => {
    renderApp(null, createHistory([workPath]))
    await screen.findByRole("group", { name: "Work view" })
    fireEvent.click(screen.getByRole("button", { name: "Work and Instance" }))
    await screen.findByRole("region", { name: "Primary Instance" })
  }

  it("scrolls back to the top from either pane", async () => {
    await showSideBySide()
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {})

    for (const label of ["BF Work", "Primary Instance"]) {
      scrollTo.mockClear()
      fireEvent.click(
        within(pane(label)).getByRole("button", { name: "Go to top" }),
      )
      expect(scrollTo).toHaveBeenCalledWith(0, 0)
    }
    scrollTo.mockRestore()
  }, 15000)

  it("opens the instance alone from its side", async () => {
    await showSideBySide()

    fireEvent.click(
      within(screen.getByRole("group", { name: "Instance view" })).getByRole(
        "button",
        { name: "Instance" },
      ),
    )

    expect(
      screen.queryByRole("region", { name: "BF Work" }),
    ).not.toBeInTheDocument()
    await screen.findByText("Primary Instance", {
      selector: resourceHeaderSelector,
    })
  }, 15000)

  it("goes back to the work alone when the instance is closed", async () => {
    await showSideBySide()

    fireEvent.click(
      within(pane("Primary Instance")).getByRole("button", { name: "Cancel" }),
    )

    expect(
      screen.queryByRole("region", { name: "Primary Instance" }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Work and Instance" }),
    ).toHaveAttribute("aria-pressed", "false")
  }, 15000)

  it("can't show a work without instances beside one", async () => {
    renderApp(
      null,
      createHistory([
        "/editor/resource/works/d4e1b2a3-5c6f-4a7b-8c9d-0e1f2a3b4c5d",
      ]),
    )

    await screen.findByRole("group", { name: "Work view" })
    expect(
      screen.getByRole("button", { name: "Work and Instance" }),
    ).toBeDisabled()
  }, 15000)

  it("asks for the template of an instance that names none, then shows it", async () => {
    jest.spyOn(sinopiaSearch, "getTemplateSearchResults").mockResolvedValue({
      results: [
        { id: "resourceTemplate:bf2:Instance", resourceLabel: "BF Instance" },
      ],
      totalHits: 1,
    })
    // side_by_side_untemplated_work.json's only instance names no template
    renderApp(
      null,
      createHistory([
        "/editor/resource/works/0a1b2c3d-1111-4aaa-8bbb-000000000004",
      ]),
    )
    await screen.findByRole("group", { name: "Work view" })

    fireEvent.click(screen.getByRole("button", { name: "Work and Instance" }))

    const modal = await screen.findByRole("dialog", {
      name: "Choose resource template",
    })
    fireEvent.change(within(modal).getByPlaceholderText(/Enter id, label/), {
      target: { value: "Instance" },
    })
    fireEvent.click(
      await within(modal).findByRole("option", { name: /BF Instance/ }),
    )
    fireEvent.click(within(modal).getByRole("button", { name: "Save" }))

    await screen.findByRole("region", { name: "Untemplated Instance" })
  }, 15000)
})

describe("showing an instance beside its work", () => {
  it("toggles from the instance to the work beside it", async () => {
    // side_by_side_instance.json is an instance of side_by_side_work.json
    renderApp(
      null,
      createHistory([
        "/editor/resource/instances/0a1b2c3d-1111-4aaa-8bbb-000000000003",
      ]),
    )

    await screen.findByText("Primary Instance", {
      selector: resourceHeaderSelector,
    })
    const instanceToggle = screen.getByRole("group", { name: "Instance view" })
    expect(
      within(instanceToggle).getByRole("button", { name: "Instance" }),
    ).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(
      within(instanceToggle).getByRole("button", { name: "Work and Instance" }),
    )

    await screen.findByRole("region", { name: "BF Work" })
    screen.getByRole("region", { name: "Primary Instance" })
  }, 15000)

  it("can't show an instance without a work beside one", async () => {
    renderApp(
      null,
      createHistory([
        "/editor/resource/resource/9c5bd9f5-1804-45bd-99ed-b6e3774c896e",
      ]),
    )

    const instanceToggle = await screen.findByRole("group", {
      name: "Instance view",
    })
    expect(
      within(instanceToggle).getByRole("button", { name: "Work and Instance" }),
    ).toBeDisabled()
  }, 15000)

  it("shows the instance's success messages in its pane", async () => {
    const store = createStore()
    renderApp(store, createHistory([workPath]))

    await screen.findByRole("group", { name: "Work view" })
    fireEvent.click(screen.getByRole("button", { name: "Work and Instance" }))
    await screen.findByRole("region", { name: "Primary Instance" })

    // As when the instance is exported from its pane
    const { editor } = store.getState()
    const instanceKey = editor.sideBySide[editor.currentResource]
    act(() => {
      store.dispatch(
        addSuccess(resourceEditErrorKey(instanceKey), "Exported the instance"),
      )
    })

    await screen.findByText("Exported the instance")
  }, 15000)
})

describe("opening a side by side resource from recently opened", () => {
  const recentlyOpened = () =>
    screen.getByRole("region", { name: "Recently opened:" })
  const openTab = (label) =>
    fireEvent.click(within(recentlyOpened()).getByTitle(label))

  // Two works, each beside its instance; the second is the current resource
  const showTwoSideBySide = async (store) => {
    renderApp(store, createHistory([workPath]))
    await screen.findByRole("group", { name: "Work view" })
    fireEvent.click(screen.getByRole("button", { name: "Work and Instance" }))
    await screen.findByRole("region", { name: "Primary Instance" })

    await act(() =>
      store.dispatch(
        loadResourceForEditor(
          "http://localhost:3000/works/0a1b2c3d-1111-4aaa-8bbb-000000000008",
          "testerrorkey",
          {},
          {},
        ),
      ),
    )
    await screen.findByRole("group", { name: "Work view" })
    fireEvent.click(screen.getByRole("button", { name: "Work and Instance" }))
    await screen.findByRole("region", { name: "Second Instance" })
  }

  it("opens an open work alone, then beside its instance again", async () => {
    const store = createStore()
    await showTwoSideBySide(store)

    // The first work's tab, labeled with its template's label
    openTab("BF Work")

    expect(screen.queryAllByRole("region", { name: /Instance/ })).toHaveLength(
      0,
    )
    const toggle = screen.getByRole("group", { name: "Work view" })
    expect(
      within(toggle).getByRole("button", { name: "Work" }),
    ).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(
      within(toggle).getByRole("button", { name: "Work and Instance" }),
    )
    await screen.findByRole("region", { name: "Primary Instance" })
  }, 15000)

  it("opens an instance alone, then beside its work again", async () => {
    const store = createStore()
    await showTwoSideBySide(store)

    openTab("Primary Instance")

    await screen.findByText("Primary Instance", {
      selector: resourceHeaderSelector,
    })
    expect(
      screen.queryByRole("region", { name: "BF Work" }),
    ).not.toBeInTheDocument()

    fireEvent.click(
      within(screen.getByRole("group", { name: "Instance view" })).getByRole(
        "button",
        { name: "Work and Instance" },
      ),
    )
    await screen.findByRole("region", { name: "BF Work" })
    screen.getByRole("region", { name: "Primary Instance" })
  }, 15000)

  it("shows the current work alone from its history tab", async () => {
    const store = createStore()
    await showTwoSideBySide(store)

    // The current work is listed by its history entry, with its title
    openTab("Second Work")

    expect(
      screen.queryByRole("region", { name: "Second Instance" }),
    ).not.toBeInTheDocument()
    screen.getByRole("group", { name: "Work view" })
  }, 15000)
})
