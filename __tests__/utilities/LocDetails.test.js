import fetchLocDetails, { detailsFor } from "utilities/LocDetails"

const SUBJECTS = "http://id.loc.gov/authorities/subjects/"

const SIMPLE_RDF = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF
  xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
  xmlns:madsrdf="http://www.loc.gov/mads/rdf/v1#"
  xmlns:skos="http://www.w3.org/2004/02/skos/core#"
>
  <madsrdf:Topic rdf:about="http://id.loc.gov/authorities/subjects/sh85105062">
    <madsrdf:authoritativeLabel>Potatoes</madsrdf:authoritativeLabel>
    <skos:prefLabel>Potatoes</skos:prefLabel>
    <madsrdf:note>Includes works on the potato plant and its uses.</madsrdf:note>
  </madsrdf:Topic>
</rdf:RDF>`

const NESTED_RDF = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF
  xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
  xmlns:madsrdf="http://www.loc.gov/mads/rdf/v1#"
  xmlns:skos="http://www.w3.org/2004/02/skos/core#"
>
  <madsrdf:ComplexSubject rdf:about="http://id.loc.gov/authorities/subjects/sh2008110277">
    <madsrdf:authoritativeLabel>Puppets--Political aspects</madsrdf:authoritativeLabel>
    <madsrdf:componentList>
      <rdf:Description>
        <rdf:first rdf:resource="http://id.loc.gov/authorities/subjects/sh85105062"/>
      </rdf:Description>
    </madsrdf:componentList>
  </madsrdf:ComplexSubject>
</rdf:RDF>`

const MULTIPLE_LABELS_RDF = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF
  xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
  xmlns:madsrdf="http://www.loc.gov/mads/rdf/v1#"
>
  <madsrdf:Topic rdf:about="http://id.loc.gov/authorities/subjects/sh85105062">
    <madsrdf:variantLabel>Potato</madsrdf:variantLabel>
    <madsrdf:variantLabel>Irish potato</madsrdf:variantLabel>
    <madsrdf:authoritativeLabel>Potatoes</madsrdf:authoritativeLabel>
  </madsrdf:Topic>
</rdf:RDF>`

const MULTIPLE_RESOURCES_RDF = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF
  xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
  xmlns:madsrdf="http://www.loc.gov/mads/rdf/v1#"
>
  <madsrdf:Topic rdf:about="http://id.loc.gov/authorities/subjects/sh85105062">
    <madsrdf:authoritativeLabel>Potatoes</madsrdf:authoritativeLabel>
  </madsrdf:Topic>
  <madsrdf:Topic rdf:about="http://id.loc.gov/authorities/subjects/sh85105063">
    <madsrdf:authoritativeLabel>Potato chips</madsrdf:authoritativeLabel>
  </madsrdf:Topic>
</rdf:RDF>`

const mockRdfResponse = (xmlText) =>
  jest.fn().mockResolvedValue({
    ok: true,
    text: () => Promise.resolve(xmlText),
  })

const originalFetch = global.fetch
afterEach(() => {
  global.fetch = originalFetch
})

