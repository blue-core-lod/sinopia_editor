import { addTemplateHistory, addResourceHistoryByResult } from "actions/history"
import { clearErrors, addError } from "actions/errors"
import { showModal } from "actions/modals"
import {
  setPendingResourceTemplateSelection,
  clearPendingResourceTemplateSelection,
  addProperty as addPropertyAction,
  addValue as addValueAction,
  removeValue as removeValueAction,
  updateLiteralValue,
  addSubject as addSubjectAction,
  showProperty,
  setBaseURL,
  setCurrentResource,
  setCurrentPreviewResource,
  showSideBySide,
  saveResourceFinished,
  setUnusedRDF,
  setTemplateUsage,
  loadResourceFinished,
  setResourceGroup,
  setCurrentDiff,
  clearVersions,
} from "actions/resources"
import {
  addResourceFromDataset,
  addEmptyResource,
  newSubject,
  newSubjectCopy,
  newPropertiesFromTemplates,
  chooseURI,
  defaultValuesFor,
  resourceTemplateIdFromDataset,
  loadErrorMessage,
} from "./resourceHelpers"
import { putResource, postResource, fetchResource } from "sinopiaApi"
import {
  selectProperty,
  selectValue,
  selectFullSubject,
  selectMainTitleProperty,
  selectResourceKeys,
  selectTemplateUsage,
} from "selectors/resources"
import { newLiteralValue, newValueSubject } from "utilities/valueFactory"
import { selectUser } from "selectors/authenticate"
import { selectUnusedRDF } from "selectors/modals"
import {
  addTemplateHistory as addUserTemplateHistory,
  addResourceHistory as addUserResourceHistory,
} from "actionCreators/user"
import {
  addTemplateHistoryForResource,
  templateIdForResource,
} from "actionCreators/history"
import { resultFromDataset } from "utilities/Bibframe"
import GraphBuilder from "GraphBuilder"
import _ from "lodash"
import { setCurrentComponent } from "actions/index"
import { loadRelationships } from "./relationships"
import { loadTemplateUsage } from "./templateUsage"
// Renamed so it doesn't collide with dispatchResourceForEditor's option.
import { checkTemplateVersion as checkTemplateVersionThunk } from "./templateVersion"
import { isTemplate } from "utilities/SinopiaApiHelper"

// A template is itself a resource, so viewing, editing or saving one is a use
// of that template and belongs in the user's recent templates.
const addTemplateResourceHistory = (resource, keycloak) => (dispatch) => {
  if (!isTemplate(resource)) return
  const templateId = templateIdForResource(resource)
  // Not redundant: a template resource can lack a Template ID value (e.g. a
  // profile created outside Sinopia), and there is nothing to record without it.
  if (!templateId) return
  dispatch(addUserTemplateHistory(templateId, keycloak))
  dispatch(addTemplateHistoryForResource(resource, templateId))
}

/**
 * A thunk that loads an existing resource from Sinopia API and adds to state.
 * @return {[resource, unusedDataset]} if successful
 */
