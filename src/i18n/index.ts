import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ru from '../locales/ru'
import en from '../locales/en'

const STORAGE_KEY = 'webcam-scan-lang'

function detectLanguage(): 'ru' | 'en' {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'ru' || saved === 'en') return saved
  const nav = navigator.language?.toLowerCase() || ''
  return nav.startsWith('ru') ? 'ru' : 'en'
}

void i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: ru },
    en: { translation: en }
  },
  lng: detectLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false }
})

export function setLanguage(lang: 'ru' | 'en'): void {
  localStorage.setItem(STORAGE_KEY, lang)
  void i18n.changeLanguage(lang)
}

export default i18n
