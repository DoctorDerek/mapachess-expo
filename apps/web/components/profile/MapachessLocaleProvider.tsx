"use client"

import { useSelector } from "@xstate/react"
import {
  createContext,
  useContext,
  useLayoutEffect,
  type ReactNode,
} from "react"
import type { ActorRefFrom } from "xstate"
import loadCatalog, {
  type MapachessCatalog,
} from "@mapachess/localization/catalog"
import resolveLocale, {
  DEFAULT_LOCALE,
  LOCALE_LANGUAGE_TAGS,
  type ShippedLocale,
} from "@mapachess/localization/locale"
import profileMachine, {
  selectCurrentPlayerData,
  selectPendingPlayerData,
} from "@mapachess/profile/profile-machine"
import ProfileFrame from "@/components/profile/ProfileFrame"

const LocaleContext = createContext<ShippedLocale>(DEFAULT_LOCALE)

export const useMapachessLocale = (): ShippedLocale => useContext(LocaleContext)

export const useMapachessCopy = (): MapachessCatalog =>
  loadCatalog(useMapachessLocale())

export default function MapachessLocaleProvider({
  actor,
  children,
}: Readonly<{
  actor: ActorRefFrom<typeof profileMachine>
  children: ReactNode
}>) {
  const selection = useSelector(actor, (snapshot) => {
    if (snapshot.matches("loading")) return undefined
    return (
      (selectPendingPlayerData(snapshot) ?? selectCurrentPlayerData(snapshot))
        ?.settings.locale ?? null
    )
  })
  if (selection === undefined)
    return (
      <main>
        <ProfileFrame />
      </main>
    )
  const locale = resolveLocale({
    selection,
    preferences: globalThis.navigator?.languages ?? [],
  })
  return <MapachessLanguage locale={locale}>{children}</MapachessLanguage>
}

export function MapachessLanguage({
  locale,
  children,
}: {
  locale: ShippedLocale
  children: ReactNode
}) {
  useLayoutEffect(() => {
    const previousLanguage = document.documentElement.lang
    document.documentElement.lang = LOCALE_LANGUAGE_TAGS[locale]
    return () => {
      document.documentElement.lang = previousLanguage
    }
  }, [locale])
  return <LocaleContext value={locale}>{children}</LocaleContext>
}
