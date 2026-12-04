import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import fetchLocDetails, { detailsFor } from "utilities/LocDetails"

// Wait for the highlight to settle so arrowing through rows doesn't fetch each
const FETCH_DEBOUNCE_MS = 200

const Section = ({ title, items }) =>
  items.length > 0 && (
    <div className="lcsh-detail-section">
      <strong>{title}</strong>
      <ul className="lcsh-detail-list">
        {items.map((item, index) => (
          <li key={`${item}-${index}`}>{item}</li>
        ))}
      </ul>
    </div>
  )

Section.propTypes = {
  title: PropTypes.string.isRequired,
  items: PropTypes.arrayOf(PropTypes.string).isRequired,
}

const LcshDetailsPanel = ({ hit }) => {
  // Remembers which hit the state belongs to, so a late response for a
  // previous hit is never shown
  const [state, setState] = useState({
    uri: null,
    details: null,
    failed: false,
  })

  useEffect(() => {
    if (!hit || hit.kind === "hub") return undefined
    let current = true
    const timer = setTimeout(() => {
      fetchLocDetails(hit.uri)
        .then((parsed) => {
          if (current)
            setState({
              uri: hit.uri,
              details: detailsFor(parsed, hit.kind),
              failed: false,
            })
        })
        .catch(() => {
          if (current) setState({ uri: hit.uri, details: null, failed: true })
        })
    }, FETCH_DEBOUNCE_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hit?.uri, hit?.kind])

  if (!hit) return <div className="lcsh-details" />

  const link = (type) => (
    <div className="lcsh-details-type">
      {type && `${type} - `}
      <a href={hit.uri} target="_blank" rel="noreferrer">
        view on id.loc.gov
      </a>
    </div>
  )

  if (hit.kind === "hub") {
    const context = [].concat(hit.context || [])
    return (
      <div className="lcsh-details">
        <div className="lcsh-details-label">{hit.label}</div>
        {context.map((line) => (
          <div className="lcsh-detail-section" key={line}>
            {line}
          </div>
        ))}
      </div>
    )
  }

  if (state.uri !== hit.uri)
    return <div className="lcsh-details lcsh-details-loading">Loading...</div>

  if (state.failed)
    return (
      <div className="lcsh-details">
        <div className="lcsh-details-label">{hit.label}</div>
        <p>Details unavailable</p>
        {link("")}
      </div>
    )

  const d = state.details
  return (
    <div className="lcsh-details">
      <div className="lcsh-details-label">{d.label || hit.label}</div>
      <div className="lcsh-details-id">{d.id}</div>
      {link(d.type)}
      <Section title="Notes" items={d.notes} />
      <Section title="Variants" items={d.variants} />
      <Section title="Sources" items={d.sources} />
      <Section title="LC Classification" items={d.lcClassification} />
      <Section title="Has Broader Authority" items={d.broader} />
      {d.extra.length > 0 && (
        <details className="lcsh-extra-details">
          <summary>Extra details</summary>
          {d.extra.map(({ property, values }) => (
            <Section key={property} title={property} items={values} />
          ))}
        </details>
      )}
    </div>
  )
}

LcshDetailsPanel.propTypes = {
  hit: PropTypes.shape({
    uri: PropTypes.string,
    label: PropTypes.string,
    kind: PropTypes.string,
    context: PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.arrayOf(PropTypes.string),
    ]),
  }),
}

export default LcshDetailsPanel