export const loadResource =
  (
    uri,
    errorKey,
    {
      asNewResource = false,
      version = null,
      keycloak = null,
      // Template to parse the payload with when the payload does not name one
      // itself. A save from this editor writes a sinopia:hasResourceTemplate
      // triple (GraphBuilder.addGeneratedByTriple) and the API preserves it,
      // but a Work, Instance, or Hub that arrived through batch ingest has
      // none -- nor do any version snapshots predating its first editor save.
      // Fetching one of those for a diff or a preview would otherwise
      // dead-end in the ResourceTemplateChoiceModal, returning false.
      defaultResourceTemplateId = null,
      // Template to parse the payload with instead of the one it names, e.g.
      // the latest version of its profile when re-publishing (#210). The
      // payload's own sinopia:hasResourceTemplate triple is still consumed by
      // addResourceFromDataset, so it doesn't become unused RDF.
      resourceTemplateId: overrideResourceTemplateId = null,
      // What to show this resource side by side with once the user chooses a
      // template for it: {workKey} if it is the instance, {instanceKey} if it
      // is the work (see dispatchResourceSideBySide)
      pairing = null,
      // [dataset, response] from a fetchResource already made for this uri,
      // so it isn't fetched again
      fetched = null,
    } = {},
  ) =>
  (dispatch) => {
    dispatch(clearErrors(errorKey))
    const fetching = fetched
      ? Promise.resolve(fetched)
      : fetchResource(uri, { version })
    return fetching
      .then(([dataset, response]) => {
        if (!dataset) return false
        const resourceTemplateId =
          overrideResourceTemplateId ||
          resourceTemplateIdFromDataset(uri, dataset) ||
          defaultResourceTemplateId

        // If no resource template ID, store pending data and show modal
        if (!resourceTemplateId) {
          dispatch(
            setPendingResourceTemplateSelection(
              uri,
              dataset,
              response,
              asNewResource,
              errorKey,
              keycloak,
              pairing,
            ),
          )
          dispatch(showModal("ResourceTemplateChoiceModal"))
          return false
        }

        return dispatch(
          addResourceFromDataset(
            dataset,
            uri,
            resourceTemplateId,
            errorKey,
            asNewResource,
            _.pick(response, ["group", "editGroups"]),
          ),
        )
          .then(([resource, usedDataset]) => {
            const unusedDataset = dataset.difference(usedDataset)
            dispatch(
              setUnusedRDF(
                resource.key,
                unusedDataset.size > 0 ? unusedDataset.toCanonical() : null,
              ),
            )
            dispatch(loadRelationships(resource.key, uri, unusedDataset))
            return [response, resource, unusedDataset, dataset]
          })
          .catch((err) => {
            // ResourceTemplateErrors have already been dispatched.
            if (err.name !== "ResourceTemplateError") {
              console.error(err)
              dispatch(
                addError(
                  errorKey,
                  `Error retrieving ${uri}: ${err.message || err}`,
                ),
              )
            }
            return false
          })
      })
      .catch((err) => {
        // console.error(err)
        dispatch(addError(errorKey, loadErrorMessage(uri, err)))
        return false
      })
  }

export const loadResourceForEditor =
  (uri, errorKey, { asNewResource = false } = {}, keycloak) =>
  (dispatch) =>
    dispatch(loadResource(uri, errorKey, { asNewResource, keycloak })).then(
      (result) =>
        dispatch(
          dispatchResourceForEditor(result, uri, { asNewResource }, keycloak),
        ),
    )

export const dispatchResourceForEditor =
  (
    result,
    uri,
    // checkTemplateVersion is false when re-publishing with the latest
    // template: that reload must not fire its own version check, which could
    // land after the re-publish and replace its success with the warning.
    // makeCurrent is false for an instance opened beside its work, which stays
    // the current resource.
    {
      asNewResource = false,
      checkTemplateVersion = true,
      makeCurrent = true,
    } = {},
    keycloak,
  ) =>
  (dispatch) => {
    if (!result) return false
    const [response, resource, , dataset] = result
    dispatch(
      setCurrentComponent(
        resource.key,
        resource.properties[0].key,
        resource.properties[0].key,
      ),
    )
    if (makeCurrent) dispatch(setCurrentResource(resource.key))
    // Not awaited: the usage warnings arrive when they arrive, and never hold
    // up opening the template.
    if (isTemplate(resource))
      dispatch(
        loadTemplateUsage(
          resource.key,
          uri,
          { copied: asNewResource },
          keycloak,
        ),
      )
    if (!asNewResource) {
      dispatch(addUserResourceHistory(uri, keycloak))
      // Built from the resource just fetched, so it is not fetched again
      dispatch(
        addResourceHistoryByResult(
          resultFromDataset(resource.uri, dataset, response),
        ),
      )
      dispatch(addTemplateResourceHistory(resource, keycloak))
      dispatch(loadResourceFinished(resource.key))
      // Not awaited either: the older template version warning (#210) never
      // holds up opening the resource.
      if (checkTemplateVersion && !isTemplate(resource))
        dispatch(checkTemplateVersionThunk(resource.key, keycloak))
    }
    return true
  }

/**
 * A thunk that opens a loaded resource side by side with an open one. The work
 * is always the current resource: a loaded instance ({workKey}) opens beside
 * its work, and a loaded work ({instanceKey}) becomes current with the
 * instance beside it. If the other one was closed while this one loaded (or
 * while its template was being chosen), this one opens alone.
 * @param {Object} options passed on to dispatchResourceForEditor; makeCurrent:
 *   true makes a loaded instance current too (it was open on its own)
 */
export const dispatchResourceSideBySide =
  (result, uri, { workKey, instanceKey }, keycloak, options = {}) =>
  (dispatch, getState) => {
    const otherKey = workKey || instanceKey
    if (!selectResourceKeys(getState()).includes(otherKey))
      return dispatch(dispatchResourceForEditor(result, uri, options, keycloak))
    const sideOptions = {
      ...options,
      makeCurrent: !workKey || !!options.makeCurrent,
    }
    if (
      !dispatch(dispatchResourceForEditor(result, uri, sideOptions, keycloak))
    )
      return false
    const resourceKey = result[1].key
    if (workKey) dispatch(showSideBySide(workKey, resourceKey))
    else dispatch(showSideBySide(resourceKey, instanceKey))
    return true
  }

