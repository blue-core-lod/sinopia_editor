import { headingText, sameHeading, selectionFor } from "utilities/lcshSelection"

describe("headingText()", () => {
  it("joins chips and trimmed typed text with --", () => {
    expect(headingText(["Linguistics", "Research"], " Methodology ")).toBe(
      "Linguistics--Research--Methodology",
    )
  })

  it("is empty with nothing", () => {
    expect(headingText([], "")).toBe("")
  })
})

describe("sameHeading()", () => {
  it("matches across case, spacing and Unicode form", () => {
    expect(
      sameHeading(
        "Children’s literature--Authorship",
        "children’s literature -- authorship",
      ),
    ).toBe(true)
    expect(sameHeading("Café", "Café")).toBe(true)
  })

  it("rejects different headings", () => {
    expect(sameHeading("Cats", "Dogs")).toBe(false)
  })
})

describe("selectionFor()", () => {
  const complex = {
    kind: "complex",
    uri: "http://x/sh1",
    label: "Linguistics--Research",
  }
  const simple = { kind: "simple", uri: "http://x/sh2", label: "Cats" }

  it("selects the lone chip", () => {
    const chip = { label: "Cats", uri: "http://x/sh2", kind: "simple" }
    expect(
      selectionFor({ chips: [chip], typed: "", hits: [], chosen: null }),
    ).toEqual({ kind: "heading", uri: "http://x/sh2", label: "Cats" })
  })

  it("selects a matching complex hit for two chips", () => {
    expect(
      selectionFor({
        chips: [{ label: "Linguistics" }, { label: "Research" }],
        typed: "",
        hits: [complex],
        chosen: null,
      }),
    ).toEqual({ kind: "heading", uri: "http://x/sh1", label: complex.label })
  })

  it("matches chips plus typed text against complex hits", () => {
    expect(
      selectionFor({
        chips: [{ label: "Linguistics" }],
        typed: "research",
        hits: [complex],
        chosen: null,
      }),
    ).toEqual({ kind: "heading", uri: "http://x/sh1", label: complex.label })
  })

  it("matches a single typed term against simple hits", () => {
    expect(
      selectionFor({ chips: [], typed: "cats", hits: [simple], chosen: null }),
    ).toEqual({ kind: "heading", uri: "http://x/sh2", label: "Cats" })
  })

  it("is null when nothing matches", () => {
    expect(
      selectionFor({
        chips: [{ label: "A" }, { label: "B" }],
        typed: "",
        hits: [complex],
        chosen: null,
      }),
    ).toBeNull()
  })

  it("uses a chosen complex or hub hit", () => {
    const hub = { kind: "hub", uri: "http://x/hub", label: "A hub" }
    expect(
      selectionFor({ chips: [], typed: "", hits: [], chosen: complex }),
    ).toEqual({ kind: "heading", uri: "http://x/sh1", label: complex.label })
    expect(
      selectionFor({ chips: [], typed: "", hits: [], chosen: hub }),
    ).toEqual({ kind: "heading", uri: "http://x/hub", label: "A hub" })
  })

  it("returns literal text for a chosen literal", () => {
    expect(
      selectionFor({
        chips: [{ label: "A" }],
        typed: "b",
        hits: [],
        chosen: { kind: "literal" },
      }),
    ).toEqual({ kind: "literal", text: "A--b" })
  })
})
