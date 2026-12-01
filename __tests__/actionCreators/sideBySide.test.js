import {
  showInstanceBesideWork,
  showWorkBesideInstance,
} from "actionCreators/sideBySide"
import {
  completeResourceLoadingWithTemplate,
  loadResourceForEditor,
  newResourceCopy,
} from "actionCreators/resources"
import { republishWithLatestTemplate } from "actionCreators/templateVersion"
import {
  clearResource,
  setCurrentResource,
  setTemplateVersionCheck,
} from "actions/resources"
import * as sinopiaApi from "sinopiaApi"
import Config from "Config"
import { createState } from "stateUtils"
import { createStore } from "testUtils"

jest.mock("KeycloakContext", () => ({
  useKeycloak: jest.fn().mockReturnValue({}),
}))

jest.spyOn(Config, "useResourceTemplateFixtures", "get").mockReturnValue(true)

const id = (n) => `0a1b2c3d-1111-4aaa-8bbb-00000000000${n}`
const workUri = (n) => `http://localhost:3000/works/${id(n)}`
const instanceUri = (n) => `http://localhost:3000/instances/${id(n)}`

const open = async (store, uri) => {
  await store.dispatch(loadResourceForEditor(uri, "testerrorkey"))
  return store.getState().editor.currentResource
}

const uriOf = (store, resourceKey) =>
  store.getState().entities.subjects[resourceKey].uri

