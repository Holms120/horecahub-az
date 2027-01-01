import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import az from './az.json'
import ru from './ru.json'
import en from './en.json'
import { resolveInitialLang } from '../lib/initialLang'

const lng = import.meta.env.SSR ? 'az' : resolveInitialLang()

i18n.use(initReactI18next).init({
  resources: { az: { translation: az }, ru: { translation: ru }, en: { translation: en } },
  // resolveInitialLang goes through safeStorage: this runs at module scope,
  // before React mounts, so a SecurityError here would blank the entire app.
  lng,
  fallbackLng: 'az',
  interpolation: { escapeValue: false }
})

if (!import.meta.env.SSR) document.documentElement.lang = lng

export default i18n
