// Copyright 2020 Stanford University see LICENSE for license

import { setRelationships, setSearchRelationships } from "actions/relationships"
import { fetchResource } from "sinopiaApi"
import { isBlueCoreUri } from "utilities/Utilities"
import rdf from "rdf-ext"

const BF = "http://id.loc.gov/ontologies/bibframe/"

// With subjectUri, only that subject's refs; otherwise any subject's.
const refsFromDataset = (dataset, subjectUri = null) => {
  const subject = subjectUri ? rdf.namedNode(subjectUri) : null
  // Only Blue Core resources can be fetched and displayed as relationships.
  // External refs (e.g. bf:hasItem pointing at id.loc.gov) are omitted.
  const getObjectUris = (predicate) =>
    dataset
      .match(subject, rdf.namedNode(predicate), null)
      .toArray()
      .map((quad) => quad.object.value)
      .filter(isBlueCoreUri)

  return {
    bfAdminMetadataRefs: getObjectUris(`${BF}adminMetadata`),
    bfItemRefs: getObjectUris(`${BF}hasItem`),
    bfInstanceRefs: [
      ...getObjectUris(`${BF}hasInstance`),
      ...getObjectUris(`${BF}itemOf`),
    ],
    bfWorkRefs: getObjectUris(`${BF}instanceOf`),
  }
}

/**
 * A thunk that records a loaded resource's relationships in the triples its
 * template can't edit (e.g. bf:hasInstance on a Work template with no
 * hasInstance property). Those in its values are already tracked on the
 * subject via updateBibframeRefs; selectRelationships merges the two.
 * @param {string} resourceKey the loaded resource
 * @param {string} uri its URI; nothing is recorded without one
 * @param {rdf.Dataset} unusedDataset the triples its template didn't use
 */
export const loadRelationships =
  (resourceKey, uri, unusedDataset) => (dispatch) => {
    if (!uri || !unusedDataset?.size) return
    dispatch(setRelationships(resourceKey, refsFromDataset(unusedDataset, uri)))
  }

/**
 * A thunk that loads relationships for a search result by fetching the resource
 * and extracting BIBFRAME ref predicates from its dataset.
 */
export const loadSearchRelationships = (uri) => (dispatch) =>
  fetchResource(uri)
    .then(([dataset]) => {
      dispatch(setSearchRelationships(uri, refsFromDataset(dataset)))
      return true
    })
    .catch((err) => {
      console.warn(
        `Could not load relationships for ${uri}: ${err.message || err}`,
      )
      return false
    })