describe("fetchLocDetails()", () => {
  afterEach(() => jest.restoreAllMocks())

  it("fetches the correct URL", async () => {
    global.fetch = mockRdfResponse(SIMPLE_RDF)

    await fetchLocDetails(`${SUBJECTS}sh85105062`)

    expect(global.fetch).toHaveBeenCalledWith(
      "https://id.loc.gov/authorities/subjects/sh85105062.rdf",
    )
  })

  it("leaves an https URI alone", async () => {
    global.fetch = mockRdfResponse(SIMPLE_RDF)

    await fetchLocDetails("https://id.loc.gov/authorities/subjects/sh85105062")

    expect(global.fetch).toHaveBeenCalledWith(
      "https://id.loc.gov/authorities/subjects/sh85105062.rdf",
    )
  })

  it("strips namespace prefixes from element and attribute names", async () => {
    global.fetch = mockRdfResponse(SIMPLE_RDF)

    const result = await fetchLocDetails(`${SUBJECTS}sh85105062`)

    expect(result.type).toBe("Topic")
    expect(result.about).toBe(
      "http://id.loc.gov/authorities/subjects/sh85105062",
    )
    expect(result.authoritativeLabel).toBe("Potatoes")
    expect(result.prefLabel).toBe("Potatoes")
    expect(result.note).toBe("Includes works on the potato plant and its uses.")
  })

  it("collects repeated sibling elements into an array", async () => {
    global.fetch = mockRdfResponse(MULTIPLE_LABELS_RDF)

    const result = await fetchLocDetails(`${SUBJECTS}sh85105062`)

    expect(result.variantLabel).toEqual(["Potato", "Irish potato"])
    expect(result.authoritativeLabel).toBe("Potatoes")
  })

  it("preserves hierarchy for nested elements", async () => {
    global.fetch = mockRdfResponse(NESTED_RDF)

    const result = await fetchLocDetails(`${SUBJECTS}sh2008110277`)

    expect(result.type).toBe("ComplexSubject")
    expect(result.authoritativeLabel).toBe("Puppets--Political aspects")
    expect(result.componentList).toEqual({
      Description: {
        first: {
          resource: "http://id.loc.gov/authorities/subjects/sh85105062",
        },
      },
    })
  })

  it("returns a single object when the RDF has one top-level resource", async () => {
    global.fetch = mockRdfResponse(SIMPLE_RDF)

    const result = await fetchLocDetails(`${SUBJECTS}sh85105062`)

    expect(Array.isArray(result)).toBe(false)
    expect(result).toHaveProperty("authoritativeLabel")
  })

  it("returns an array when the RDF has multiple top-level resources", async () => {
    global.fetch = mockRdfResponse(MULTIPLE_RESOURCES_RDF)

    const result = await fetchLocDetails(`${SUBJECTS}sh85105062`)

    expect(Array.isArray(result)).toBe(true)
    expect(result).toHaveLength(2)
    expect(result[0].authoritativeLabel).toBe("Potatoes")
    expect(result[1].authoritativeLabel).toBe("Potato chips")
  })

  it("throws on non-ok response", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {})
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      statusText: "Not Found",
    })

    await expect(fetchLocDetails(`${SUBJECTS}sh9999999`)).rejects.toThrow(
      "LOC details returned Not Found",
    )
  })

  it("throws on fetch failure", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {})
    global.fetch = jest.fn().mockRejectedValue(new Error("Network error"))

    await expect(fetchLocDetails(`${SUBJECTS}sh85105062`)).rejects.toThrow(
      "Network error",
    )
  })
})

const DETAILS_RDF = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF
  xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
  xmlns:madsrdf="http://www.loc.gov/mads/rdf/v1#"
  xmlns:skos="http://www.w3.org/2004/02/skos/core#"
  xmlns:xml="http://www.w3.org/XML/1998/namespace"
>
  <madsrdf:Topic rdf:about="http://id.loc.gov/authorities/subjects/sh85023598">
    <madsrdf:authoritativeLabel xml:lang="en">Cyclones</madsrdf:authoritativeLabel>
    <madsrdf:note>Use for general works.</madsrdf:note>
    <madsrdf:editorialNote>Editorial remark.</madsrdf:editorialNote>
    <madsrdf:hasVariant>
      <madsrdf:Topic>
        <madsrdf:variantLabel xml:lang="en">Cyclonic storms</madsrdf:variantLabel>
      </madsrdf:Topic>
    </madsrdf:hasVariant>
    <madsrdf:hasSource>
      <madsrdf:Source>
        <madsrdf:citationStatus>found</madsrdf:citationStatus>
        <madsrdf:citationSource>97122054: Subject guide</madsrdf:citationSource>
      </madsrdf:Source>
    </madsrdf:hasSource>
    <madsrdf:hasBroaderAuthority>
      <madsrdf:Topic rdf:about="http://id.loc.gov/authorities/subjects/sh85141000">
        <madsrdf:authoritativeLabel>Storms</madsrdf:authoritativeLabel>
      </madsrdf:Topic>
    </madsrdf:hasBroaderAuthority>
    <madsrdf:classification>QC945</madsrdf:classification>
    <madsrdf:isMemberOfMADSScheme rdf:resource="http://id.loc.gov/authorities/subjects"/>
  </madsrdf:Topic>
