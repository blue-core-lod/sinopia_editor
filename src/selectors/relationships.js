import { selectNormSubject } from "./resources"
import { selectUnusedRDF } from "./modals"
import { isBlueCoreUri } from "utilities/Utilities"
import _ from "lodash"

// Merges relationships from the resource and inferred relationships
export const selectRelationships = (state, resourceKey) => {
  const resource = selectNormSubject(state, resourceKey) || emptyRelationships
  const relationships =
    state.entities.relationships[resourceKey] || emptyRelationships

  const mergeRelationship = (field) => {
    const resourceRelationships = resource[field] || []
    const inferredRelationships = relationships[field] || []
    return _.uniq([...resourceRelationships, ...inferredRelationships])
  }

  return {
    bfAdminMetadataRefs: mergeRelationship("bfAdminMetadataRefs"),
    bfItemRefs: mergeRelationship("bfItemRefs"),
    bfInstanceRefs: mergeRelationship("bfInstanceRefs"),
    bfWorkRefs: mergeRelationship("bfWorkRefs"),
  }
}

const BF = "http://id.loc.gov/ontologies/bibframe/"

// The Blue Core objects of a resource's predicate in the triples its template
// can't edit. Unused RDF is canonical N-Quads, one triple per line.
const unusedObjectUris = (state, resourceKey, predicate) => {
  const uri = selectNormSubject(state, resourceKey)?.uri
  const prefix = `<${uri}> <${predicate}> <`
  return (selectUnusedRDF(state, resourceKey) || "")
    .split("\n")
    .filter((line) => line.startsWith(prefix) && line.endsWith("> ."))
    .map((line) => line.slice(prefix.length, -"> .".length))
    .filter(isBlueCoreUri)
}

// A work's instances: those in its values, plus bf:hasInstance triples its
// template can't edit (a Work template may have no hasInstance property).
export const selectInstanceUris = (state, resourceKey) =>
  _.uniq([
    ...selectRelationships(state, resourceKey).bfInstanceRefs,
    ...unusedObjectUris(state, resourceKey, `${BF}hasInstance`),
  ])

// An instance's works, likewise from bf:instanceOf
export const selectWorkUris = (state, resourceKey) =>
  _.uniq([
    ...selectRelationships(state, resourceKey).bfWorkRefs,
    ...unusedObjectUris(state, resourceKey, `${BF}instanceOf`),
  ])

const emptyRelationships = {
  bfAdminMetadataRefs: [],
  bfItemRefs: [],
  bfInstanceRefs: [],
  bfWorkRefs: [],
}

export const hasRelationships = (state, resourceKey) =>
  !isEmpty(selectRelationships(state, resourceKey))

export const hasSearchRelationships = (state, uri) =>
  !isEmpty(selectSearchRelationships(state, uri))

export const selectSearchRelationships = (state, uri) => {
  const relationshipResults = state.search.resource?.relationshipResults || {}
  return relationshipResults[uri]
}

const isEmpty = (relationships) => {
  if (_.isEmpty(relationships)) return true
  return Object.values(relationships).every((refs) => _.isEmpty(refs))
}
