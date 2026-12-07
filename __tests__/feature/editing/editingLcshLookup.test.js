import { renderApp, createHistory } from "testUtils"
import { fireEvent, waitFor, screen } from "@testing-library/react"
import { featureSetup, resourceHeaderSelector } from "featureUtils"
import * as lookup from "utilities/Lookup"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

featureSetup()

const headingUri = "http://id.loc.gov/authorities/subjects/sh85023795"

const suggestResponse = {
  count: 1,
  hits: [
    {
      aLabel: "Children's literature",
      suggestLabel: "Children's literature",
      uri: headingUri,
      token: "sh85023795",
      more: {},
    },
  ],
}

const emptySuggestResponse = { count: 0, hits: [] }

const rdf = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
  xmlns:madsrdf="http://www.loc.gov/mads/rdf/v1#">
  <madsrdf:Topic rdf:about="${headingUri}">
    <madsrdf:authoritativeLabel xml:lang="en">Children's literature</madsrdf:authoritativeLabel>
  </madsrdf:Topic>
</rdf:RDF>`

// Subjects suggest returns the heading for Simple searches only; names and
// Complex searches return nothing.
const mockFetch = (url) => {
  if (url.endsWith(".rdf"))
    return Promise.resolve({ ok: true, text: () => Promise.resolve(rdf) })
  if (url.includes("suggest2")) {
    const isSimpleSubject =
      url.includes("/subjects/") && url.includes("rdftype=SimpleType")
    return Promise.resolve({
      ok: true,
      json: () =>
        Promise.resolve(
          isSimpleSubject ? suggestResponse : emptySuggestResponse,
        ),
    })
  }
  return Promise.reject(new Error(`Unexpected fetch: ${url}`))
}

const geonamesResult = {
  results: [{ uri: "https://sws.geonames.org/5368361/", label: "Los Angeles" }],
  totalHits: 1,
}

beforeEach(() => {
  global.fetch = jest.fn(mockFetch)
  lookup.getLookupResult = jest.fn().mockResolvedValue(geonamesResult)
})

afterEach(() => {
  delete global.fetch
})

const option = (text) =>
  screen.getAllByRole("option").find((li) => li.textContent.includes(text))

describe("editing an LCSH lookup", () => {
  const history = createHistory(["/editor/resourceTemplate:testing:lcshLookup"])

  const openModal = async () => {
    renderApp(null, history)

    await screen.findByText("Testing LCSH lookup", {
      selector: resourceHeaderSelector,
    })

    const input = screen.getByPlaceholderText(
      "Enter lookup query for Subject-Authorized LCSH term",
    )
    fireEvent.change(input, { target: { value: "Children" } })
    fireEvent.keyDown(input, { key: "Enter", code: 13, charCode: 13 })

    return screen.findByRole("dialog", { name: "Search LCSH" })
  }

  it("opens the modal with the typed text and saves the chosen heading", async () => {
    await openModal()
    expect(screen.getByRole("combobox", { name: "Search LCSH" })).toHaveValue(
      "Children",
    )

    // No inline lookup
    expect(screen.queryByTestId("Children lookup")).not.toBeInTheDocument()

    await waitFor(() =>
      expect(option("Children's literature (Auth Hd)")).toBeTruthy(),
    )
    fireEvent.click(option("Children's literature (Auth Hd)"))

    const saveAndClose = screen.getByRole("button", {
      name: "Save and close window",
    })
    await waitFor(() => expect(saveAndClose).toBeEnabled())
    fireEvent.click(saveAndClose)

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Search LCSH" }),
      ).not.toBeInTheDocument(),
    )
    expect(screen.getByTestId(`Link to ${headingUri}`)).toHaveAttribute(
      "href",
      headingUri,
    )
    expect(screen.getByText("Children's literature")).toHaveClass(
      "form-control",
    )
  })
})

describe("editing an LCSH lookup after saving a heading", () => {
  const history = createHistory(["/editor/resourceTemplate:testing:lcshLookup"])

  it("opens from the search button and stays open after a save", async () => {
    renderApp(null, history)

    await screen.findByText("Testing LCSH lookup", {
      selector: resourceHeaderSelector,
    })

    const input = screen.getByPlaceholderText(
      "Enter lookup query for Subject-Authorized LCSH term",
    )
    fireEvent.change(input, { target: { value: "Children" } })
    fireEvent.click(screen.getByTestId("Submit lookup"))
    await screen.findByRole("dialog", { name: "Search LCSH" })

    // Save keeps a repeatable field's modal open
    await waitFor(() =>
      expect(option("Children's literature (Auth Hd)")).toBeTruthy(),
    )
    fireEvent.click(option("Children's literature (Auth Hd)"))
    const save = screen.getByRole("button", { name: "Save" })
    await waitFor(() => expect(save).toBeEnabled())
    fireEvent.click(save)
    expect(
      screen.getByRole("dialog", { name: "Search LCSH" }),
    ).toBeInTheDocument()
    expect(screen.getByTestId(`Link to ${headingUri}`)).toBeInTheDocument()
    // The inline lookup never searches the field's other authorities
    expect(lookup.getLookupResult).not.toHaveBeenCalled()
  })
})

describe("searching an LCSH field's other authorities", () => {
  const history = createHistory(["/editor/resourceTemplate:testing:lcshLookup"])

  it("searches only the authorities the modal doesn't cover", async () => {
    renderApp(null, history)

    await screen.findByText("Testing LCSH lookup", {
      selector: resourceHeaderSelector,
    })

    const input = screen.getByPlaceholderText(
      "Enter lookup query for Subject-Authorized LCSH term",
    )
    // The hint says which control searches which authorities
    screen.getByText("Search or Enter: LOC Authorized Subjects (QA) - direct")
    screen.getByText("Search other authorities: Geonames - direct")
    expect(screen.queryByText(/Lookup with:/)).not.toBeInTheDocument()

    fireEvent.change(input, { target: { value: "Los Angeles" } })
    fireEvent.click(
      screen.getByRole("button", { name: "Search other authorities" }),
    )

    await screen.findByTestId("Los Angeles lookup")
    expect(
      screen.queryByRole("dialog", { name: "Search LCSH" }),
    ).not.toBeInTheDocument()
    await waitFor(() => expect(lookup.getLookupResult).toHaveBeenCalledTimes(1))
    expect(lookup.getLookupResult).toHaveBeenCalledWith(
      "Los Angeles",
      expect.objectContaining({ uri: "urn:ld4p:qa:geonames_direct" }),
      0,
    )
  })
})

describe("editing a non-LCSH lookup", () => {
  const history = createHistory(["/editor/test:resource:DiscogsLookup"])

  it("shows the inline lookup", async () => {
    lookup.getLookupResult = jest
      .fn()
      .mockResolvedValue({ results: [], totalHits: 0 })

    renderApp(null, history)

    await screen.findByText("Testing discogs lookup", {
      selector: resourceHeaderSelector,
    })

    const input = screen.getByPlaceholderText(
      "Enter lookup query for Instance of (lookup)",
    )
    fireEvent.change(input, { target: { value: "twain" } })
    fireEvent.keyDown(input, { key: "Enter", code: 13, charCode: 13 })

    screen.getByTestId("twain lookup")
    expect(
      screen.queryByRole("button", { name: "Search other authorities" }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(/Search or Enter:/)).not.toBeInTheDocument()
    expect(
      screen.queryByRole("dialog", { name: "Search LCSH" }),
    ).not.toBeInTheDocument()
    await waitFor(() => expect(lookup.getLookupResult).toHaveBeenCalledTimes(3))
  })
})
