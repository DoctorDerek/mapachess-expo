/// <reference lib="webworker" />
import { Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist"
import createOfflineArtwork, {
  prepareShell,
} from "@/lib/offline/createOfflineArtwork"
import { PREPARE_INSTALLED_GAME } from "@/lib/offline/installedGame"
import partitionOfflineAssets, {
  SELECTED_ART_CACHE,
} from "@/lib/offline/partitionOfflineAssets"
import {
  prepareInstalledStockfish,
  serveStockfishFile,
  stockfishFiles,
} from "@/lib/stockfish/prepareWebStockfishProgram"

declare const self: ServiceWorkerGlobalScope &
  SerwistGlobalConfig & { __SW_MANIFEST?: (PrecacheEntry | string)[] }
const { core, art: artKeys } = partitionOfflineAssets(
  self.__SW_MANIFEST ?? [],
  self.location.origin,
)

const artwork = createOfflineArtwork(artKeys)
const installationIntent = "mapachess-installed-app"
const worker = new Serwist({
  precacheEntries: core,
  precacheOptions: {
    cleanupOutdatedCaches: true,
    plugins: [
      {
        handlerWillRespond: async ({ request, response }) =>
          request.destination === "worker"
            ? new Response(response.body, {
                headers: response.headers,
                status: response.status,
                statusText: response.statusText,
              })
            : response,
      },
    ],
    navigateFallback: "/",
    navigateFallbackAllowlist: [/^\/(?:\?.*)?$/],
    urlManipulation: ({ url }) => {
      if (url.origin !== self.location.origin) return []
      if (
        url.pathname === "/icon" &&
        /^\?[a-f0-9]+(?:&dpl=[^&]+)?$/.test(url.search)
      )
        return [new URL(url.pathname, url)]
      if (!url.searchParams.has("dpl")) return []
      const canonical = new URL(url)
      canonical.searchParams.delete("dpl")
      return [canonical]
    },
  },
  runtimeCaching: [
    {
      matcher: ({ url }) =>
        url.origin === self.location.origin &&
        artKeys.has(url.pathname) &&
        [...url.searchParams.keys()].every((key) => key === "dpl"),
      handler: ({ url }) => artwork.serve(url.pathname),
    },
    {
      matcher: ({ url }) =>
        url.origin === self.location.origin &&
        !url.search &&
        stockfishFiles.some((file) => file.url === url.pathname),
      handler: ({ url }) => serveStockfishFile(url.pathname),
    },
  ],
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: false,
  disableDevLogs: true,
})

let preparing: Promise<void> | undefined

function prepareInstalledGame(mode: "stage" | "installed") {
  preparing ??= (async () => {
    // 1. Remember the installation request even if the first download is interrupted.
    await caches.open(installationIntent)
    await prepareShell(worker)
    // 2. Finish both owners before accepting the candidate or starting another repair.
    const results = await Promise.allSettled([
      artwork.prepare(mode),
      prepareInstalledStockfish(mode),
    ])
    const failed = results.find((result) => result.status === "rejected")
    if (failed) throw failed.reason
  })().finally(() => {
    preparing = undefined
  })
  return preparing
}

async function installRelease() {
  if (await caches.has(installationIntent)) return prepareInstalledGame("stage")
  await prepareShell(worker)
}

self.addEventListener("install", (event) => event.waitUntil(installRelease()))
self.addEventListener("message", (event) => {
  if (
    event.origin !== self.location.origin ||
    event.data !== PREPARE_INSTALLED_GAME
  )
    return
  event.waitUntil(prepareInstalledGame("installed"))
})
self.addEventListener("activate", (event) => {
  event.waitUntil(
    worker.handleActivate(event).then(async () => {
      const cache = await caches.open(SELECTED_ART_CACHE)
      for (const key of await cache.keys()) {
        const path = new URL(key.url).pathname
        if (artKeys.get(path)?.key !== key.url) await cache.delete(key)
      }
    }),
  )
})
self.addEventListener("fetch", worker.handleFetch)
self.addEventListener("message", worker.handleCache)
