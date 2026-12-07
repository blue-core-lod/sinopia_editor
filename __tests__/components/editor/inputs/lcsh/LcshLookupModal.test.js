import React from "react"
import { act, fireEvent, screen } from "@testing-library/react"
import LcshLookupModal, {
  lcshModalName,
} from "components/editor/inputs/lcsh/LcshLookupModal"
import {
  searchLcshNaf,
  searchGeoSubdivisions,
  searchHubs,
} from "utilities/lcshSearch"
import fetchLocDetails, { detailsFor } from "utilities/LocDetails"
import { createStore, renderComponent } from "testUtils"
import { createState } from "stateUtils"

jest.mock("utilities/lcshSearch")
jest.mock("utilities/LocDetails")
jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

const propertyKey = "i0SAJP-Zhd"
const valueKey = "s8-qt3-uu"
const templateKey =
  "test:resource:SinopiaLookup > http://id.loc.gov/ontologies/bibframe/instanceOf"
const lcsh = { uri: "urn:ld4p:locsuggest:subjects:lcsh", label: "LCSH" }
const other = { uri: "urn:ld4p:qa:agrovoc", label: "AGROVOC" }

const hitFor = (label, kind = "simple") => ({
  uri: `http://id.loc.gov/authorities/subjects/${label}`,
  label,
  suggestLabel: label,
  kind,
})

// Simple returns a hit for exactly what was typed; Complex returns the hits
// set by the test
let complexHits = []
const lcshResults = ({ typed }) =>
  Promise.resolve({
    simple: { hits: typed.trim() ? [hitFor(typed.trim())] : [] },
    lcnaf: { hits: [] },
    complex: { hits: complexHits },
  })

const deferred = () => {
  let resolve
  const promise = new Promise((res) => {
    resolve = res
  })
  return { promise, resolve }
}

const advance = (ms = 300) => act(async () => jest.advanceTimersByTime(ms))

