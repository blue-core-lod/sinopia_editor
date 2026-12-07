import {
  authoritiesOutsideLcsh,
  isLcshAuthority,
  isLcshLookup,
} from "utilities/lcshLookup"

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

describe("authoritiesOutsideLcsh()", () => {
  const lcsh = { uri: "urn:ld4p:qa:loc:collection_LCSHAuthorizedHeadings?" }
  const geonames = { uri: "urn:ld4p:qa:geonames_direct" }

  it("keeps only the authorities the LCSH modal doesn't search", () => {
    expect(authoritiesOutsideLcsh([lcsh, names, geonames])).toEqual([geonames])
  })

  it("is empty when the modal covers every authority", () => {
    expect(authoritiesOutsideLcsh([lcsh, names])).toEqual([])
  })

  it("is empty for no authorities", () => {
    expect(authoritiesOutsideLcsh(undefined)).toEqual([])
  })
})
