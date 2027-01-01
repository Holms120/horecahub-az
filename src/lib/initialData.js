// Data the server already fetched to render the page. The browser starts from
// it instead of a spinner, then refreshes it in the background.
let store = {}

export function setInitialData(data) {
  store = data || {}
}

export function getInitialData(key) {
  return store[key] ?? null
}
