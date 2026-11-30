import React from "react"
import { fireEvent, screen, within } from "@testing-library/react"
import RecentlyOpened from "components/editor/RecentlyOpened"
import AlertsContextProvider from "components/alerts/AlertsContextProvider"
import useResource from "hooks/useResource"
import { createState } from "stateUtils"
import { createStore, renderComponent } from "testUtils"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

jest.mock("hooks/useResource")

const work = {
  uri: "http://localhost:3000/works/5b0bc9ee",
  label: "The impawsibly good book of cat jokes",
  type: ["http://id.loc.gov/ontologies/bibframe/Work"],
}
const instance = {
  uri: "http://localhost:3000/instances/7c1de2ff",
  label: "Splat the Cat and the cat in space",
  type: ["http://id.loc.gov/ontologies/bibframe/Instance"],
}
const hub = {
  uri: "http://localhost:3000/hubs/9e2fa3aa",
  label: "A hub",
  type: ["http://id.loc.gov/ontologies/bibframe/Hub"],
}
// group is one of the default user's groups, so canEdit() passes and the
// template_edit role decides between editing and viewing.
const template = {
  id: "resourceTemplate:bf2:WorkMonograph",
  resourceLabel: "_Work Monograph",
  uri: "http://localhost:3000/profiles/1a2b3c4d",
  group: "stanford",
  editGroups: [],
}

const handleEdit = jest.fn()
const handleView = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  useResource.mockReturnValue({ handleEdit, handleView })
})

const setupRow = (state) => {
  const store = createStore(state)
  renderComponent(
    <AlertsContextProvider value="testerrorkey">
      <RecentlyOpened />
    </AlertsContextProvider>,
    store,
  )
  return store
}

const historyState = (options) => {
  const state = createState(options)
  state.history.resources = [work, instance, hub]
  state.history.templates = [template]
  return state
}

const items = () =>
  screen.getAllByRole("listitem").map((item) => ({
    kind: item.className.replace("recently-opened-item recently-opened-", ""),
    text: item.textContent,
  }))

