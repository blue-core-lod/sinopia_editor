import {
  isLcshAuthority,
  isLcshLookup,
  otherAuthorities,
} from "utilities/lcshLookup"

const subjects = { uri: "urn:ld4p:qa:loc:subjects" }
const geonames = { uri: "urn:ld4p:qa:geonames_direct" }
const hubs = { uri: "urn:ld4p:qa:loc:hubs" }
const names = { uri: "urn:ld4p:qa:loc:names" }

describe("isLcshAuthority()", () => {
  it.each([
    "urn:ld4p:locsuggest:subjects:complex",
    "urn:ld4p:qa:loc:subjects",
    "urn:ld4p:qa:loc:collection_LCSHAuthorizedHeadings?",
  ])("is true for %s", (uri) => {
    expect(isLcshAuthority(uri)).toBe(true)
  })

  it.each([
    "urn:ld4p:qa:loc:names",
    "urn:ld4p:qa:geonames_direct",
    "urn:discogs",
  ])("is false for %s", (uri) => {
    expect(isLcshAuthority(uri)).toBe(false)
  })
})

describe("isLcshLookup()", () => {
  it("is true when any authority is LCSH", () => {
    expect(
      isLcshLookup([
        names,
        { uri: "urn:ld4p:qa:loc:collection_LCSHAuthorizedHeadings?" },
      ]),
    ).toBe(true)
  })

  it("is false when no authority is LCSH", () => {
    expect(isLcshLookup([names])).toBe(false)
  })

  it("is false for no authorities", () => {
    expect(isLcshLookup([])).toBe(false)
  })
})

describe("otherAuthorities()", () => {
  it("drops LCSH and Hubs authorities", () => {
    expect(otherAuthorities([subjects, geonames, hubs, names])).toEqual([
      geonames,
      names,
    ])
  })
})