</rdf:RDF>`

const SPARSE_RDF = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF
  xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
  xmlns:madsrdf="http://www.loc.gov/mads/rdf/v1#"
>
  <madsrdf:Topic rdf:about="http://id.loc.gov/authorities/subjects/sh1">
    <madsrdf:authoritativeLabel>Bare</madsrdf:authoritativeLabel>
  </madsrdf:Topic>
</rdf:RDF>`

const URI = `${SUBJECTS}sh85023598`

const parse = async (xml, uri = URI) => {
  global.fetch = mockRdfResponse(xml)
  return fetchLocDetails(uri)
}

describe("detailsFor()", () => {
  it("maps label, id, uri and kind-based type", async () => {
    const d = detailsFor(await parse(DETAILS_RDF), "simple")
    expect(d.label).toBe("Cyclones")
    expect(d.id).toBe("sh85023598")
    expect(d.uri).toBe(URI)
    expect(d.type).toBe("Topic")
  })

  it("derives type from kind, not rdf:type", async () => {
    const parsed = await parse(DETAILS_RDF)
    expect(detailsFor(parsed, "complex").type).toBe("Complex Subject")
    expect(detailsFor(parsed, "lcnaf").type).toBe("Name")
  })

  it("puts note and editorialNote in notes", async () => {
    const d = detailsFor(await parse(DETAILS_RDF), "simple")
    expect(d.notes).toEqual(["Use for general works.", "Editorial remark."])
  })

  it("finds variants wrapped in a typed element, keeping xml:lang text", async () => {
    const d = detailsFor(await parse(DETAILS_RDF), "simple")
    expect(d.variants).toEqual(["Cyclonic storms"])
  })

  it("prefixes sources with their citation status", async () => {
    const d = detailsFor(await parse(DETAILS_RDF), "simple")
    expect(d.sources).toEqual(["found : 97122054: Subject guide"])
  })

  it("maps broader authority labels and LC classification", async () => {
    const d = detailsFor(await parse(DETAILS_RDF), "simple")
    expect(d.broader).toEqual(["Storms"])
    expect(d.lcClassification).toEqual(["QC945"])
  })

  it("sends unmapped fields to extra", async () => {
    const d = detailsFor(await parse(DETAILS_RDF), "simple")
    expect(d.extra).toEqual([
      {
        property: "isMemberOfMADSScheme",
        values: ["http://id.loc.gov/authorities/subjects"],
      },
    ])
  })

  it("returns empty arrays for absent sections", async () => {
    const d = detailsFor(await parse(SPARSE_RDF), "simple")
    expect(d).toMatchObject({
      label: "Bare",
      notes: [],
      variants: [],
      sources: [],
      lcClassification: [],
      broader: [],
      extra: [],
    })
  })

  it("does not throw on empty or missing parsed data", () => {
    expect(detailsFor(undefined, "simple").notes).toEqual([])
    expect(detailsFor({}, "lcnaf").extra).toEqual([])
  })

  it("uses the first resource when several are returned", async () => {
    const d = detailsFor(await parse(MULTIPLE_RESOURCES_RDF), "simple")
    expect(d.label).toBe("Potatoes")
  })

  it("keeps extra meaningful on a realistic record", async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF
  xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
  xmlns:madsrdf="http://www.loc.gov/mads/rdf/v1#"
  xmlns:skos="http://www.w3.org/2004/02/skos/core#"
>
  <madsrdf:Topic rdf:about="http://id.loc.gov/authorities/subjects/sh1">
    <madsrdf:authoritativeLabel>Cyclones</madsrdf:authoritativeLabel>
    <skos:prefLabel>Cyclones</skos:prefLabel>
    <skos:related>
      <rdf:Description rdf:about="http://id.loc.gov/authorities/subjects/sh2">
        <skos:prefLabel>Hurricanes</skos:prefLabel>
      </rdf:Description>
    </skos:related>
    <madsrdf:hasCloseExternalAuthority rdf:resource="http://example.org/auth/1"/>
  </madsrdf:Topic>
</rdf:RDF>`
    const d = detailsFor(await parse(xml), "simple")
    expect(d.extra).toEqual([
      { property: "related", values: ["Hurricanes"] },
      {
        property: "hasCloseExternalAuthority",
        values: ["http://example.org/auth/1"],
      },
    ])
  })
})
