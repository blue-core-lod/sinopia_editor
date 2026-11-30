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

const hasInstancePattern =
  /^<([^>]+)> <http:\/\/id\.loc\.gov\/ontologies\/bibframe\/hasInstance> <([^>]+)> \.$/

// A work's instances: those in its values, plus bf:hasInstance triples its
// template can't edit (a Work template may have no hasInstance property).
// Unused RDF is canonical N-Quads, one triple per line.
export const selectInstanceUris = (state, resourceKey) => {
  const { bfInstanceRefs } = selectRelationships(state, resourceKey)
  const uri = selectNormSubject(state, resourceKey)?.uri
  const unusedRDF = selectUnusedRDF(state, resourceKey)
  const unusedRefs = (unusedRDF || "")
    .split("\n")
    .map((line) => line.match(hasInstancePattern))
    .filter((match) => match && match[1] === uri && isBlueCoreUri(match[2]))
    .map((match) => match[2])
  return _.uniq([...bfInstanceRefs, ...unusedRefs])
}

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
