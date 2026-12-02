import { useEffect, useRef, useState } from "react"
import {
  searchLcshNaf,
  searchGeoSubdivisions,
  searchHubs,
} from "utilities/lcshSearch"

const DEBOUNCE_MS = 300
const MIN_TYPED_LENGTH = 2

const GROUP_TITLES = {
  lcsh: { simple: "Simple", lcnaf: "LCNAF", complex: "Complex" },
  geo: { geo: "Geo Subdiv." },
  hubs: { hubs: "Hubs" },
}

// An error group for each group the tab shows, for a search that failed outright
const errorGroups = (tab) =>
  Object.fromEntries(
    Object.entries(GROUP_TITLES[tab] || GROUP_TITLES.lcsh).map(
      ([key, title]) => [key, { error: `Couldn't search ${title}` }],
    ),
  )

// Debounced typeahead for the LCSH modal. `chips` is an array of chip labels.
const useLcshTypeahead = ({ tab, typed, chips, nameFilter = "all" }) => {
  const [groups, setGroups] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const requestId = useRef(0)
  const mounted = useRef(true)
  // Key on chip contents so a new array with the same labels doesn't re-query.
  const chipsKey = JSON.stringify(chips)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    // Bump before the debounce so a request still in flight from the previous
    // tab or query can't land while this one waits
    requestId.current += 1
    const id = requestId.current
    const trimmed = typed.trim()
    const chipLabels = JSON.parse(chipsKey)
    const searchable =
      trimmed.length >= MIN_TYPED_LENGTH ||
      (tab === "lcsh" && chipLabels.length >= 1)

    if (!searchable) {
      setGroups({})
      setIsLoading(false)
      return undefined
    }

    const timer = setTimeout(() => {
      setIsLoading(true)

      let promise
      if (tab === "geo") {
        promise = searchGeoSubdivisions(typed).then((geo) => ({ geo }))
      } else if (tab === "hubs") {
        promise = searchHubs(typed).then((hubs) => ({ hubs }))
      } else {
        promise = searchLcshNaf({ typed, chips: chipLabels, nameFilter }).then(
          ({ simple, lcnaf, complex }) => ({ simple, lcnaf, complex }),
        )
      }

      const isCurrent = () => mounted.current && id === requestId.current
      promise
        .then((result) => {
          if (!isCurrent()) return
          setGroups(result)
          setIsLoading(false)
        })
        .catch(() => {
          if (!isCurrent()) return
          setGroups(errorGroups(tab))
          setIsLoading(false)
        })
    }, DEBOUNCE_MS)

    return () => clearTimeout(timer)
  }, [tab, typed, chipsKey, nameFilter])

  return { groups, isLoading }
}

export default useLcshTypeahead