/**
 * A thunk that completes loading a resource after a template has been selected.
 * This is used when a resource doesn't have a template ID and the user selects one via modal.
 */
export const completeResourceLoadingWithTemplate =
  (resourceTemplateId) => (dispatch, getState) => {
    const pending = getState().editor.pendingResourceTemplateSelection
    if (!pending) {
      console.error("No pending resource template selection found")
      return Promise.resolve(false)
    }

    const {
      uri,
      dataset,
      response,
      asNewResource,
      errorKey,
      keycloak,
      pairing,
    } = pending

    // Clear pending state
    dispatch(clearPendingResourceTemplateSelection())

    // Load the resource with the selected template
    return dispatch(
      addResourceFromDataset(
        dataset,
        uri,
        resourceTemplateId,
        errorKey,
        asNewResource,
        _.pick(response, ["group", "editGroups"]),
      ),
    )
      .then(([resource, usedDataset]) => {
        const unusedDataset = dataset.difference(usedDataset)
        dispatch(
          setUnusedRDF(
            resource.key,
            unusedDataset.size > 0 ? unusedDataset.toCanonical() : null,
          ),
        )
        dispatch(loadRelationships(resource.key, uri, unusedDataset))
        const result = [response, resource, unusedDataset, dataset]
        if (pairing)
          return dispatch(
            dispatchResourceSideBySide(result, uri, pairing, keycloak),
          )
        return dispatch(
          dispatchResourceForEditor(result, uri, { asNewResource }, keycloak),
        )
      })
      .catch((err) => {
        if (err.name !== "ResourceTemplateError") {
          console.error(err)
          dispatch(
            addError(
              errorKey,
              `Error retrieving ${uri}: ${err.message || err}`,
            ),
          )
        }
        return false
      })
  }

export const loadResourceForPreview =
  (
    uri,
    errorKey,
    { version = null, defaultResourceTemplateId = null, keycloak } = {},
  ) =>
  (dispatch) =>
    dispatch(
      loadResource(uri, errorKey, { version, defaultResourceTemplateId }),
    ).then((result) => dispatch(dispatchResourceForPreview(result, keycloak)))

export const dispatchResourceForPreview = (result, keycloak) => (dispatch) => {
  if (!result) return false
  const [, resource] = result
  dispatch(setCurrentPreviewResource(resource.key))
  dispatch(addTemplateResourceHistory(resource, keycloak))
  return true
}

export const loadResourceForDiff =
  (
    uri,
    errorKey,
    diffType,
    { version = null, defaultResourceTemplateId = null } = {},
  ) =>
  (dispatch) =>
    dispatch(
      loadResource(uri, errorKey, { version, defaultResourceTemplateId }),
    ).then((result) => {
      if (!result) return false
      const [, resource] = result
      // diffType: compareFromResourceKey or compareToResourceKey
      dispatch(setCurrentDiff({ [diffType]: resource.key }))
      return true
    })

/**
 * A thunk that creates a new resource from a resource template and adds to state.
 * @return {boolean} true if successful
 */
export const newResource =
  (resourceTemplateId, errorKey, setCurrent = true, keycloak) =>
  (dispatch) => {
    dispatch(clearErrors(errorKey))
    return dispatch(addEmptyResource(resourceTemplateId, errorKey))
      .then((resource) => {
        dispatch(
          setCurrentComponent(
            resource.key,
            resource.properties[0].key,
            resource.properties[0].key,
          ),
        )
        if (setCurrent) dispatch(setCurrentResource(resource.key))
        dispatch(setUnusedRDF(resource.key, null))
        dispatch(addTemplateHistory(resource.subjectTemplate))
        dispatch(addUserTemplateHistory(resourceTemplateId, keycloak))
        // This will mark the resource has unchanged.
        dispatch(loadResourceFinished(resource.key))
        return resource.key
      })
      .catch((err) => {
        // ResourceTemplateErrors have already been dispatched.
        if (err.name !== "ResourceTemplateError") {
          console.error(err)
          dispatch(
            addError(
              errorKey,
              `Error creating new resource: ${err.message || err}`,
            ),
          )
        }
        return false
      })
  }

/**
 * A thunk that creates a new resource from an existing in-state resource and adds to state.
 */
