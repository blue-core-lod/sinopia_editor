import {
  searchLcshNaf,
  searchGeoSubdivisions,
  searchHubs,
} from "utilities/lcshSearch"
import suggest from "utilities/LocSuggest"
import { getLookupResult } from "utilities/Lookup"
import Config from "Config"

jest.mock("utilities/LocSuggest")
jest.mock("utilities/Lookup")

const hit = (aLabel, extra = {}) => ({
  aLabel,
  suggestLabel: aLabel,
  uri: `http://x/${aLabel}`,
  ...extra,
})

describe("searchLcshNaf()", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, "error").mockImplementation(() => {})
    suggest.mockResolvedValue({ hits: [hit("A")] })
  })

  it("queries simple and complex with the right text", async () => {
    await searchLcshNaf({
      typed: "Methodology",
      chips: ["Linguistics", "Research"],
    })
    expect(suggest).toHaveBeenCalledWith("Methodology", "SimpleType")
    expect(suggest).toHaveBeenCalledWith(
      "Linguistics--Research--Methodology",
      "ComplexSubject",
    )
    expect(suggest).toHaveBeenCalledWith(
      "Methodology",
      undefined,
      0,
      undefined,
      Config.locNamesSuggestBaseUrl,
    )
  })

  it("skips Simple and LCNAF when nothing is typed", async () => {
    await searchLcshNaf({ typed: " ", chips: ["a", "b"] })
    expect(suggest).toHaveBeenCalledTimes(1)
    expect(suggest).toHaveBeenCalledWith("a--b", "ComplexSubject")
  })

  it("returns empty Simple and LCNAF hits for short typed text", async () => {
    const result = await searchLcshNaf({ typed: "a", chips: [] })
    expect(result.simple).toEqual({ hits: [] })
    expect(result.lcnaf).toEqual({ hits: [] })
  })

  it("trims typed text sent to Simple", async () => {
    await searchLcshNaf({ typed: " cats ", chips: [] })
    expect(suggest).toHaveBeenCalledWith("cats", "SimpleType")
  })

  it("de-duplicates hits by uri, preferring the authorized form", async () => {
    suggest.mockResolvedValue({
      hits: [
        { uri: "http://x/1", aLabel: "Good", suggestLabel: "Bad USE Good" },
        { uri: "http://x/1", aLabel: "Good", suggestLabel: "Good" },
        { uri: "http://x/2", aLabel: "Other", suggestLabel: "Other" },
      ],
    })
    const result = await searchLcshNaf({ typed: "go", chips: [] })
    expect(result.simple.hits.map((h) => h.suggestLabel)).toEqual([
      "Good",
      "Other",
    ])
  })

  it("filters names by type", async () => {
    await searchLcshNaf({ typed: "xx", chips: [], nameFilter: "corp" })
    expect(suggest).toHaveBeenCalledWith(
      "xx",
      "CorporateName",
      0,
      undefined,
      Config.locNamesSuggestBaseUrl,
    )
  })

  it("auth filter omits hits that are references", async () => {
    suggest.mockImplementation((q, type, off, memberOf, base) =>
      Promise.resolve(
        base === Config.locNamesSuggestBaseUrl
          ? {
              hits: [
                hit("Good"),
                { ...hit("Bad"), suggestLabel: "Bad USE Good" },
              ],
            }
          : { hits: [] },
      ),
    )
    const result = await searchLcshNaf({
      typed: "xx",
      chips: [],
      nameFilter: "auth",
    })
    expect(result.lcnaf.hits.map((h) => h.label)).toEqual(["Good"])
    expect(result.lcnaf.hits[0].kind).toBe("lcnaf")
  })

  it("marks general subdivisions", async () => {
    suggest.mockResolvedValue({
      hits: [
        hit("Sub", {
          more: {
            collections: ["http://id.loc.gov/x/collection_Subdivisions"],
          },
        }),
      ],
    })
    const result = await searchLcshNaf({ typed: "xx", chips: [] })
    expect(result.simple.hits[0].kind).toBe("subdiv")
  })

  it("drops one failed group", async () => {
    suggest.mockImplementation((q, type) =>
      type === "ComplexSubject"
        ? Promise.reject(new Error("boom"))
        : Promise.resolve({ hits: [hit("A")] }),
    )
    const result = await searchLcshNaf({ typed: "xx", chips: [] })
    expect(result.complex).toEqual({ error: "Couldn't search Complex" })
    expect(result.simple.hits).toHaveLength(1)
  })
})

describe("searchGeoSubdivisions()", () => {
  it("uses the geo memberOf", async () => {
    suggest.mockResolvedValue({ hits: [hit("Paris")] })
    const group = await searchGeoSubdivisions("Par")
    expect(suggest).toHaveBeenCalledWith(
      "Par",
      undefined,
      0,
      "http://id.loc.gov/authorities/subjects/collection_GeographicSubdivisions",
    )
    expect(group.hits[0].kind).toBe("geo")
  })

  it("reports an error", async () => {
    suggest.mockRejectedValue(new Error("x"))
    expect(await searchGeoSubdivisions("Par")).toEqual({
      error: "Couldn't search Geo Subdiv.",
    })
  })
})

describe("searchHubs()", () => {
  it("maps QA results to hub hits with context", async () => {
    getLookupResult.mockResolvedValue({
      results: [{ uri: "http://h/1", label: "Hub", context: [{ a: 1 }] }],
    })
    const group = await searchHubs("hub")
    expect(getLookupResult).toHaveBeenCalledWith(
      "hub",
      expect.objectContaining({ uri: "urn:ld4p:qa:loc:hubs" }),
      0,
    )
    expect(group.hits).toEqual([
      {
        uri: "http://h/1",
        label: "Hub",
        suggestLabel: "Hub",
        kind: "hub",
        context: [{ a: 1 }],
      },
    ])
  })

  it("reports an error result", async () => {
    getLookupResult.mockResolvedValue({ error: "bad" })
    expect(await searchHubs("hub")).toEqual({ error: "Couldn't search Hubs" })
  })
})
