import { storageGet } from './safeStorage'
import { LANGS, splitLang, isLocalizedPath, localizedPath } from './urls'

// Language of the first render. The URL decides on translated pages; the
// saved choice only matters where the URL cannot express a language.
export function resolveInitialLang() {
  const { lang, prefix, path } = splitLang(window.location.pathname)
  if (prefix) return lang

  const saved = storageGet('lang')
  if (!LANGS.includes(saved) || saved === 'az') return 'az'

  // A returning visitor who picked RU/EN lands on an Azerbaijani link: show
  // their language and keep the address bar honest. replaceState, not a
  // reload, so an auth hash in the URL survives.
  if (isLocalizedPath(path)) {
    const { search, hash } = window.location
    window.history.replaceState(window.history.state, '', localizedPath(saved, path) + search + hash)
  }
  return saved
}
