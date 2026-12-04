import React from "react"
import { render, screen, waitFor, act } from "@testing-library/react"
import LcshDetailsPanel from "components/editor/inputs/lcsh/LcshDetailsPanel"
import fetchLocDetails, { detailsFor } from "utilities/LocDetails"

jest.mock("utilities/LocDetails")

const hit = {
  uri: "http://id.loc.gov/authorities/subjects/sh1",
  label: "Methodology",
  suggestLabel: "Methodology",
  kind: "simple",
}

const details = {
  label: "Methodology",
  id: "sh1",
  type: "Topic",
  uri: "https://id.loc.gov/authorities/subjects/sh1",
  notes: ["A note"],
  variants: ["Method"],
  sources: ["Source : cite"],
  lcClassification: ["Q180"],
  broader: ["Science"],
  extra: [{ property: "related", values: ["Thing"] }],
}

const deferred = () => {
  let resolve
  const promise = new Promise((res) => {
    resolve = res
  })
  return { promise, resolve }
}

const DEBOUNCE = 200

// Renders and lets the debounced details fetch fire
const renderPanel = async (h) => {
  const view = render(<LcshDetailsPanel hit={h} />)
  await act(async () => jest.advanceTimersByTime(DEBOUNCE))
  return view
}

describe("<LcshDetailsPanel />", () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()
    fetchLocDetails.mockResolvedValue({ raw: true })
    detailsFor.mockReturnValue(details)
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it("debounces the details fetch and cancels it when the hit changes", async () => {
    const { rerender } = render(<LcshDetailsPanel hit={hit} />)
    await act(async () => jest.advanceTimersByTime(DEBOUNCE - 1))
    expect(fetchLocDetails).not.toHaveBeenCalled()
    const other = { ...hit, uri: "http://id.loc.gov/other", label: "Other" }
    rerender(<LcshDetailsPanel hit={other} />)
    await act(async () => jest.advanceTimersByTime(DEBOUNCE - 1))
    expect(fetchLocDetails).not.toHaveBeenCalled()
    await act(async () => jest.advanceTimersByTime(1))
    expect(fetchLocDetails).toHaveBeenCalledTimes(1)
    expect(fetchLocDetails).toHaveBeenCalledWith(other.uri)
  })

  it("does not fetch when unmounted before the debounce fires", async () => {
    const { unmount } = render(<LcshDetailsPanel hit={hit} />)
    unmount()
    await act(async () => jest.advanceTimersByTime(DEBOUNCE * 2))
    expect(fetchLocDetails).not.toHaveBeenCalled()
  })

  it("fetches details and renders label, id, link and sections", async () => {
    await renderPanel(hit)
    expect(await screen.findByText("sh1")).toBeInTheDocument()
    expect(fetchLocDetails).toHaveBeenCalledWith(hit.uri)
    expect(detailsFor).toHaveBeenCalledWith({ raw: true }, "simple")
    expect(screen.getByText("Methodology")).toBeInTheDocument()
    expect(screen.getByText(/Topic -/)).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "view on id.loc.gov" }),
    ).toHaveAttribute("href", hit.uri)
    for (const text of [
      "Notes",
      "A note",
      "Variants",
      "Method",
      "Sources",
      "Source : cite",
      "LC Classification",
      "Q180",
      "Has Broader Authority",
      "Science",
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
  })

  it("puts extra details in a details element", async () => {
    await renderPanel(hit)
    const summary = await screen.findByText("Extra details")
    expect(screen.getByRole("group")).toContainElement(summary)
    expect(screen.getByText("Thing")).toBeInTheDocument()
  })

  it("omits empty sections", async () => {
    detailsFor.mockReturnValue({
      ...details,
      notes: [],
      variants: [],
      sources: [],
      lcClassification: [],
      broader: [],
      extra: [],
    })
    await renderPanel(hit)
    await screen.findByText("sh1")
    for (const text of ["Notes", "Variants", "Sources", "Extra details"]) {
      expect(screen.queryByText(text)).not.toBeInTheDocument()
    }
  })

  it("shows Details unavailable and the link on failure", async () => {
    fetchLocDetails.mockRejectedValue(new Error("boom"))
    await renderPanel(hit)
    expect(await screen.findByText("Details unavailable")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "view on id.loc.gov" }),
    ).toHaveAttribute("href", hit.uri)
  })

  it("shows context for hubs without fetching", () => {
    const hub = {
      uri: "http://id.loc.gov/resources/hubs/1",
      label: "A hub",
      suggestLabel: "A hub",
      kind: "hub",
      context: ["Creator: Someone"],
    }
    render(<LcshDetailsPanel hit={hub} />)
    expect(fetchLocDetails).not.toHaveBeenCalled()
    expect(screen.getByText("A hub")).toBeInTheDocument()
    expect(screen.getByText("Creator: Someone")).toBeInTheDocument()
  })

  it("ignores a response for a hit that is no longer current", async () => {
    const first = deferred()
    fetchLocDetails.mockReturnValueOnce(first.promise)
    detailsFor.mockImplementation((parsed) =>
      parsed.stale ? { ...details, label: "Stale", id: "stale" } : details,
    )
    const { rerender } = await renderPanel(hit)
    const other = { ...hit, uri: "http://id.loc.gov/other", label: "Other" }
    rerender(<LcshDetailsPanel hit={other} />)
    await act(async () => jest.advanceTimersByTime(DEBOUNCE))
    await screen.findByText("sh1")
    await act(async () => first.resolve({ stale: true }))
    await waitFor(() => expect(screen.queryByText("Stale")).toBeNull())
    expect(screen.getByText("sh1")).toBeInTheDocument()
  })
})
