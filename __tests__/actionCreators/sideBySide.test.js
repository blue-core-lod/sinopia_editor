import {
  showInstanceBesideWork,
  showWorkBesideInstance,
} from "actionCreators/sideBySide"
import {
  completeResourceLoadingWithTemplate,
  loadResourceForEditor,
} from "actionCreators/resources"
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