describe("showInstanceBesideWork()", () => {
  it("opens the primary instance beside the work, skipping a secondary one", async () => {
    const store = createStore(createState())
    const workKey = await open(store, workUri(1))

    const result = await store.dispatch(
      showInstanceBesideWork(workKey, "testerrorkey"),
    )

    expect(result).toBe(true)
    const { editor } = store.getState()
    const instanceKey = editor.sideBySide[workKey]
    expect(uriOf(store, instanceKey)).toBe(instanceUri(3))
    // The work stays the page's resource
    expect(editor.currentResource).toBe(workKey)
    expect(editor.resources).toEqual([workKey, instanceKey])
  })

  it("uses the instance when it is already open", async () => {
    const store = createStore(createState())
    const instanceKey = await open(store, instanceUri(3))
    const workKey = await open(store, workUri(1))
    const fetchSpy = jest.spyOn(sinopiaApi, "fetchResource")

    await store.dispatch(showInstanceBesideWork(workKey, "testerrorkey"))

    expect(store.getState().editor.sideBySide[workKey]).toBe(instanceKey)
    expect(store.getState().editor.resources).toEqual([instanceKey, workKey])
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  it("doesn't take an open secondary instance for the primary one", async () => {
    const store = createStore(createState())
    await open(store, instanceUri(2))
    const workKey = await open(store, workUri(1))

    await store.dispatch(showInstanceBesideWork(workKey, "testerrorkey"))

    const instanceKey = store.getState().editor.sideBySide[workKey]
    expect(uriOf(store, instanceKey)).toBe(instanceUri(3))
  })

  it("says so when the work has no instances", async () => {
    const store = createStore(createState())
    const workKey = await open(
      store,
      "http://localhost:3000/works/d4e1b2a3-5c6f-4a7b-8c9d-0e1f2a3b4c5d",
    )

    const result = await store.dispatch(
      showInstanceBesideWork(workKey, "testerrorkey"),
    )

    expect(result).toBe(false)
    expect(store.getState().editor.sideBySide).toEqual({})
    expect(store.getState().editor.errors.testerrorkey).toEqual([
      "This work has no instances to show beside it.",
    ])
  })

  it("opens an instance beside the work once its template is chosen", async () => {
    const store = createStore(createState())
    const workKey = await open(store, workUri(4))

    const result = await store.dispatch(
      showInstanceBesideWork(workKey, "testerrorkey"),
    )

    // The instance names no template, so the user is asked for one
    expect(result).toBe(false)
    expect(store.getState().editor.currentModal).toEqual([
      "ResourceTemplateChoiceModal",
    ])

    await store.dispatch(
      completeResourceLoadingWithTemplate("resourceTemplate:bf2:Instance"),
    )

    const { editor } = store.getState()
    const instanceKey = editor.sideBySide[workKey]
    expect(uriOf(store, instanceKey)).toBe(instanceUri(5))
    expect(editor.currentResource).toBe(workKey)
  })
})

describe("showInstanceBesideWork() fetching", () => {
  it("fetches each instance once, the chosen one included", async () => {
    const store = createStore(createState())
    const workKey = await open(store, workUri(1))
    const fetchSpy = jest.spyOn(sinopiaApi, "fetchResource")

    await store.dispatch(showInstanceBesideWork(workKey, "testerrorkey"))

    const fetchedUris = fetchSpy.mock.calls.map(([uri]) => uri)
    fetchSpy.mockRestore()
    expect(fetchedUris.filter((uri) => uri.includes("/instances/"))).toEqual([
      instanceUri(2),
      instanceUri(3),
    ])
  })

  it("opens the instance alone when the work is closed before its template is chosen", async () => {
    const store = createStore(createState())
    const workKey = await open(store, workUri(4))
    await store.dispatch(showInstanceBesideWork(workKey, "testerrorkey"))
    store.dispatch(clearResource(workKey))

    await store.dispatch(
      completeResourceLoadingWithTemplate("resourceTemplate:bf2:Instance"),
    )

    const { editor } = store.getState()
    expect(editor.sideBySide).toEqual({})
    expect(uriOf(store, editor.currentResource)).toBe(instanceUri(5))
    expect(editor.resources).toEqual([editor.currentResource])
  })
})

describe("showWorkBesideInstance()", () => {
  it("opens the instance's work and shows the instance beside it", async () => {
    const store = createStore(createState())
    // A secondary instance: the one the user is on is shown, primary or not
    const instanceKey = await open(store, instanceUri(2))

    const result = await store.dispatch(
      showWorkBesideInstance(instanceKey, "testerrorkey"),
    )

    expect(result).toBe(true)
    const { editor } = store.getState()
    // The work becomes the page's resource, as when starting from the work
    const workKey = editor.currentResource
    expect(uriOf(store, workKey)).toBe(workUri(1))
    expect(editor.sideBySide).toEqual({ [workKey]: instanceKey })
  })

  it("uses the work when it is already open", async () => {
    const store = createStore(createState())
    const workKey = await open(store, workUri(1))
    const instanceKey = await open(store, instanceUri(3))
    const fetchSpy = jest.spyOn(sinopiaApi, "fetchResource")

    await store.dispatch(showWorkBesideInstance(instanceKey, "testerrorkey"))

    const { editor } = store.getState()
    expect(editor.currentResource).toBe(workKey)
    expect(editor.sideBySide).toEqual({ [workKey]: instanceKey })
    expect(editor.resources).toEqual([workKey, instanceKey])
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  it("says so when the instance has no work", async () => {
    const store = createStore(createState())
    const instanceKey = await open(
      store,
      "http://localhost:3000/resource/9c5bd9f5-1804-45bd-99ed-b6e3774c896e",
    )

    const result = await store.dispatch(
      showWorkBesideInstance(instanceKey, "testerrorkey"),
    )

    expect(result).toBe(false)
    expect(store.getState().editor.sideBySide).toEqual({})
    expect(store.getState().editor.errors.testerrorkey).toEqual([
      "This instance has no work to show beside it.",
    ])
  })

  it("shows the work beside the instance once its template is chosen", async () => {
    const store = createStore(createState())
    const instanceKey = await open(store, instanceUri(6))

    const result = await store.dispatch(
      showWorkBesideInstance(instanceKey, "testerrorkey"),
    )

    // The work names no template, so the user is asked for one
    expect(result).toBe(false)
    expect(store.getState().editor.currentModal).toEqual([
      "ResourceTemplateChoiceModal",
    ])

    await store.dispatch(
      completeResourceLoadingWithTemplate("resourceTemplate:bf2:Work"),
    )

    const { editor } = store.getState()
    const workKey = editor.currentResource
    expect(uriOf(store, workKey)).toBe(workUri(7))
    expect(editor.sideBySide).toEqual({ [workKey]: instanceKey })
  })
})

describe("a work and instance side by side", () => {
  const openSideBySide = async (store) => {
    const workKey = await open(store, workUri(1))
    await store.dispatch(showInstanceBesideWork(workKey, "testerrorkey"))
    return [workKey, store.getState().editor.sideBySide[workKey]]
  }

  const checkOlderVersion = (store, resourceKey, templateId) =>
    store.dispatch(
      setTemplateVersionCheck(resourceKey, {
        is_latest: false,
        compatible: true,
        current_version_uri: templateId,
      }),
    )

  // The fixtures don't pass validation against the latest template, so the
  // cataloger goes ahead anyway (skipValidation): the same swap as a save.
  it("stay side by side when the instance is re-published", async () => {
    const store = createStore(createState())
    const [workKey, instanceKey] = await openSideBySide(store)
    checkOlderVersion(store, instanceKey, "resourceTemplate:bf2:Instance")

    const result = await store.dispatch(
      republishWithLatestTemplate(instanceKey, "testerrorkey", null, {
        skipValidation: true,
      }),
    )

    // Swapped in with its validation errors showing, and not saved
    expect(result).toBe(false)
    const { editor } = store.getState()
    const newInstanceKey = editor.sideBySide[workKey]
    expect(newInstanceKey).not.toBe(instanceKey)
    expect(uriOf(store, newInstanceKey)).toBe(instanceUri(3))
    expect(editor.currentResource).toBe(workKey)
  })

  it("stay side by side when the work is re-published", async () => {
    const store = createStore(createState())
    const [workKey, instanceKey] = await openSideBySide(store)
    checkOlderVersion(store, workKey, "resourceTemplate:bf2:Work")

    const result = await store.dispatch(
      republishWithLatestTemplate(workKey, "testerrorkey", null, {
        skipValidation: true,
      }),
    )

    // Swapped in with its validation errors showing, and not saved
    expect(result).toBe(false)
    const { editor } = store.getState()
    const newWorkKey = editor.currentResource
    expect(newWorkKey).not.toBe(workKey)
    expect(uriOf(store, newWorkKey)).toBe(workUri(1))
    expect(editor.sideBySide).toEqual({ [newWorkKey]: instanceKey })
  })

  it("stay paired when either is copied, so going back shows them again", async () => {
    const store = createStore(createState())
    const [workKey, instanceKey] = await openSideBySide(store)

    await store.dispatch(newResourceCopy(instanceKey))

    // The copy opens alone
    const { editor } = store.getState()
    expect(editor.currentResource).not.toBe(workKey)
    expect(editor.sideBySide[editor.currentResource]).toBeUndefined()

    store.dispatch(setCurrentResource(workKey))
    expect(store.getState().editor.sideBySide).toEqual({
      [workKey]: instanceKey,
    })
  })
})
