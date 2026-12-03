import {
  newResourceCopy,
  newResourceFromDataset,
} from "actionCreators/resources"
import mockConsole from "jest-mock-console"
import Config from "Config"
import configureMockStore from "redux-mock-store"
import { thunk } from "redux-thunk"
import { createState } from "stateUtils"
import { nanoid } from "nanoid"
import expectedAction from "../__action_fixtures__/newResourceCopy-ADD_SUBJECT"
import { safeAction } from "actionUtils"
import { createStore } from "testUtils"
import { selectCurrentResourceKey } from "selectors/resources"
import { datasetFromJsonld } from "utilities/Utilities"
import noteTemplate from "../__template_fixtures__/Note.json"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

// This won't be required after Jest 27
jest.useFakeTimers({ now: new Date("2020-08-20T11:34:40.887Z") })
jest.mock("nanoid")

// Support mocking/restoring the `console` object
let restoreConsole = null
beforeEach(() => {
  nanoid.mockImplementation(() => "abc123")
  // Capture and not display console output
  restoreConsole = mockConsole(["error", "debug"])
})

afterAll(() => {
  jest.useRealTimers()
  restoreConsole()
})

// This forces Sinopia server to use fixtures
jest.spyOn(Config, "useResourceTemplateFixtures", "get").mockReturnValue(true)

const mockStore = configureMockStore([thunk])

describe("newResourceCopy", () => {
  describe("loading from existing resource", () => {
    const store = mockStore(createState({ hasResourceWithLiteral: true }))

    it("dispatches actions", async () => {
      await store.dispatch(newResourceCopy("t9zVwg2zO"))

      const actions = store.getActions()

      const addSubjectAction = actions.find(
        (action) => action.type === "ADD_SUBJECT",
      )

      expect(safeAction(addSubjectAction)).toEqual(expectedAction)

      expect(actions).toHaveAction("SET_UNUSED_RDF", {
        resourceKey: "abc123",
        rdf: null,
      })
      expect(actions).toHaveAction("SET_CURRENT_EDIT_RESOURCE", "abc123")
      expect(actions).toHaveAction("SET_CURRENT_COMPONENT", {
        rootSubjectKey: "abc123",
        rootPropertyKey: "abc123",
        key: "abc123",
      })
    })
  })

  describe("copying a template that resources use", () => {
    const usage = { profile_uri: "https://api.sinopia.io/resource/0894a8b3" }
    const state = createState({ hasResourceWithLiteral: true })
    state.editor.templateUsage = {
      t9zVwg2zO: { ...usage, instance_count: 3, copied: false },
    }
    const store = mockStore(state)

    it("carries the original's usage over to the copy", async () => {
      await store.dispatch(newResourceCopy("t9zVwg2zO"))

      expect(store.getActions()).toHaveAction("SET_TEMPLATE_USAGE", {
        resourceKey: "abc123",
        usage: { ...usage, instance_count: 3, copied: true },
      })
    })
  })

  describe("copying a resource with a nested resource", () => {
    const store = mockStore(
      createState({ hasResourceWithNestedResource: true }),
    )

    it("copies the nested valueSubject and its literal", async () => {
      await store.dispatch(newResourceCopy("ljAblGiBW"))

      const actions = store.getActions()
      const addSubjectAction = actions.find(
        (action) => action.type === "ADD_SUBJECT",
      )

      // The copied resource should have the property
      const copiedResource = addSubjectAction.payload
      expect(copiedResource.properties).toHaveLength(1)

      // The property should have values
      const property = copiedResource.properties[0]
      expect(property.values).toHaveLength(1)

      // The value carries a copy of its nested resource, which the editor's
      // NestedResource needs to render (#283)
      const valueSubject = property.values[0].valueSubject
      expect(valueSubject.uri).toBeNull()
      expect(valueSubject.subjectTemplate.key).toEqual(
        "resourceTemplate:testing:uber2",
      )
      expect(valueSubject.properties[0].values[0].literal).toEqual("foo")
    })
  })
})

// Regression test for https://github.com/blue-core-lod/sinopia_editor/issues/283
// Copying a template in the editor crashed: every property template is a
// nested resource, and the copy's values pointed at no subject.
describe("copying a template in the editor", () => {
  it("gives every nested value of the copy its own subject", async () => {
    let idCounter = 0
    nanoid.mockImplementation(() => `id${idCounter++}`)
    const store = createStore()
    const dataset = await datasetFromJsonld(noteTemplate)
    await store.dispatch(
      newResourceFromDataset(
        dataset,
        "http://localhost:3000/resource/resourceTemplate:bf2:Note",
        null,
        "testerror",
      ),
    )
    const originalKey = selectCurrentResourceKey(store.getState())

    await store.dispatch(newResourceCopy(originalKey))

    const { entities } = store.getState()
    const copyKey = selectCurrentResourceKey(store.getState())
    expect(copyKey).not.toEqual(originalKey)

    const nestedValuesOf = (resourceKey) =>
      Object.values(entities.values).filter(
        (value) =>
          value.rootSubjectKey === resourceKey && value.valueSubjectKey,
      )
    const copyNestedValues = nestedValuesOf(copyKey)
    expect(copyNestedValues).toHaveLength(nestedValuesOf(originalKey).length)
    expect(copyNestedValues.length).toBeGreaterThan(0)
    copyNestedValues.forEach((value) => {
      const valueSubject = entities.subjects[value.valueSubjectKey]
      expect(valueSubject).toBeDefined()
      expect(valueSubject.rootSubjectKey).toEqual(copyKey)
    })

    // The property template's label is copied with it
    const copiedLiterals = Object.values(entities.values)
      .filter((value) => value.rootSubjectKey === copyKey)
      .map((value) => value.literal)
    expect(copiedLiterals).toContain("Note")
  })
})
