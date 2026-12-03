import React from "react"
import { createStore, renderComponent } from "testUtils"
import { screen, waitFor } from "@testing-library/react"
import { createState } from "stateUtils"
import * as sinopiaSearch from "sinopiaSearch"
import ResourceList from "components/editor/property/ResourceList"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

const propertyTemplateKey =
  "test:resource:SinopiaLookup > http://id.loc.gov/ontologies/bibframe/instanceOf"

const hubTemplate = {
  id: "bluecore:bf3:Hub",
  resourceLabel: "_Hub",
  resourceURI: "http://localhost:3000/resource/bluecore:bf3:Hub",
}

const renderWithAuthorities = (authorities) => {
  const state = createState({ hasResourceWithLookup: true })
  state.entities.propertyTemplates[propertyTemplateKey].authorities =
    authorities
  const property = state.entities.properties["i0SAJP-Zhd"]
  renderComponent(<ResourceList property={property} />, createStore(state))
}

describe("<ResourceList />", () => {
  beforeEach(() => {
    jest
      .spyOn(sinopiaSearch, "getTemplateSearchResults")
      .mockResolvedValue({ totalHits: 1, results: [hubTemplate] })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it("offers Hub templates for the LOC Hubs lookup", async () => {
    renderWithAuthorities([
      {
        uri: "urn:ld4p:qa:loc:hubs",
        label: "LOC BF Hubs (QA) - direct",
        authority: "loc",
        subauthority: "hubs",
        nonldLookup: true,
        type: "http://id.loc.gov/ontologies/bibframe/Hub",
      },
    ])

    expect(await screen.findByText("Create New")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "_Hub (bluecore:bf3:Hub)" }),
    ).toBeInTheDocument()
    expect(sinopiaSearch.getTemplateSearchResults).toHaveBeenCalledWith(
      "http://id.loc.gov/ontologies/bibframe/Hub",
    )
  })

  it("offers nothing for a lookup with no type", async () => {
    renderWithAuthorities([
      {
        uri: "urn:ld4p:qa:loc:works",
        label: "LOC BF Works (QA) - direct",
        authority: "loc",
        subauthority: "works",
        nonldLookup: true,
      },
    ])

    // waitFor lets the effect's (empty) search settle before asserting.
    await waitFor(() =>
      expect(sinopiaSearch.getTemplateSearchResults).not.toHaveBeenCalled(),
    )
    expect(screen.queryByText("Create New")).not.toBeInTheDocument()
  })
})