export const newResourceCopy = (resourceKey) => (dispatch, getState) =>
  dispatch(newSubjectCopy(resourceKey))
    .then((newResource) => {
      dispatch(addSubjectAction(newResource))
      dispatch(
        setCurrentComponent(
          newResource.key,
          newResource.properties[0].key,
          newResource.properties[0].key,
        ),
      )
      dispatch(setCurrentResource(newResource.key))
      dispatch(setUnusedRDF(newResource.key, null))
      // A copied template is a new profile; the resources made with the
      // original stay with it.
      const usage = selectTemplateUsage(getState(), resourceKey)
      if (usage)
        dispatch(setTemplateUsage(newResource.key, { ...usage, copied: true }))
    })
    .catch((err) => {
      console.error(err)
    })

/**
 * A thunk that loads a resource from N3 data and adds to state.
 * @param {rdf.Dataset} dataset containing the resource.
 * @param {string} URI for the resource.
 * @param {string} resourceTemplateId if known.
 * @param {string} errorKey
 * @param {boolean} asNewResource if true, does not set URI for the resource.
 * @return {boolean} true if successful
 */
export const newResourceFromDataset =
  (dataset, uri, resourceTemplateId, errorKey, asNewResource) => (dispatch) => {
    const newResourceTemplateId =
      resourceTemplateId ||
      resourceTemplateIdFromDataset(chooseURI(dataset, uri), dataset)
    return dispatch(
      addResourceFromDataset(
        dataset,
        uri,
        newResourceTemplateId,
        errorKey,
        asNewResource,
      ),
    )
      .then(([resource, usedDataset]) => {
        const unusedDataset = dataset.difference(usedDataset)
        dispatch(
          setUnusedRDF(
            resource.key,
            unusedDataset.size > 0 ? unusedDataset.toCanonical() : null,
          ),
        )
        dispatch(loadRelationships(resource.key, resource.uri, unusedDataset))
        dispatch(setCurrentResource(resource.key))
        if (!asNewResource) dispatch(loadResourceFinished(resource.key))
        return true
      })
      .catch((err) => {
        // ResourceTemplateErrors have already been dispatched.
        if (err.name !== "ResourceTemplateError") {
          console.error(err)
          dispatch(
            addError(
              errorKey,
              `Error retrieving ${resourceTemplateId}: ${err.message || err}`,
            ),
          )
        }
        return false
      })
  }

// The history entry for a resource just saved, built from the editor's copy
// rather than fetching the resource back
const savedResourceResult = (resource, group, editGroups) =>
  resultFromDataset(resource.uri, new GraphBuilder(resource).graph, {
    group,
    editGroups,
    updated_at: new Date().toISOString(),
  })

// A thunk that publishes (saves) a new resource
export const saveNewResource =
  (resourceKey, group, editGroups, errorKey, keycloak) =>
  (dispatch, getState) => {
    const state = getState()
    const resource = selectFullSubject(state, resourceKey)
    const currentUser = selectUser(state)
    const unusedRDF = selectUnusedRDF(state, resourceKey)

    dispatch(clearErrors(errorKey))

    return postResource(
      resource,
      currentUser,
      group,
      editGroups,
      keycloak,
      unusedRDF,
    )
      .then((resourceUrl) => {
        dispatch(setBaseURL(resourceKey, resourceUrl))
        dispatch(setResourceGroup(resourceKey, group, editGroups))
        dispatch(saveResourceFinished(resourceKey))
        dispatch(addUserResourceHistory(resourceUrl, keycloak))
        dispatch(
          addResourceHistoryByResult(
            savedResourceResult(
              { ...resource, uri: resourceUrl },
              group,
              editGroups,
            ),
          ),
        )
        dispatch(
          addTemplateResourceHistory(
            selectFullSubject(getState(), resourceKey),
            keycloak,
          ),
        )
      })
      .catch((err) => {
        console.error(err)
        dispatch(
          addError(
            errorKey,
            `Error saving new resource: ${err.message || err}`,
          ),
        )
      })
  }

