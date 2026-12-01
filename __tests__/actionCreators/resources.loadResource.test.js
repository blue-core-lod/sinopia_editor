import {
  loadResourceForEditor,
  loadResourceForPreview,
  loadResourceForDiff,
} from "actionCreators/resources"
import mockConsole from "jest-mock-console"
import * as sinopiaApi from "sinopiaApi"
import Config from "Config"
import configureMockStore from "redux-mock-store"
import { thunk } from "redux-thunk"
import { createState } from "stateUtils"
import { nanoid } from "nanoid"
import * as relationshipActionCreators from "actionCreators/relationships"
import expectedAction from "../__action_fixtures__/loadResource-ADD_SUBJECT"
import expectedMultiplePropertyUrisAction from "../__action_fixtures__/loadResource-ADD_SUBJECT-multiple-property-uris"
import { safeAction, cloneAddResourceActionAsNewResource } from "actionUtils"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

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

const uri =
  "http://localhost:3000/resource/b6c5f4c0-e7cd-4ca5-a20f-2a37fe1080d6"

describe("loadResource", () => {
  describe("loading a resource for editor", () => {
    const store = mockStore(createState())
    sinopiaApi.putUserHistory = jest.fn().mockResolvedValue()
    jest.spyOn(relationshipActionCreators, "loadRelationships")
    jest.spyOn(sinopiaApi, "fetchResourceResults")

    it("dispatches actions", async () => {
      const keycloak = { token: "test-token" }
      const result = await store.dispatch(
        loadResourceForEditor(uri, "testerrorkey", {}, keycloak),
      )
      expect(result).toBe(true)

      const actions = store.getActions()

      const addSubjectAction = actions.find(
        (action) => action.type === "ADD_SUBJECT",
      )
      expect(addSubjectAction).not.toBeNull()
      // safeStringify is used because it removes circular references
      expect(safeAction(addSubjectAction)).toEqual(expectedAction)

      expect(actions).toHaveAction("CLEAR_ERRORS")
      expect(actions).toHaveAction("ADD_TEMPLATES")
      expect(actions).toHaveAction("SET_UNUSED_RDF")
      expect(actions).toHaveAction("SET_CURRENT_EDIT_RESOURCE")
      expect(actions).toHaveAction("LOAD_RESOURCE_FINISHED")
      // Built from the fetched resource, without searching for it
      expect(actions).toHaveAction("ADD_RESOURCE_HISTORY_BY_RESULT", {
        uri,
        label: uri,
        type: ["http://sinopia.io/testing/Inputs"],
        modified: "2020-08-20T11:34:40.887Z",
        group: "stanford",
        editGroups: ["cornell"],
      })
      expect(sinopiaApi.fetchResourceResults).not.toHaveBeenCalled()

      expect(sinopiaApi.putUserHistory).toHaveBeenCalledWith(
        "Foo McBar",
        "resource",
        "87d27b05d48874c9f80cd4b7e8fc0dcc",
        uri,
        keycloak,
      )

      // With the triples the template didn't use
      expect(relationshipActionCreators.loadRelationships).toHaveBeenCalledWith(
        "abc123",
        uri,
        expect.objectContaining({ size: expect.any(Number) }),
      )
    })
  })

  describe("loading a new resource", () => {
    const store = mockStore(createState())

    it("dispatches actions", async () => {
      const result = await store.dispatch(
        loadResourceForEditor(uri, "testerrorkey", {
          asNewResource: true,
        }),
      )
      expect(result).toBe(true)

      const actions = store.getActions()
      const addSubjectAction = actions.find(
        (action) => action.type === "ADD_SUBJECT",
      )
      expect(addSubjectAction).not.toBeNull()

      const newExpectedAction =
        cloneAddResourceActionAsNewResource(expectedAction)

      // safeStringify is used because it removes circular references
      expect(safeAction(addSubjectAction)).toEqual(newExpectedAction)

      expect(actions).toHaveAction("CLEAR_ERRORS")
      expect(actions).toHaveAction("ADD_TEMPLATES")
      expect(actions).toHaveAction("ADD_SUBJECT")
      expect(actions).toHaveAction("SET_UNUSED_RDF")
      expect(actions).toHaveAction("SET_CURRENT_EDIT_RESOURCE")
      expect(actions).toHaveAction("SET_CURRENT_COMPONENT", {
        rootSubjectKey: "abc123",
        rootPropertyKey: "abc123",
        key: "abc123",
      })
      expect(actions).not.toHaveAction("LOAD_RESOURCE_FINISHED")
    })
  })

  describe("loading a resource for preview", () => {
    const store = mockStore(createState())

    it("dispatches actions", async () => {
      const result = await store.dispatch(
        loadResourceForPreview(uri, "testerrorkey"),
      )
      expect(result).toBe(true)

      const actions = store.getActions()
      expect(actions).toHaveAction("CLEAR_ERRORS")
      expect(actions).toHaveAction("ADD_TEMPLATES")
      expect(actions).toHaveAction("SET_UNUSED_RDF")
      expect(actions).toHaveAction("SET_CURRENT_PREVIEW_RESOURCE")
    })
  })

  describe("loading a resource for diff", () => {
    const store = mockStore(createState())

    it("dispatches actions", async () => {
      const result = await store.dispatch(
        loadResourceForDiff(uri, "testerrorkey", "compareFromResourceKey", {
          version: "2019-10-16T17:13:45.084Z",
        }),
      )
      expect(result).toBe(true)

      const actions = store.getActions()
      expect(actions).toHaveAction("CLEAR_ERRORS")
      expect(actions).toHaveAction("ADD_TEMPLATES")
      expect(actions).toHaveAction("SET_UNUSED_RDF")
      expect(actions).toHaveAction("SET_CURRENT_DIFF_RESOURCES", {
        compareFromResourceKey: "abc123",
      })
    })
  })

  describe("loading a version for diff when the payload names no template", () => {
    // An editor save writes a sinopia:hasResourceTemplate triple, so snapshots
    // of editor-saved resources name their own template. Batch-ingested Works,
    // Instances, and Hubs do not, and neither do snapshots written before a
    // resource's first editor save. Without a fallback template those loads
    // dead-end in the ResourceTemplateChoiceModal, return false, and
    // Versions.jsx never opens the DiffModal -- Compare looks inert.
    const noTemplateUri =
      "http://localhost:3000/resource/c7db5404-7d7d-40ac-b38e-c821d2c3ae3f-invalid-template"

    it("dead-ends in the template choice modal with no fallback", async () => {
      const store = mockStore(createState())
      const result = await store.dispatch(
        loadResourceForDiff(
          noTemplateUri,
          "testerrorkey",
          "compareFromResourceKey",
          { version: "2019-10-16T17:13:45.084Z" },
        ),
      )

      expect(result).toBe(false)
      expect(store.getActions()).toHaveAction(
        "SHOW_MODAL",
        "ResourceTemplateChoiceModal",
      )
    })

    it("loads with the open resource's template as a fallback", async () => {
      const store = mockStore(createState())
      const result = await store.dispatch(
        loadResourceForDiff(
          noTemplateUri,
          "testerrorkey",
          "compareFromResourceKey",
          {
            version: "2019-10-16T17:13:45.084Z",
            defaultResourceTemplateId: "resourceTemplate:bf2:Instance",
          },
        ),
      )

      expect(result).toBe(true)
      const actions = store.getActions()
      expect(actions).not.toHaveAction(
        "SHOW_MODAL",
        "ResourceTemplateChoiceModal",
      )
      expect(actions).toHaveAction("SET_CURRENT_DIFF_RESOURCES", {
        compareFromResourceKey: "abc123",
      })
    })
  })

  describe("loading an invalid resource", () => {
    const store = mockStore(createState())

    it("dispatches actions", async () => {
      const uri =
        "http://localhost:3000/resource/c7db5404-7d7d-40ac-b38e-c821d2c3ae3f-invalid"
      const result = await store.dispatch(
        loadResourceForEditor(uri, "testerrorkey"),
      )
      expect(result).toBe(false)

      const actions = store.getActions()
      expect(actions).toHaveAction("CLEAR_ERRORS")
      expect(actions).toHaveAction("ADD_ERROR", {
        errorKey: "testerrorkey",
        error:
          "A property template may not use the same property URI as another property template (http://id.loc.gov/ontologies/bibframe/geographicCoverage) unless both propery templates are of type nested resource and the nested resources are of different classes.",
      })
    })
  })

  describe("loading a resource without a resource template", () => {
    const store = mockStore(createState())

    it("dispatches actions", async () => {
      const uri =
        "http://localhost:3000/resource/c7db5404-7d7d-40ac-b38e-c821d2c3ae3f-invalid-template"
      const result = await store.dispatch(
        loadResourceForEditor(uri, "testerrorkey"),
      )
      expect(result).toBe(false)

      const actions = store.getActions()
      expect(actions).toHaveAction("CLEAR_ERRORS")
      expect(actions).toHaveAction("SHOW_MODAL", "ResourceTemplateChoiceModal")
    })
  })

  describe("load error", () => {
    const store = mockStore(createState())

    it("dispatches actions", async () => {
      // http://error is a special URI that will cause an error to be thrown.
      const result = await store.dispatch(
        loadResourceForEditor("http://error", "testerrorkey"),
      )
      expect(result).toBe(false)

      const actions = store.getActions()
      expect(actions).toHaveAction("CLEAR_ERRORS")
      expect(actions).toHaveAction("ADD_ERROR", {
        errorKey: "testerrorkey",
        error: "Error retrieving http://error: Ooops",
      })
    })

    // https://github.com/blue-core-lod/sinopia_editor/issues/255
    it("shows a load error as is, since it already names the URL", async () => {
      const loadError = new Error("http://localhost:3000/works/a was not found")
      loadError.name = "ResourceLoadError"
      jest.spyOn(sinopiaApi, "fetchResource").mockRejectedValueOnce(loadError)

      await store.dispatch(
        loadResourceForEditor("http://localhost:3000/works/a", "testerrorkey"),
      )

      expect(store.getActions()).toHaveAction("ADD_ERROR", {
        errorKey: "testerrorkey",
        error: "http://localhost:3000/works/a was not found",
      })
    })
  })

  describe("loading a resource with multiple property uris", () => {
    const uri =
      "http://localhost:3000/resource/c7c5f4c0-e7cd-4ca5-a20f-2a37fe1080d7"
    const store = mockStore(createState())
    sinopiaApi.putUserHistory = jest.fn().mockResolvedValue()
    jest.spyOn(relationshipActionCreators, "loadRelationships")

    it("dispatches actions", async () => {
      const result = await store.dispatch(
        loadResourceForEditor(uri, "testerrorkey"),
      )
      expect(result).toBe(true)

      const actions = store.getActions()

      const addSubjectAction = actions.find(
        (action) => action.type === "ADD_SUBJECT",
      )
      expect(addSubjectAction).not.toBeNull()
      // safeStringify is used because it removes circular references
      expect(safeAction(addSubjectAction)).toEqual(
        expectedMultiplePropertyUrisAction,
      )
    })
  })
})
