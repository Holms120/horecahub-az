import i18n from '../i18n'
import { storageSet } from './safeStorage'
import { splitLang, isLocalizedPath, localizedPath } from './urls'

export function switchLanguage(lang) {
  storageSet('lang', lang)
  const { path } = splitLang(window.location.pathname)
  if (isLocalizedPath(path)) {
    const { search, hash } = window.location
    window.location.assign(localizedPath(lang, path) + search + hash)
    return
  }
  // Forms, chats, listings: switch in place so nothing typed is lost.
  i18n.changeLanguage(lang)
  document.documentElement.lang = lang
}
