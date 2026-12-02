import { renderHook, act } from "@testing-library/react"
import useLcshTypeahead from "hooks/useLcshTypeahead"
import {
  searchLcshNaf,
  searchGeoSubdivisions,
  searchHubs,
} from "utilities/lcshSearch"

jest.mock("utilities/lcshSearch")

const flush = () => act(async () => await Promise.resolve())
const advance = (ms) => act(async () => jest.advanceTimersByTime(ms))

const deferred = () => {
  let resolve
  const promise = new Promise((res) => {
    resolve = res
  })
  return { promise, resolve }
}

const result = (label) => ({
  simple: { hits: [{ label }] },
  lcnaf: { hits: [] },
  complex: { hits: [] },
})

describe("useLcshTypeahead", () => {
  beforeEach(() => {
    jest.useFakeTimers()
    searchLcshNaf.mockResolvedValue(result("one"))
    searchGeoSubdivisions.mockResolvedValue({ hits: [{ label: "geo" }] })
    searchHubs.mockResolvedValue({ hits: [{ label: "hub" }] })
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.resetAllMocks()
  })

  const render = (props) =>
    renderHook((p) => useLcshTypeahead(p), {
      initialProps: { tab: "lcsh", typed: "", chips: [], ...props },
    })

  it("searches 300 ms after typing stops", async () => {
    const { result: hook } = render({ typed: "cats" })
    await advance(299)
    expect(searchLcshNaf).not.toHaveBeenCalled()
    await advance(1)
    expect(searchLcshNaf).toHaveBeenCalledTimes(1)
    expect(searchLcshNaf).toHaveBeenCalledWith({
      typed: "cats",
      chips: [],
      nameFilter: "all",
    })
    await flush()
    expect(hook.current.groups).toEqual(result("one"))
    expect(hook.current.isLoading).toBe(false)
  })

  it("is loading from dispatch until resolution", async () => {
    const d = deferred()
    searchLcshNaf.mockReturnValue(d.promise)
    const { result: hook } = render({ typed: "cats" })
    await advance(300)
    expect(hook.current.isLoading).toBe(true)
    await act(async () => d.resolve(result("x")))
    expect(hook.current.isLoading).toBe(false)
  })

  it("does not search short queries", async () => {
    const { result: hook, rerender } = render({ typed: " a " })
    await advance(500)
    rerender({ tab: "lcsh", typed: "", chips: [] })
    await advance(500)
    expect(searchLcshNaf).not.toHaveBeenCalled()
    expect(hook.current.groups).toEqual({})
  })

  it("clears groups and cancels pending debounce when query becomes short", async () => {
    const { result: hook, rerender } = render({ typed: "cats" })
    await advance(300)
    await flush()
    expect(hook.current.groups).toEqual(result("one"))
    rerender({ tab: "lcsh", typed: "dogs", chips: [] })
    rerender({ tab: "lcsh", typed: "d", chips: [] })
    expect(hook.current.groups).toEqual({})
    await advance(500)
    expect(searchLcshNaf).toHaveBeenCalledTimes(1)
  })

  it("searches with one chip and no typed text", async () => {
    render({ chips: ["A"] })
    await advance(300)
    expect(searchLcshNaf).toHaveBeenCalledWith({
      typed: "",
      chips: ["A"],
      nameFilter: "all",
    })
  })

  it("does not search other tabs on chips alone", async () => {
    render({ tab: "geo", chips: ["A"] })
    await advance(500)
    expect(searchGeoSubdivisions).not.toHaveBeenCalled()
  })

  it("searches with 2+ chips and no typed text", async () => {
    render({ chips: ["A", "B"] })
    await advance(300)
    expect(searchLcshNaf).toHaveBeenCalledWith({
      typed: "",
      chips: ["A", "B"],
      nameFilter: "all",
    })
  })

  it("drops stale responses", async () => {
    const first = deferred()
    const second = deferred()
    searchLcshNaf
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const { result: hook, rerender } = render({ typed: "cat" })
    await advance(300)
    rerender({ tab: "lcsh", typed: "cats", chips: [] })
    await advance(300)
    await act(async () => second.resolve(result("second")))
    await act(async () => first.resolve(result("first")))
    expect(hook.current.groups).toEqual(result("second"))
    expect(hook.current.isLoading).toBe(false)
  })

  it("re-queries when nameFilter changes", async () => {
    const { rerender } = render({ typed: "cats" })
    await advance(300)
    rerender({ tab: "lcsh", typed: "cats", chips: [], nameFilter: "person" })
    await advance(299)
    expect(searchLcshNaf).toHaveBeenCalledTimes(1)
    await advance(1)
    expect(searchLcshNaf).toHaveBeenCalledTimes(2)
    expect(searchLcshNaf).toHaveBeenLastCalledWith({
      typed: "cats",
      chips: [],
      nameFilter: "person",
    })
    await flush()
  })

  it("calls only searchHubs on the hubs tab", async () => {
    const { result: hook } = render({ tab: "hubs", typed: "cats" })
    await advance(300)
    await flush()
    expect(searchHubs).toHaveBeenCalledWith("cats")
    expect(searchLcshNaf).not.toHaveBeenCalled()
    expect(searchGeoSubdivisions).not.toHaveBeenCalled()
    expect(hook.current.groups).toEqual({ hubs: { hits: [{ label: "hub" }] } })
  })

  it("calls only searchGeoSubdivisions on the geo tab", async () => {
    const { result: hook } = render({ tab: "geo", typed: "cats" })
    await advance(300)
    await flush()
    expect(searchGeoSubdivisions).toHaveBeenCalledWith("cats")
    expect(searchLcshNaf).not.toHaveBeenCalled()
    expect(hook.current.groups).toEqual({ geo: { hits: [{ label: "geo" }] } })
  })

  it("shows an error group per expected key when a search rejects", async () => {
    searchLcshNaf.mockRejectedValue(new Error("boom"))
    searchHubs.mockRejectedValue(new Error("boom"))
    const { result: hook, rerender } = render({ typed: "cats" })
    await advance(300)
    await flush()
    expect(hook.current.isLoading).toBe(false)
    expect(hook.current.groups).toEqual({
      simple: { error: "Couldn't search Simple" },
      lcnaf: { error: "Couldn't search LCNAF" },
      complex: { error: "Couldn't search Complex" },
    })
    rerender({ tab: "hubs", typed: "cats", chips: [] })
    await advance(300)
    await flush()
    expect(hook.current.isLoading).toBe(false)
    expect(hook.current.groups).toEqual({
      hubs: { error: "Couldn't search Hubs" },
    })
  })

  it("drops a previous tab's response that lands during the next debounce", async () => {
    const first = deferred()
    searchLcshNaf.mockReturnValueOnce(first.promise)
    const { result: hook, rerender } = render({ typed: "cats" })
    await advance(300)
    rerender({ tab: "geo", typed: "cats", chips: [] })
    await advance(100)
    await act(async () => first.resolve(result("stale")))
    expect(hook.current.groups).toEqual({})
    await advance(200)
    await flush()
    expect(hook.current.groups).toEqual({ geo: { hits: [{ label: "geo" }] } })
  })

  it("does not search when unmounted before the debounce fires", async () => {
    const { unmount } = render({ typed: "cats" })
    await advance(100)
    unmount()
    await advance(500)
    expect(searchLcshNaf).not.toHaveBeenCalled()
  })
})
