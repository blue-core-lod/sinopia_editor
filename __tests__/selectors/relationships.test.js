import { createState } from "stateUtils"
import {
  selectRelationships,
  hasRelationships,
  hasSearchRelationships,
  selectSearchRelationships,
  selectInstanceUris,
  selectWorkUris,
} from "selectors/relationships"

describe("selectRelationships()", () => {
  it("merges relationships from resource and API (inferred)", () => {
    const state = createState({ hasTemplateWithLiteral: true })
    const subject = state.entities.subjects["8VrbxGPeF"]
    subject.bfAdminMetadataRefs = [
      "http://localhost:3000/resource/922b24cb-0b5f-4df6-88d2-cb9efdf3f373",
    ]
    subject.bfItemRefs = [
      "http://localhost:3000/resource/032b24cb-0b5f-4df6-88d2-cb9efdf3f374",
    ]
    subject.bfInstanceRefs = []
    subject.bfWorkRefs = []
    state.entities.relationships["8VrbxGPeF"] = {
      bfAdminMetadataRefs: [
        "http://localhost:3000/resource/142b24cb-0b5f-4df6-88d2-cb9efdf3f375",
      ],
      bfItemRefs: [
        "http://localhost:3000/resource/032b24cb-0b5f-4df6-88d2-cb9efdf3f374",
      ],
      bfInstanceRefs: [
        "http://localhost:3000/resource/252b24cb-0b5f-4df6-88d2-cb9efdf3f376",
      ],
      bfWorkRefs: [],
    }

    expect(selectRelationships(state, "8VrbxGPeF")).toStrictEqual({
      bfAdminMetadataRefs: [
        "http://localhost:3000/resource/922b24cb-0b5f-4df6-88d2-cb9efdf3f373",
        "http://localhost:3000/resource/142b24cb-0b5f-4df6-88d2-cb9efdf3f375",
      ],
      bfItemRefs: [
        "http://localhost:3000/resource/032b24cb-0b5f-4df6-88d2-cb9efdf3f374",
      ],
      bfInstanceRefs: [
        "http://localhost:3000/resource/252b24cb-0b5f-4df6-88d2-cb9efdf3f376",
      ],
      bfWorkRefs: [],
    })
  })
})

describe("hasRelationships()", () => {
  it("returns true when relationships", () => {
    const state = createState({ hasTemplateWithLiteral: true })
    state.entities.subjects["8VrbxGPeF"].bfAdminMetadataRefs = [
      "http://localhost:3000/resource/922b24cb-0b5f-4df6-88d2-cb9efdf3f373",
    ]

    expect(hasRelationships(state, "8VrbxGPeF")).toBe(true)
  })

  it("returns false when no relationships", () => {
    const state = createState({ hasTemplateWithLiteral: true })

    expect(hasRelationships(state, "8VrbxGPeF")).toBe(false)
  })
})

const searchState = createState()
searchState.search.resource = {
  relationshipResults: {
    "http://localhost:3000/resource/252b24cb-0b5f-4df6-88d2-cb9efdf3f376": {
      bfInstanceRefs: [
        "http://localhost:3000/resource/922b24cb-0b5f-4df6-88d2-cb9efdf3f373",
      ],
    },
    "http://localhost:3000/resource/032b24cb-0b5f-4df6-88d2-cb9efdf3f374": {
      bfInstanceRefs: [],
    },
  },
}

describe("hasSearchRelationships()", () => {
  it("returns true when relationships", () => {
    expect(
      hasSearchRelationships(
        searchState,
        "http://localhost:3000/resource/252b24cb-0b5f-4df6-88d2-cb9efdf3f376",
      ),
    ).toBe(true)
  })

  it("returns false when no relationships", () => {
    const state = createState({ hasTemplateWithLiteral: true })

    expect(
      hasSearchRelationships(
        state,
        "http://localhost:3000/resource/032b24cb-0b5f-4df6-88d2-cb9efdf3f374",
      ),
    ).toBe(false)
    expect(
      hasSearchRelationships(
        state,
        "http://localhost:3000/resource/xxxb24cb-0b5f-4df6-88d2-cb9efdf3f374",
      ),
    ).toBe(false)
  })
})

describe("selectSearchRelationships()", () => {
  it("returns relationships", () => {
    expect(
      selectSearchRelationships(
        searchState,
        "http://localhost:3000/resource/252b24cb-0b5f-4df6-88d2-cb9efdf3f376",
      ),
    ).toStrictEqual({
      bfInstanceRefs: [
        "http://localhost:3000/resource/922b24cb-0b5f-4df6-88d2-cb9efdf3f373",
      ],
    })
  })
})

describe("selectInstanceUris()", () => {
  const workUri = "http://localhost:3000/works/w1"
  const instanceUri = (id) => `http://localhost:3000/instances/${id}`
  const hasInstance = (subject, object) =>
    `<${subject}> <http://id.loc.gov/ontologies/bibframe/hasInstance> <${object}> .`

  const workState = ({ bfInstanceRefs = [], unusedRDF = null } = {}) => {
    const state = createState()
    state.entities.subjects.w1 = {
      key: "w1",
      uri: workUri,
      bfInstanceRefs,
    }
    state.editor.unusedRDF = { w1: unusedRDF }
    return state
  }

  it("returns the instances from the work's values", () => {
    const state = workState({ bfInstanceRefs: [instanceUri("i1")] })

    expect(selectInstanceUris(state, "w1")).toEqual([instanceUri("i1")])
  })

  it("adds the instances from triples the template can't edit, once each", () => {
    const state = workState({
      bfInstanceRefs: [instanceUri("i1")],
      unusedRDF: [
        hasInstance(workUri, instanceUri("i1")),
        hasInstance(workUri, instanceUri("i2")),
        // Another subject's, and one outside Blue Core
        hasInstance("http://localhost:3000/works/other", instanceUri("i3")),
        hasInstance(workUri, "http://id.loc.gov/instances/i4"),
      ].join("\n"),
    })

    expect(selectInstanceUris(state, "w1")).toEqual([
      instanceUri("i1"),
      instanceUri("i2"),
    ])
  })
})

describe("selectWorkUris()", () => {
  const instanceUri = "http://localhost:3000/instances/i1"
  const workUri = (id) => `http://localhost:3000/works/${id}`

  it("returns the works from the instance's values and from triples the template can't edit", () => {
    const state = createState()
    state.entities.subjects.i1 = {
      key: "i1",
      uri: instanceUri,
      bfWorkRefs: [workUri("w1")],
    }
    state.editor.unusedRDF = {
      i1: [
        `<${instanceUri}> <http://id.loc.gov/ontologies/bibframe/instanceOf> <${workUri("w1")}> .`,
        `<${instanceUri}> <http://id.loc.gov/ontologies/bibframe/instanceOf> <${workUri("w2")}> .`,
        // A work's instances aren't its works
        `<${instanceUri}> <http://id.loc.gov/ontologies/bibframe/hasInstance> <${workUri("w3")}> .`,
      ].join("\n"),
    }

    expect(selectWorkUris(state, "i1")).toEqual([workUri("w1"), workUri("w2")])
  })
})