describe("<RecentlyOpened />", () => {
  it("renders nothing without history or other open resources", () => {
    setupRow(createState())

    expect(screen.queryByText("Recently opened:")).not.toBeInTheDocument()
  })

  it("lists works and instances, then templates, each with its badge", () => {
    setupRow(historyState())

    screen.getByRole("heading", { name: "Recently opened:" })
    // The hub in the history is left out
    expect(items()).toEqual([
      { kind: "work", text: `W${work.label}×` },
      { kind: "instance", text: `I${instance.label}×` },
      { kind: "template", text: "RT_Work Monograph×" },
    ])
    // The full title is available when the label is cut off
    expect(screen.getByRole("button", { name: work.label })).toHaveAttribute(
      "title",
      work.label,
    )
  })

  it("opens a resource for editing", () => {
    setupRow(historyState())

    fireEvent.click(screen.getByRole("button", { name: instance.label }))

    expect(useResource).toHaveBeenCalledWith("testerrorkey", {
      resourceURI: instance.uri,
    })
    expect(handleEdit).toHaveBeenCalled()
  })

  it("opens a template for editing for a user with template_edit", () => {
    setupRow(historyState())

    fireEvent.click(screen.getByRole("button", { name: "_Work Monograph" }))

    expect(useResource).toHaveBeenCalledWith("testerrorkey", {
      resourceURI: template.uri,
      resourceTemplateId: template.id,
    })
    expect(handleEdit).toHaveBeenCalled()
    expect(handleView).not.toHaveBeenCalled()
  })

  it("opens a template for viewing for a user without template_edit", () => {
    setupRow(historyState({ roles: ["template_create"] }))

    fireEvent.click(screen.getByRole("button", { name: "_Work Monograph" }))

    expect(handleView).toHaveBeenCalled()
    expect(handleEdit).not.toHaveBeenCalled()
  })

  it("removes a resource or a template from the history", () => {
    const store = setupRow(historyState())

    fireEvent.click(
      screen.getByRole("button", {
        name: `Remove ${work.label} from recently opened`,
      }),
    )
    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove _Work Monograph from recently opened",
      }),
    )

    expect(items()).toEqual([{ kind: "instance", text: `I${instance.label}×` }])
    expect(store.getState().history.resources).toEqual([instance, hub])
    expect(store.getState().history.templates).toEqual([])
  })

  describe("with another open resource the history does not show", () => {
    // Two open resources with /resource/ URIs; t9zVwg2zO is the current one
    const openState = () => createState({ hasTwoLiteralResources: true })

    it("lists the other resource, not the current one", () => {
      setupRow(openState())

      expect(screen.getAllByRole("listitem")).toHaveLength(1)
      expect(screen.getByRole("listitem")).toHaveClass("recently-opened-other")
    })

    it("switches to it", () => {
      const store = setupRow(openState())

      fireEvent.click(
        within(screen.getByRole("listitem")).getAllByRole("button")[0],
      )

      expect(store.getState().editor.currentResource).toBe("u0aWxh3a1")
    })

    it("closes it", () => {
      const store = setupRow(openState())

      fireEvent.click(
        within(screen.getByRole("listitem")).getByRole("button", {
          name: /^Close /,
        }),
      )

      expect(store.getState().editor.resources).toEqual(["t9zVwg2zO"])
      expect(screen.queryByText("Recently opened:")).not.toBeInTheDocument()
    })
  })

  describe("with another open work that is also in the history", () => {
    // The other open resource (u0aWxh3a1) is saved as the work in the history
    const openWorkState = () => {
      const state = createState({ hasTwoLiteralResources: true })
      state.entities.subjects.u0aWxh3a1.uri = work.uri
      state.entities.subjects.u0aWxh3a1.label = work.label
      state.history.resources = [work, instance]
      return state
    }

    it("lists it once, as an open resource", () => {
      setupRow(openWorkState())

      expect(screen.getAllByRole("button", { name: work.label })).toHaveLength(
        1,
      )
      screen.getByRole("button", { name: `Close ${work.label}` })
      expect(
        screen.queryByRole("button", {
          name: `Remove ${work.label} from recently opened`,
        }),
      ).not.toBeInTheDocument()
    })

    it("still lists the current resource from the history", () => {
      const state = openWorkState()
      state.editor.currentResource = "u0aWxh3a1"
      setupRow(state)

      screen.getByRole("button", {
        name: `Remove ${work.label} from recently opened`,
      })
    })

    it("keeps it reachable after its history entry is gone", () => {
      const state = openWorkState()
      state.history.resources = [instance]
      const store = setupRow(state)

      fireEvent.click(screen.getByRole("button", { name: work.label }))

      expect(store.getState().editor.currentResource).toBe("u0aWxh3a1")
    })

    it("shows its history entry again once it is closed", () => {
      const store = setupRow(openWorkState())

      fireEvent.click(
        screen.getByRole("button", { name: `Close ${work.label}` }),
      )

      expect(store.getState().editor.resources).toEqual(["t9zVwg2zO"])
      screen.getByRole("button", {
        name: `Remove ${work.label} from recently opened`,
      })
    })
  })

  describe("scrolling", () => {
    const sizes = (scrollWidth, clientWidth) => {
      jest
        .spyOn(HTMLElement.prototype, "scrollWidth", "get")
        .mockReturnValue(scrollWidth)
      jest
        .spyOn(HTMLElement.prototype, "clientWidth", "get")
        .mockReturnValue(clientWidth)
    }

    afterEach(() => jest.restoreAllMocks())

    it("has no arrows when the boxes fit", () => {
      sizes(700, 1000)
      setupRow(historyState())

      expect(
        screen.queryByRole("button", { name: /Scroll recently opened/ }),
      ).not.toBeInTheDocument()
    })

    it("has arrows when the boxes overflow, left disabled at the start", () => {
      sizes(1500, 1000)
      setupRow(historyState())

      expect(
        screen.getByRole("button", { name: "Scroll recently opened left" }),
      ).toBeDisabled()
      const right = screen.getByRole("button", {
        name: "Scroll recently opened right",
      })
      expect(right).toBeEnabled()

      const list = screen.getByRole("list")
      list.scrollBy = jest.fn()
      fireEvent.click(right)
      expect(list.scrollBy).toHaveBeenCalledWith({
        left: 800,
        behavior: "smooth",
      })
    })
  })
})
