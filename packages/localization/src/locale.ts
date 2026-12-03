export const CANDIDATE_LOCALES = Object.freeze([
  "en",
  "zh-Hans",
  "ru",
  "es-419",
  "pt-BR",
  "de",
  "ko",
  "fr",
  "ja",
  "tr",
  "pl",
  "zh-Hant",
  "es-ES",
  "it",
  "th",
] as const)

export type CandidateLocale = (typeof CANDIDATE_LOCALES)[number]

export const SHIPPED_LOCALES = Object.freeze(["en", "es-419"] as const)
export type ShippedLocale = (typeof SHIPPED_LOCALES)[number]
export const DEFAULT_LOCALE = "en" satisfies ShippedLocale
export const LOCALE_LABELS = Object.freeze({
  en: "English (US)",
  "es-419": "Español (México)",
} satisfies Readonly<Record<ShippedLocale, string>>)

export const LOCALE_LANGUAGE_TAGS = Object.freeze({
  en: "en-US",
  "es-419": "es-MX",
} satisfies Readonly<Record<ShippedLocale, string>>)

export const isShippedLocale = (value: unknown): value is ShippedLocale =>
  SHIPPED_LOCALES.some((locale) => locale === value)

function canonicalLanguageTag(value: string | null | undefined) {
  if (!value) return null
  try {
    return Intl.getCanonicalLocales(value)[0] ?? null
  } catch {
    return null
  }
}

const supportedLocale = (tag: string | null) =>
  SHIPPED_LOCALES.find(
    (locale) => locale === tag || LOCALE_LANGUAGE_TAGS[locale] === tag,
  )

export default function resolveLocale({
  selection,
  route,
  preferences = [],
}: Readonly<{
  selection?: CandidateLocale | null
  route?: string
  preferences?: readonly string[]
}>): ShippedLocale {
  const explicit =
    supportedLocale(canonicalLanguageTag(selection)) ??
    supportedLocale(canonicalLanguageTag(route))
  if (explicit) return explicit
  const tags = preferences.map(canonicalLanguageTag)
  for (const tag of tags) {
    const supported = supportedLocale(tag)
    if (supported) return supported
  }
  for (const tag of tags) {
    const base = supportedLocale(tag?.split("-")[0] ?? null)
    if (base) return base
  }
  return DEFAULT_LOCALE
}
