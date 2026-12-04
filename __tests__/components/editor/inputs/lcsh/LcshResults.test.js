import React from "react"
import { render, screen, within, fireEvent } from "@testing-library/react"
import LcshResults, {
  resultRows,
  rowKey,
  nextRow,
  optionId,
} from "components/editor/inputs/lcsh/LcshResults"

const hit = (n, kind, extra = {}) => ({
  uri: `http://id.loc.gov/${n}`,
  label: n,
  suggestLabel: `${n} suggest`,
  kind,
  ...extra,
})
const simple = hit("Methodology", "simple")
const sub = hit("Research", "subdiv")
const name = hit("Smith", "lcnaf")
const complex = hit("Linguistics--Awards", "complex")

const lcshGroups = {
  simple: { hits: [simple, sub] },
  lcnaf: { hits: [name] },
  complex: { hits: [complex] },
}

const rowWith = (text) =>
  screen
    .getAllByRole("option")
    .find((li) => within(li).queryByText(text, { exact: false }))

describe("<LcshResults />", () => {
  const setup = (props = {}) => {
    const handlers = {
      onNameFilterChange: jest.fn(),
      onChoose: jest.fn(),
    }
    render(
      <LcshResults
        tab="lcsh"
        groups={lcshGroups}
        nameFilter="all"
        highlightedKey={undefined}
        listboxId="lb"
        selection={null}
        literalText=""
        {...handlers}
        {...props}
      />,
    )
    return handlers
  }

  it("renders Simple, LCNAF and Complex groups in order with tags", () => {
    setup()
    const headings = screen
      .getAllByRole("heading")
      .map((h) => h.textContent.trim())
    expect(headings).toEqual(["Simple", "LCNAF", "Complex"])
    expect(screen.getByText("Methodology suggest")).toBeInTheDocument()
    expect(screen.getByText("(Auth Hd)")).toBeInTheDocument()
    expect(screen.getByText("(SubDiv)")).toBeInTheDocument()
    expect(screen.getByText("[LCNAF]")).toBeInTheDocument()
  })

  it("marks the active LCNAF filter and reports changes", () => {
    const { onNameFilterChange } = setup({ nameFilter: "person" })
    expect(screen.getByRole("button", { name: "person" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    expect(screen.getByRole("button", { name: "all" })).toHaveAttribute(
      "aria-pressed",
      "false",
    )
    fireEvent.click(screen.getByRole("button", { name: "corp" }))
    expect(onNameFilterChange).toHaveBeenCalledWith("corp")
  })

  it("shows a [Literal] row in Simple that chooses on click", () => {
    const { onChoose } = setup({ literalText: "My text" })
    expect(screen.getByText("[Literal]")).toBeInTheDocument()
    fireEvent.click(screen.getByText("My text"))
    expect(onChoose).toHaveBeenCalledWith({ kind: "literal", label: "My text" })
  })

  it("hides the [Literal] row when literalText is empty", () => {
    setup()
    expect(screen.queryByText("[Literal]")).not.toBeInTheDocument()
  })

  it("shows ✓ Selected on the selected heading row", () => {
    setup({ selection: { kind: "heading", uri: complex.uri, label: "x" } })
    const row = rowWith("Linguistics--Awards suggest")
    expect(within(row).getByText("✓ Selected")).toBeInTheDocument()
    expect(screen.getAllByText("✓ Selected")).toHaveLength(1)
  })

  it("shows ✓ Selected on the literal row for a literal selection", () => {
    setup({
      selection: { kind: "literal", text: "My text" },
      literalText: "My text",
    })
    const row = rowWith("[Literal]")
    expect(within(row).getByText("✓ Selected")).toBeInTheDocument()
  })

  it("shows Select only on the highlighted row and chooses from it once", () => {
    const { onChoose } = setup({ highlightedKey: rowKey(sub) })
    const buttons = screen.getAllByRole("button", { name: "Select" })
    expect(buttons).toHaveLength(1)
    fireEvent.click(buttons[0])
    expect(onChoose).toHaveBeenCalledTimes(1)
    expect(onChoose).toHaveBeenCalledWith(sub)
  })

  it("chooses a row on click", () => {
    const { onChoose } = setup()
    fireEvent.click(screen.getByText("Smith suggest"))
    expect(onChoose).toHaveBeenCalledWith(name)
  })

  it("is a labelled listbox of options with aria-selected on the highlight", () => {
    setup({ highlightedKey: rowKey(simple) })
    const box = screen.getByRole("listbox", { name: "Search results" })
    expect(box).toHaveAttribute("id", "lb")
    expect(screen.getAllByRole("option")).toHaveLength(4)
    expect(rowWith("Methodology suggest")).toHaveAttribute(
      "aria-selected",
      "true",
    )
    expect(rowWith("Smith suggest")).toHaveAttribute("aria-selected", "false")
    expect(rowWith("Methodology suggest")).toHaveAttribute(
      "id",
      optionId("lb", simple),
    )
  })

  it("highlights only the row in the group whose key matches", () => {
    const dup = { ...complex, uri: simple.uri }
    setup({
      groups: { ...lcshGroups, complex: { hits: [dup] } },
      highlightedKey: rowKey(simple),
    })
    expect(
      screen
        .getAllByRole("option")
        .filter((o) => o.getAttribute("aria-selected") === "true"),
    ).toHaveLength(1)
  })

  it("scrolls the highlighted row into view", () => {
    const scroll = jest.fn()
    Element.prototype.scrollIntoView = scroll
    try {
      setup({ highlightedKey: rowKey(sub) })
      expect(scroll).toHaveBeenCalledWith({ block: "nearest" })
    } finally {
      delete Element.prototype.scrollIntoView
    }
  })

  it("keeps the name filters outside the listbox and tabbable", () => {
    setup()
    const box = screen.getByRole("listbox", { name: "Search results" })
    const filters = screen.getByRole("group", { name: "Name filters" })
    expect(box).not.toContainElement(filters)
    expect(screen.getByRole("button", { name: "person" })).not.toHaveAttribute(
      "tabindex",
    )
  })

  it("marks only the first row for a uri listed in two groups", () => {
    const dup = { ...name, uri: simple.uri }
    setup({
      groups: { ...lcshGroups, lcnaf: { hits: [dup] } },
      selection: { kind: "heading", uri: simple.uri, label: "x" },
    })
    expect(screen.getAllByText("✓ Selected")).toHaveLength(1)
    expect(
      within(rowWith("Methodology suggest")).getByText("✓ Selected"),
    ).toBeInTheDocument()
  })

  it("shows an error group message", () => {
    setup({
      groups: { ...lcshGroups, complex: { error: "Couldn't search Complex" } },
    })
    expect(screen.getByText("Couldn't search Complex")).toBeInTheDocument()
    expect(screen.getByText("Methodology suggest")).toBeInTheDocument()
  })

  it("shows No results for an empty group", () => {
    setup({ groups: { ...lcshGroups, lcnaf: { hits: [] } } })
    expect(screen.getByText("No results")).toBeInTheDocument()
  })

  it("renders the single group for the Geo tab", () => {
    const geo = hit("France", "geo")
    setup({ tab: "geo", groups: { geo: { hits: [geo] } } })
    expect(screen.getByText("France suggest")).toBeInTheDocument()
    expect(screen.queryByText("LCNAF")).not.toBeInTheDocument()
  })

  it("renders the single group for the Hubs tab", () => {
    const hub = hit("A hub", "hub")
    setup({ tab: "hubs", groups: { hubs: { hits: [hub] } } })
    expect(screen.getByText("A hub suggest")).toBeInTheDocument()
  })

  it("shows Searching... instead of No results while loading", () => {
    setup({ groups: { simple: { hits: [simple] } }, isLoading: true })
    expect(screen.getAllByText("Searching...")).toHaveLength(2)
    expect(screen.queryByText("No results")).not.toBeInTheDocument()
  })

  it("still shows an error for a group while loading", () => {
    setup({
      groups: { simple: { error: "Couldn't search Simple" } },
      isLoading: true,
    })
    expect(screen.getByText("Couldn't search Simple")).toBeInTheDocument()
  })

  it("shows No results when not loading", () => {
    setup({ groups: {} })
    expect(screen.getAllByText("No results")).toHaveLength(3)
  })
})

describe("row helpers", () => {
  const groups = {
    simple: { hits: [simple, sub] },
    lcnaf: { hits: [name] },
    complex: { error: "Couldn't search Complex" },
  }

  it("resultRows lists rows in display order with the literal first", () => {
    expect(resultRows("lcsh", groups, "txt")).toEqual([
      { kind: "literal", label: "txt" },
      simple,
      sub,
      name,
    ])
    expect(resultRows("lcsh", groups, "")).toEqual([simple, sub, name])
    expect(resultRows("hubs", { hubs: { hits: [name] } }, "x")).toEqual([name])
  })

  it("rowKey combines kind and uri; literal is literal", () => {
    expect(rowKey(simple)).toBe(`simple-${simple.uri}`)
    expect(rowKey({ kind: "literal", label: "a" })).toBe("literal")
  })

  it("nextRow clamps and starts at the first row", () => {
    const rows = [simple, sub, name]
    expect(nextRow(rows, undefined, 1)).toBe(simple)
    expect(nextRow(rows, undefined, -1)).toBe(simple)
    expect(nextRow(rows, rowKey(simple), 1)).toBe(sub)
    expect(nextRow(rows, rowKey(name), 1)).toBe(name)
    expect(nextRow(rows, rowKey(simple), -1)).toBe(simple)
    expect(nextRow([], undefined, 1)).toBeUndefined()
  })
})
