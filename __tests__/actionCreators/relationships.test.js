import {
  loadRelationships,
  loadSearchRelationships,
} from "actionCreators/relationships"
import * as sinopiaApi from "sinopiaApi"
import configureMockStore from "redux-mock-store"
import { thunk } from "redux-thunk"
import { createState } from "stateUtils"
import { datasetFromJsonld, datasetFromN3 } from "utilities/Utilities"
import instanceWithRefs from "../__resource_fixtures__/instance_with_refs.json"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

const mockStore = configureMockStore([thunk])

const uri =
  "http://localhost:3000/resource/a5c5f4c0-e7cd-4ca5-a20f-2a37fe1080d5"

describe("loadRelationships()", () => {
  const BF = "http://id.loc.gov/ontologies/bibframe/"
  const workUri = "http://localhost:3000/works/w1"
  const instanceUri = (id) => `http://localhost:3000/instances/${id}`

  it("records the Blue Core refs of the resource's own unused triples", async () => {
    const store = mockStore(createState())
    const unusedDataset = await datasetFromN3(
      [
        `<${workUri}> <${BF}hasInstance> <${instanceUri("i1")}> .`,
        `<${workUri}> <${BF}hasInstance> <${instanceUri("i2")}> .`,
        // Another subject's, and one outside Blue Core
        `<http://localhost:3000/works/other> <${BF}hasInstance> <${instanceUri("i3")}> .`,
        `<${workUri}> <${BF}hasInstance> <http://id.loc.gov/instances/i4> .`,
      ].join("\n"),
    )

    store.dispatch(loadRelationships("w1", workUri, unusedDataset))

    expect(store.getActions()).toHaveAction("SET_RELATIONSHIPS", {
      resourceKey: "w1",
      relationships: {
        bfAdminMetadataRefs: [],
        bfItemRefs: [],
        bfInstanceRefs: [instanceUri("i1"), instanceUri("i2")],
        bfWorkRefs: [],
      },
    })
  })

  it("records nothing without unused triples or a uri", async () => {
    const store = mockStore(createState())
    const unusedDataset = await datasetFromN3(
      `<${workUri}> <${BF}hasInstance> <${instanceUri("i1")}> .`,
    )

    store.dispatch(loadRelationships("w1", workUri, null))
    store.dispatch(loadRelationships("w1", null, unusedDataset))

    expect(store.getActions()).toHaveLength(0)
  })
})

describe("loadSearchRelationships()", () => {
  it("fetches resource and dispatches refs extracted from BIBFRAME predicates", async () => {
    const dataset = await datasetFromJsonld(instanceWithRefs)
    sinopiaApi.fetchResource = jest.fn().mockResolvedValue([dataset, {}])

    const store = mockStore(createState())
    await store.dispatch(loadSearchRelationships(uri))

    const actions = store.getActions()
    expect(actions).toHaveLength(1)
    expect(actions).toHaveAction("SET_SEARCH_RELATIONSHIPS", {
      uri,
      relationships: {
        bfAdminMetadataRefs: [],
        bfItemRefs: [],
        bfInstanceRefs: [],
        bfWorkRefs: [
          "http://localhost:3000/resource/f6ee6410-5206-492b-8e48-3b6333010c33",
        ],
      },
    })

    expect(sinopiaApi.fetchResource).toHaveBeenCalledWith(uri)
  })

  it("omits refs to non-Blue Core (external) resources", async () => {
    const jsonld = [
      {
        "@id": "http://localhost:3000/resource/instance-with-items",
        "@type": ["http://id.loc.gov/ontologies/bibframe/Instance"],
        "http://id.loc.gov/ontologies/bibframe/hasItem": [
          { "@id": "http://localhost:3000/resource/blue-core-item" },
          { "@id": "http://id.loc.gov/resources/items/14300125" },
        ],
      },
    ]
    const dataset = await datasetFromJsonld(jsonld)
    sinopiaApi.fetchResource = jest.fn().mockResolvedValue([dataset, {}])

    const store = mockStore(createState())
    await store.dispatch(loadSearchRelationships(uri))

    expect(store.getActions()).toHaveAction("SET_SEARCH_RELATIONSHIPS", {
      uri,
      relationships: {
        bfAdminMetadataRefs: [],
        bfItemRefs: ["http://localhost:3000/resource/blue-core-item"],
        bfInstanceRefs: [],
        bfWorkRefs: [],
      },
    })
  })

  describe("when fetchResource errors", () => {
    it("silently handles error", async () => {
      sinopiaApi.fetchResource = jest.fn().mockRejectedValue(new Error("Ooops"))

      const store = mockStore(createState())
      const result = await store.dispatch(loadSearchRelationships(uri))

      expect(result).toBe(false)
      expect(store.getActions()).toHaveLength(0)
    })
  })
})
