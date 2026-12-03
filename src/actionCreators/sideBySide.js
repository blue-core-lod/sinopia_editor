// Copyright 2026 Stanford University see LICENSE for license

import rdf from "rdf-ext"
import _ from "lodash"
import { addError, clearErrors } from "actions/errors"
import { setCurrentResource, showSideBySide } from "actions/resources"
import { dispatchResourceSideBySide, loadResource } from "./resources"
import { fetchResource } from "sinopiaApi"
import {
  selectNormSubject,
  selectResourceKeys,
  selectResourceUriMap,
} from "selectors/resources"
import { selectInstanceUris, selectWorkUris } from "selectors/relationships"

const secondaryInstanceClass =
  "http://id.loc.gov/ontologies/bflc/SecondaryInstance"

// A work can have several instances. Only one is primary: the others are
// typed bflc:SecondaryInstance.
const isPrimaryInstance = (uri, dataset) =>
  dataset.match(
    rdf.namedNode(uri),
    rdf.namedNode("http://www.w3.org/1999/02/22-rdf-syntax-ns#type"),
    rdf.namedNode(secondaryInstanceClass),
  ).size === 0

// Checks the open instances first, from state, then fetches the others
// together and takes the first primary one, in order. Falls back to the first
// instance if none can be shown to be primary.
// @return {Promise<{uri, fetched}>} fetched is its [dataset, response] if it
//   was fetched here, for loadResource
const findPrimaryInstance = async (instanceUris, getState) => {
  const state = getState()
  const uriMap = selectResourceUriMap(state)
  if (instanceUris.length === 1) return { uri: instanceUris[0] }
  const openPrimaryUri = instanceUris.find((uri) => {
    if (!uriMap[uri]) return false
    const classes = selectNormSubject(state, uriMap[uri]).classes || []
    return !classes.includes(secondaryInstanceClass)
  })
  if (openPrimaryUri) return { uri: openPrimaryUri }

  const unopenedUris = instanceUris.filter((uri) => !uriMap[uri])
  const fetches = await Promise.all(
    unopenedUris.map((uri) =>
      fetchResource(uri).catch((err) => {
        console.warn(`Could not check instance ${uri}: ${err.message || err}`)
        return null
      }),
    ),
  )
  const fetchedByUri = _.zipObject(unopenedUris, fetches)
  const uri =
    unopenedUris.find(
      (uri) =>
        fetchedByUri[uri] && isPrimaryInstance(uri, fetchedByUri[uri][0]),
    ) || instanceUris[0]
  return { uri, fetched: fetchedByUri[uri] || null }
}

/**
 * A thunk that shows a work's primary instance beside it, opening the
 * instance if it isn't open already. The work stays the current resource.
 * @return {Promise<boolean>} true if the instance is shown; false if there is
 *   none, it couldn't be loaded, or the user is choosing its template first
 *   (it is shown once they do).
 */
export const showInstanceBesideWork =
  (workKey, errorKey, keycloak) => async (dispatch, getState) => {
    dispatch(clearErrors(errorKey))
    const instanceUris = selectInstanceUris(getState(), workKey)
    if (instanceUris.length === 0) {
      dispatch(
        addError(errorKey, "This work has no instances to show beside it."),
      )
      return false
    }

    const { uri, fetched } = await findPrimaryInstance(instanceUris, getState)
    // The work may have been closed while the instances were checked
    if (!selectResourceKeys(getState()).includes(workKey)) return false
    const openKey = selectResourceUriMap(getState())[uri]
    if (openKey) {
      dispatch(showSideBySide(workKey, openKey))
      return true
    }

    const pairing = { workKey }
    const result = await dispatch(
      loadResource(uri, errorKey, { keycloak, pairing, fetched }),
    )
    if (!result) return false
    return dispatch(dispatchResourceSideBySide(result, uri, pairing, keycloak))
  }

/**
 * A thunk that shows an instance beside its work, opening the work if it isn't
 * open already. The work becomes the current resource, as when the instance is
 * shown from the work. This instance is shown, whether primary or not.
 * @return {Promise<boolean>} true if they are shown; false if there is no
 *   work, it couldn't be loaded, or the user is choosing its template first
 *   (they are shown once they do).
 */
export const showWorkBesideInstance =
  (instanceKey, errorKey, keycloak) => async (dispatch, getState) => {
    dispatch(clearErrors(errorKey))
    // An instance is of one work; if it names more, the first is used
    const [uri] = selectWorkUris(getState(), instanceKey)
    if (!uri) {
      dispatch(
        addError(errorKey, "This instance has no work to show beside it."),
      )
      return false
    }

    const openKey = selectResourceUriMap(getState())[uri]
    if (openKey) {
      dispatch(setCurrentResource(openKey))
      dispatch(showSideBySide(openKey, instanceKey))
      return true
    }

    const pairing = { instanceKey }
    const result = await dispatch(
      loadResource(uri, errorKey, { keycloak, pairing }),
    )
    if (!result) return false
    return dispatch(dispatchResourceSideBySide(result, uri, pairing, keycloak))
  }