describe("<LcshLookupModal />", () => {
  const setup = ({
    repeatable = false,
    authorities = [lcsh],
    existing = null,
    modals,
    initialText = "",
  } = {}) => {
    const state = createState({ hasResourceWithLookup: true })
    const propertyTemplate = {
      ...state.entities.propertyTemplates[templateKey],
      repeatable,
      authorities,
    }
    state.entities.propertyTemplates[templateKey] = propertyTemplate
    state.entities.values[valueKey] = {
      ...state.entities.values[valueKey],
      uri: existing?.uri || null,
      label: existing?.label || null,
      component: existing ? "InputURIValue" : "InputLookupValue",
    }
    state.editor.currentModal = modals || [lcshModalName(propertyKey)]
    const property = state.entities.properties[propertyKey]
    const store = createStore(state)
    const dispatch = jest.spyOn(store, "dispatch")
    renderComponent(
      <LcshLookupModal
        property={property}
        propertyTemplate={propertyTemplate}
        valueKey={valueKey}
        initialText={initialText}
        defaultLang="eng"
      />,
      store,
    )
    const actions = () => dispatch.mock.calls.map(([action]) => action)
    const actionsOf = (type) =>
      actions().filter((action) => action.type === type)
    return { store, actions, actionsOf }
  }

  const input = () => screen.getByRole("combobox", { name: "Search LCSH" })
  const type = async (text) => {
    fireEvent.change(input(), { target: { value: text } })
    await advance()
  }
  // Rows show their label and tag in separate elements, so match on the
  // row's whole text
  const option = (text) =>
    screen.getAllByRole("option").find((li) => li.textContent.includes(text))
  const choose = (text) => fireEvent.click(option(text))
  const addChip = async (text) => {
    await type(text)
    choose(`${text} (Auth Hd)`)
    await advance()
  }
  const saveButton = () => screen.getByRole("button", { name: "Save" })
  const saveAndCloseButton = () =>
    screen.getByRole("button", { name: "Save and close window" })

  beforeEach(() => {
    jest.useFakeTimers()
    complexHits = []
    searchLcshNaf.mockImplementation(lcshResults)
    searchGeoSubdivisions.mockResolvedValue({ hits: [] })
    searchHubs.mockResolvedValue({ hits: [hitFor("Hub one", "hub")] })
    // Details never arrive unless a test says so
    fetchLocDetails.mockReturnValue(new Promise(() => {}))
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.resetAllMocks()
  })

  it("renders the Search in tabs with LCSH / NAF selected", () => {
    setup()
    screen.getByText("Search in")
    expect(screen.getByRole("tab", { name: "LCSH / NAF" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    expect(screen.getByRole("tab", { name: "Geo Subdiv." })).toHaveAttribute(
      "aria-selected",
      "false",
    )
    screen.getByRole("tab", { name: "Hubs" })
  })

  it("seeds the input with the initial text", async () => {
    setup({ initialText: "Methodology" })
    expect(input()).toHaveValue("Methodology")
    await advance()
    expect(searchLcshNaf).toHaveBeenCalledWith({
      typed: "Methodology",
      chips: [],
      nameFilter: "all",
    })
  })

  it("saves the selected heading's URI and label", async () => {
    const { actionsOf } = setup()
    await type("Methodology")
    choose("Methodology (Auth Hd)")
    expect(saveButton()).toBeEnabled()
    fireEvent.click(saveButton())
    expect(actionsOf("UPDATE_VALUE")).toEqual([
      {
        type: "UPDATE_VALUE",
        payload: {
          valueKey,
          uri: "http://id.loc.gov/authorities/subjects/Methodology",
          label: "Methodology",
          lang: "eng",
          component: "InputURIValue",
        },
      },
    ])
  })

  it("saves a literal via the [Literal] row", async () => {
    const { actionsOf } = setup()
    await addChip("Linguistics")
    await addChip("Research")
    await type("Methodology")
    choose("[Literal]")
    fireEvent.click(saveButton())
    expect(actionsOf("UPDATE_VALUE")).toEqual([
      {
        type: "UPDATE_VALUE",
        payload: {
          valueKey,
          literal: "Linguistics--Research--Methodology",
          lang: "eng",
          component: "InputLiteralValue",
        },
      },
    ])
  })

  it("disables Save without a selection", async () => {
    setup()
    expect(saveButton()).toBeDisabled()
    await addChip("Linguistics")
    await addChip("Research")
    expect(screen.getAllByRole("button", { name: /Remove/ })).toHaveLength(2)
    expect(saveButton()).toBeDisabled()
    expect(saveAndCloseButton()).toBeDisabled()
  })

  it("selects the Complex heading that matches the chips", async () => {
    complexHits = [hitFor("Linguistics--Research", "complex")]
    const { actionsOf } = setup()
    await addChip("Linguistics")
    await addChip("Research")
    expect(saveButton()).toBeEnabled()
    fireEvent.click(saveButton())
    expect(actionsOf("UPDATE_VALUE")[0].payload).toMatchObject({
      uri: "http://id.loc.gov/authorities/subjects/Linguistics--Research",
      label: "Linguistics--Research",
    })
  })

  it("replaces the chips with a chosen Complex heading's parts", async () => {
    complexHits = [hitFor("Linguistics--Awards", "complex")]
    const { actionsOf } = setup()
    await type("Linguistics")
    choose("Linguistics--Awards")
    await advance()
    screen.getByRole("button", { name: "Remove Linguistics" })
    screen.getByRole("button", { name: "Remove Awards" })
    expect(input()).toHaveValue("")
    fireEvent.click(saveButton())
    expect(actionsOf("UPDATE_VALUE")[0].payload.uri).toEqual(
      "http://id.loc.gov/authorities/subjects/Linguistics--Awards",
    )
  })

  describe("clicking through results", () => {
    // "Lit" finds two simple headings and one complex heading
    beforeEach(() => {
      searchLcshNaf.mockImplementation((params) =>
        params.typed === "Lit"
          ? Promise.resolve({
              simple: {
                hits: [hitFor("Literature"), hitFor("Literary style")],
              },
              lcnaf: { hits: [] },
              complex: { hits: [hitFor("Literature--History", "complex")] },
            })
          : lcshResults(params),
      )
    })

    it("keeps the results after choosing a heading", async () => {
      setup()
      await type("Lit")
      choose("Literature (Auth Hd)")
      await advance()
      screen.getByRole("button", { name: "Remove Literature" })
      expect(input()).toHaveValue("")
      // No new search from the chip; the other results are still there
      expect(searchLcshNaf).toHaveBeenCalledTimes(1)
      expect(option("Literary style")).toBeDefined()
      expect(option("Literature--History")).toBeDefined()
    })

    it("replaces the chosen heading with the next one clicked", async () => {
      const { actionsOf } = setup()
      await type("Lit")
      choose("Literature (Auth Hd)")
      await advance()
      choose("Literary style (Auth Hd)")
      await advance()
      expect(screen.getAllByRole("button", { name: /Remove/ })).toHaveLength(1)
      screen.getByRole("button", { name: "Remove Literary style" })

      // A Complex heading replaces it too, and a simple one replaces that
      choose("Literature--History")
      await advance()
      choose("Literature (Auth Hd)")
      await advance()
      expect(screen.getAllByRole("button", { name: /Remove/ })).toHaveLength(1)
      expect(searchLcshNaf).toHaveBeenCalledTimes(1)

      fireEvent.click(saveButton())
      expect(actionsOf("UPDATE_VALUE")[0].payload.uri).toEqual(
        "http://id.loc.gov/authorities/subjects/Literature",
      )
    })

    it("keeps earlier chips when replacing a heading", async () => {
      setup()
      await addChip("Linguistics")
      await type("Lit")
      choose("Literature (Auth Hd)")
      await advance()
      choose("Literary style (Auth Hd)")
      await advance()
      screen.getByRole("button", { name: "Remove Linguistics" })
      screen.getByRole("button", { name: "Remove Literary style" })
      expect(screen.getAllByRole("button", { name: /Remove/ })).toHaveLength(2)
    })

    it("searches from the chosen heading once the user types", async () => {
      setup()
      await type("Lit")
      choose("Literature (Auth Hd)")
      await advance()
      await type("Hist")
      expect(searchLcshNaf).toHaveBeenLastCalledWith({
        typed: "Hist",
        chips: ["Literature"],
        nameFilter: "all",
      })
    })

    it("adds a Geo subdivision to the chosen heading", async () => {
      const { actionsOf } = setup()
      await type("Lit")
      choose("Literature (Auth Hd)")
      await advance()

      // The Geo tab starts a new search instead of searching "Lit" again
      fireEvent.click(screen.getByRole("tab", { name: "Geo Subdiv." }))
      await advance()
      expect(input()).toHaveValue("")
      expect(searchGeoSubdivisions).not.toHaveBeenCalled()

      searchGeoSubdivisions.mockResolvedValue({
        hits: [hitFor("France", "geo")],
      })
      await type("Fra")
      expect(searchGeoSubdivisions).toHaveBeenCalledWith("Fra")
      choose("France")
      await advance()
      screen.getByRole("button", { name: "Remove Literature" })
      screen.getByRole("button", { name: "Remove France" })

      fireEvent.click(screen.getByRole("tab", { name: "LCSH / NAF" }))
      await advance()
      choose("[Literal]")
      fireEvent.click(saveButton())
      expect(actionsOf("UPDATE_VALUE")[0].payload.literal).toEqual(
        "Literature--France",
      )
    })

    it("puts the search text back when the chosen heading is removed", async () => {
      setup()
      await type("Lit")
      choose("Literature (Auth Hd)")
      await advance()
      fireEvent.click(screen.getByRole("button", { name: "Remove Literature" }))
      await advance()
      expect(input()).toHaveValue("Lit")
      expect(screen.queryAllByRole("button", { name: /Remove/ })).toHaveLength(
        0,
      )
      expect(saveButton()).toBeDisabled()
    })
  })

  it("explains why a lone subdivision can't be saved", async () => {
    searchLcshNaf.mockResolvedValue({
      simple: { hits: [hitFor("History"), hitFor("History", "subdiv")] },
      lcnaf: { hits: [] },
      complex: { hits: [] },
    })
    setup()
    await type("--History")
    choose("History (SubDiv)")
    await advance()
    screen.getByRole("button", { name: "Remove History" })
    expect(saveButton()).toBeDisabled()
    expect(saveAndCloseButton()).toBeDisabled()
    screen.getByText(/A subdivision can't start a heading/)
  })

  it("saves a chosen Hub from the Hubs tab", async () => {
    const { actionsOf } = setup()
    fireEvent.click(screen.getByRole("tab", { name: "Hubs" }))
    await type("Hub")
    expect(searchHubs).toHaveBeenCalledWith("Hub")
    choose("Hub one")
    fireEvent.click(saveButton())
    expect(actionsOf("UPDATE_VALUE")[0].payload).toMatchObject({
      uri: "http://id.loc.gov/authorities/subjects/Hub one",
      label: "Hub one",
      component: "InputURIValue",
    })
  })

  it("stays open and adds a value for a repeatable field", async () => {
    const { store, actionsOf } = setup({ repeatable: true })
    await type("Methodology")
    fireEvent.click(saveButton())
    expect(actionsOf("UPDATE_VALUE")[0].payload.valueKey).toEqual(valueKey)
    expect(actionsOf("ADD_VALUE")).toHaveLength(0)
    expect(store.getState().editor.currentModal).toEqual([
      lcshModalName(propertyKey),
    ])
    // Cleared for the next subject
    expect(input()).toHaveValue("")
    expect(screen.queryAllByRole("button", { name: /Remove/ })).toHaveLength(0)

    await type("Linguistics")
    fireEvent.click(saveButton())
    const [added] = actionsOf("ADD_VALUE")
    expect(added.payload.value).toMatchObject({
      propertyKey,
      propertyUri: "http://id.loc.gov/ontologies/bibframe/instanceOf",
      component: "InputLookupValue",
    })
    const second = actionsOf("UPDATE_VALUE")[1].payload
    expect(second.valueKey).toEqual(added.payload.value.key)
    expect(second.valueKey).not.toEqual(valueKey)
    expect(second.label).toEqual("Linguistics")
    expect(store.getState().entities.values[second.valueKey].label).toEqual(
      "Linguistics",
    )
    expect(store.getState().editor.currentModal).toEqual([
      lcshModalName(propertyKey),
    ])
  })

  it("replaces the value of a non-repeatable field", async () => {
    const { store, actionsOf } = setup({
      existing: { uri: "http://id.loc.gov/old", label: "Old heading" },
    })
    await type("Methodology")
    fireEvent.click(saveButton())
    expect(actionsOf("UPDATE_VALUE")).toHaveLength(1)
    expect(actionsOf("UPDATE_VALUE")[0].payload.valueKey).toEqual(valueKey)
    expect(actionsOf("ADD_VALUE")).toHaveLength(0)
    expect(store.getState().entities.values[valueKey].label).toEqual(
      "Methodology",
    )
    expect(store.getState().editor.currentModal).toEqual([])
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("Save and close window closes after saving", async () => {
    const { store, actionsOf } = setup({
      repeatable: true,
      modals: ["OtherModal", lcshModalName(propertyKey)],
    })
    await type("Methodology")
    fireEvent.click(saveAndCloseButton())
    expect(actionsOf("UPDATE_VALUE")).toHaveLength(1)
    // Pops only this modal
    expect(store.getState().editor.currentModal).toEqual(["OtherModal"])
  })

  it("Save and close window closes a non-repeatable field only once", async () => {
    const { store } = setup({
      modals: ["OtherModal", lcshModalName(propertyKey)],
    })
    await type("Methodology")
    fireEvent.click(saveAndCloseButton())
    expect(store.getState().editor.currentModal).toEqual(["OtherModal"])
  })

  it("Cancel closes without UPDATE_VALUE", async () => {
    const { store, actionsOf } = setup()
    await type("Methodology")
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(actionsOf("UPDATE_VALUE")).toHaveLength(0)
    expect(store.getState().editor.currentModal).toEqual([])
  })

  it("the close button closes without UPDATE_VALUE", async () => {
    const { store, actionsOf } = setup()
    await type("Methodology")
    fireEvent.click(screen.getByRole("button", { name: "Close" }))
    expect(actionsOf("UPDATE_VALUE")).toHaveLength(0)
    expect(store.getState().editor.currentModal).toEqual([])
  })

  it("Escape closes without UPDATE_VALUE", async () => {
    const { store, actionsOf } = setup()
    await type("Methodology")
    fireEvent.keyDown(input(), { key: "Escape" })
    expect(actionsOf("UPDATE_VALUE")).toHaveLength(0)
    expect(store.getState().editor.currentModal).toEqual([])
  })

  it("shows Searching... in groups while a search is pending", async () => {
    const search = deferred()
    searchLcshNaf.mockReturnValueOnce(search.promise)
    setup()
    await type("Methodology")
    expect(screen.getAllByText("Searching...").length).toBeGreaterThan(0)
    expect(screen.queryByText("No results")).not.toBeInTheDocument()
    await act(async () => {
      search.resolve({
        simple: { hits: [] },
        lcnaf: { hits: [] },
        complex: { hits: [] },
      })
    })
    expect(screen.queryByText("Searching...")).not.toBeInTheDocument()
    expect(screen.getAllByText("No results").length).toBeGreaterThan(0)
  })

  it("ignores results that arrive after cancel", async () => {
    const consoleError = jest.spyOn(console, "error")
    const search = deferred()
    const details = deferred()
    fetchLocDetails.mockReturnValue(details.promise)
    const { store, actions } = setup({ initialText: "Methodology" })
    await advance()
    // Highlight the Simple hit so its details are in flight
    fireEvent.keyDown(input(), { key: "ArrowDown" })
    fireEvent.keyDown(input(), { key: "ArrowDown" })
    expect(option("(Auth Hd)")).toHaveAttribute("aria-selected", "true")
    await advance(200)
    expect(fetchLocDetails).toHaveBeenCalledWith(
      "http://id.loc.gov/authorities/subjects/Methodology",
    )
    // And a second search in flight
    searchLcshNaf.mockReturnValueOnce(search.promise)
    await type("Methodologies")
    expect(searchLcshNaf).toHaveBeenCalledTimes(2)

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    await act(async () => {
      search.resolve({
        simple: { hits: [hitFor("Methodologies")] },
        lcnaf: { hits: [] },
        complex: { hits: [] },
      })
      details.resolve({})
    })
    await advance(1000)
    // React doesn't warn on a set state after unmount, so also check the late
    // details response was never parsed
    expect(detailsFor).not.toHaveBeenCalled()
    expect(consoleError).not.toHaveBeenCalled()
    expect(actions()).toEqual([{ type: "HIDE_MODAL" }])
    expect(store.getState().editor.currentModal).toEqual([])
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    consoleError.mockRestore()
  })

  it("does not show Search other authorities, even for mixed fields", () => {
    setup({ authorities: [lcsh, other] })
    expect(
      screen.queryByRole("button", { name: "Search other authorities" }),
    ).not.toBeInTheDocument()
  })

  it("moves the highlight with the arrow keys and chooses with Enter", async () => {
    setup()
    await type("Methodology")
    fireEvent.keyDown(input(), { key: "ArrowDown" })
    // The [Literal] row leads Simple
    expect(option("[Literal]")).toHaveAttribute("aria-selected", "true")
    fireEvent.keyDown(input(), { key: "ArrowDown" })
    expect(option("(Auth Hd)")).toHaveAttribute("aria-selected", "true")
    expect(input()).toHaveAttribute(
      "aria-activedescendant",
      option("(Auth Hd)").id,
    )
    fireEvent.keyDown(input(), { key: "Enter" })
    await advance()
    screen.getByRole("button", { name: "Remove Methodology" })
    expect(input()).toHaveValue("")
  })
})