// A thunk that saves an existing resource
export const saveResource =
  (resourceKey, group, editGroups, errorKey, keycloak) =>
  (dispatch, getState) => {
    const state = getState()
    const resource = selectFullSubject(state, resourceKey)
    const currentUser = selectUser(state)
    const unusedRDF = selectUnusedRDF(state, resourceKey)

    dispatch(clearErrors(errorKey))

    return putResource(
      resource,
      currentUser,
      group,
      editGroups,
      null,
      keycloak,
      unusedRDF,
    )
      .then(() => {
        dispatch(setResourceGroup(resourceKey, group, editGroups))
        dispatch(saveResourceFinished(resourceKey))
        dispatch(addUserResourceHistory(resource.uri, keycloak))
        dispatch(
          addResourceHistoryByResult(
            savedResourceResult(resource, group, editGroups),
          ),
        )
        dispatch(addTemplateResourceHistory(resource, keycloak))
        dispatch(clearVersions(resourceKey))
      })
      .catch((err) => {
        console.error(err)
        dispatch(addError(errorKey, `Error saving: ${err.message || err}`))
      })
  }

/**
 * A thunk that expands a property based on resource template and adds to state.
 * Note that this is NOT showing/hiding a property.
 */
export const expandProperty =
  (propertyKey, errorKey) => (dispatch, getState) => {
    const property = selectProperty(getState(), propertyKey)
    let promises
    if (property.propertyTemplate.type === "resource") {
      promises = property.propertyTemplate.valueSubjectTemplateKeys.map(
        (resourceTemplateId) =>
          dispatch(newSubject(null, resourceTemplateId, {}, errorKey)).then(
            (subject) =>
              dispatch(
                newPropertiesFromTemplates(subject, false, errorKey),
              ).then((properties) => {
                subject.properties = properties
                const newValue = newValueSubject(
                  property,
                  property.propertyTemplate.defaultUri,
                  subject,
                )
                return dispatch(addValueAction(newValue))
              }),
          ),
      )
    } else {
      property.values = defaultValuesFor(property)
      if (!_.isEmpty(property.values)) property.show = true
      promises = [
        dispatch(
          addPropertyAction(
            _.pick(property, [
              "key",
              "subjectKey",
              "propertyTemplateKey",
              "propertyUri",
              "show",
              "values",
            ]),
          ),
        ),
      ]
    }
    return Promise.all(promises).then(() =>
      dispatch(showProperty(property.key)),
    )
  }

/**
 * A thunk that clears the values from a property from state (the opposite of expandProperty).
 * Note that this is NOT showing/hiding a property.
 */
export const contractProperty = (propertyKey) => (dispatch, getState) => {
  const property = selectProperty(getState(), propertyKey)
  property.values = null
  dispatch(addPropertyAction(property))
}

/**
 * A thunk that adds a new value subject that is based on an existing value subject (i.e., "add another").
 */
export const addSiblingValueSubject =
  (valueKey, errorKey) => (dispatch, getState) => {
    const value = selectValue(getState(), valueKey)
    // key, not id: the key is the ref the parent pinned, so the sibling is
    // built against the same version as the value it sits beside. The id
    // resolves to whatever the profile says today.
    return dispatch(
      newSubject(null, value.valueSubject.subjectTemplate.key, {}, errorKey),
    ).then((subject) =>
      dispatch(newPropertiesFromTemplates(subject, false, errorKey)).then(
        (properties) => {
          subject.properties = properties
          const newValue = newValueSubject(
            value.property,
            value.propertyUri,
            subject,
          )
          return dispatch(addValueAction(newValue, valueKey))
        },
      ),
    )
  }

/**
 * A thunk that resets a nested resource value to a fresh blank subject of the same template.
 */
export const resetValueSubject =
  (valueKey, errorKey) => (dispatch, getState) => {
    const value = selectValue(getState(), valueKey)
    // key, not id: reset means "a fresh one of exactly this", including the
    // version it was pinned to. See addSiblingValueSubject.
    const templateRef = value.valueSubject.subjectTemplate.key
    return dispatch(newSubject(null, templateRef, {}, errorKey)).then(
      (subject) =>
        dispatch(newPropertiesFromTemplates(subject, false, errorKey)).then(
          (properties) => {
            subject.properties = properties
            const newValue = newValueSubject(
              value.property,
              value.propertyUri,
              subject,
            )
            dispatch(addValueAction(newValue, valueKey))
            dispatch(removeValueAction(valueKey))
          },
        ),
    )
  }

export const addMainTitle =
  (resourceKey, mainTitle) => (dispatch, getState) => {
    const property = selectMainTitleProperty(getState(), resourceKey)
    if (!property) return

    if (_.isEmpty(property.valueKeys)) {
      const value = newLiteralValue(
        property,
        mainTitle.propertyUri,
        mainTitle.literal,
        mainTitle.lang,
      )
      return dispatch(addValueAction(value))
    }

    return dispatch(
      updateLiteralValue(
        property.valueKeys[0],
        mainTitle.literal,
        mainTitle.lang,
      ),
    )
  }
