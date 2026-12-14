import type { Serwist } from "serwist"
import { CHARACTER_PACK_ROOT } from "@/assets/characterArtPaths"
import { CHESS_APPEARANCE_PACK_ROOT } from "@/assets/chessAppearancePaths"
import {
  retainedCharacterArt,
  retainedChessAppearance,
} from "@/lib/presentation/retainedArtPacks"
import { faviconEdge, installIconPath, installIconSizes } from "./installedGame"
import {
  finalizedAfterPrerender,
  SELECTED_ART_CACHE,
  type OfflineFile,
} from "./partitionOfflineAssets"

const MAX_DOWNLOADS = 10

function packStore(path: string) {
  if (path.startsWith(CHARACTER_PACK_ROOT + "/")) return retainedCharacterArt
  if (path.startsWith(CHESS_APPEARANCE_PACK_ROOT + "/"))
    return retainedChessAppearance
}

async function digestMatches(bytes: ArrayBuffer, file: OfflineFile) {
  const hash = await crypto.subtle.digest("SHA-256", bytes)
  return (
    "sha256-" + btoa(String.fromCharCode(...new Uint8Array(hash))) ===
    file.integrity
  )
}

async function valid(
  response: Response | undefined,
  file: OfflineFile,
  shell?: ReadonlyMap<string, string>,
) {
  if (response?.status !== 200) return false
  if (file.integrity)
    return digestMatches(await response.clone().arrayBuffer(), file)
  if (!shell) return false
  const path = new URL(file.url).pathname
  const type = response.headers.get("Content-Type")
  if (finalizedAfterPrerender(path))
    return (
      type?.includes("javascript") &&
      (await response.clone().text()).includes("self.__SSG_MANIFEST=")
    )
  if (path === "/manifest.webmanifest") {
    const manifest: unknown = await response
      .clone()
      .json()
      .catch(() => null)
    if (
      !manifest ||
      typeof manifest !== "object" ||
      !("start_url" in manifest) ||
      manifest.start_url !== "/" ||
      !("id" in manifest) ||
      manifest.id !== "/" ||
      !("scope" in manifest) ||
      manifest.scope !== "/" ||
      !("display" in manifest) ||
      manifest.display !== "standalone" ||
      !("icons" in manifest)
    )
      return false
    const icons = manifest.icons
    return (
      Array.isArray(icons) &&
      installIconSizes.every((edge) =>
        icons.some(
          (icon: unknown) =>
            !!icon &&
            typeof icon === "object" &&
            "src" in icon &&
            icon.src === installIconPath(edge) &&
            "sizes" in icon &&
            icon.sizes === edge + "x" + edge &&
            "type" in icon &&
            icon.type === "image/png",
        ),
      )
    )
  }
  const edge =
    path === "/icon"
      ? faviconEdge
      : installIconSizes.find((size) => path === installIconPath(size))
  if (edge && type?.includes("image/png")) {
    const image = new DataView(await response.clone().arrayBuffer())
    return (
      image.byteLength >= 24 &&
      image.getUint32(0) === 0x89504e47 &&
      image.getUint32(16) === edge &&
      image.getUint32(20) === edge
    )
  }
  if (path !== "/" || !type?.includes("text/html")) return false
  const html = await response.clone().text()
  if (!html.includes("</html>")) return false
  const chunks = html.matchAll(
    /(?:src|href)="(\/_next\/static\/[^"?]+\.(?:js|css))["?]/g,
  )
  let hasScript = false
  for (const [, chunk] of chunks) {
    if (!chunk || !shell.has(new URL(chunk, file.url).href)) return false
    if (chunk.endsWith(".js")) hasScript = true
  }
  return hasScript
}

async function finishAll<T>(
  items: IterableIterator<T>,
  process: (item: T) => Promise<void>,
) {
  async function nextFiles() {
    for (const item of items) await process(item)
  }
  const results = await Promise.allSettled(
    Array.from({ length: MAX_DOWNLOADS }, nextFiles),
  )
  const failed = results.find((result) => result.status === "rejected")
  if (failed) throw failed.reason
}

async function requireStored(
  cache: Cache,
  file: OfflineFile,
  shell?: ReadonlyMap<string, string>,
) {
  const response = await cache.match(file.key)
  if (!response || !(await valid(response, file, shell)))
    throw Error("Offline resource was not retained")
  return response
}

export async function prepareShell(
  worker: Pick<
    Serwist,
    "getUrlsToPrecacheKeys" | "getIntegrityForPrecacheKey" | "precacheStrategy"
  >,
) {
  const shell = worker.getUrlsToPrecacheKeys()
  const cache = await caches.open(worker.precacheStrategy.cacheName)
  await finishAll(shell.entries(), async ([url, key]) => {
    const file = {
      url,
      key,
      integrity: worker.getIntegrityForPrecacheKey(key) ?? "",
    }
    const saved = await cache.match(key)
    if (await valid(saved, file, shell)) return
    const replacement = await fetch(url, {
      cache: saved || file.key !== file.url ? "reload" : "default",
      integrity: file.integrity,
    })
    if (!(await valid(replacement, file, shell)))
      throw Error("Invalid offline shell resource")
    await cache.put(key, replacement)
    await requireStored(cache, file, shell)
  })
}

export default function createOfflineArtwork(
  art: ReadonlyMap<string, OfflineFile>,
) {
  const pending = new Map<string, Promise<Response>>()
  async function acquire(path: string, file: OfflineFile) {
    const cache = await caches.open(SELECTED_ART_CACHE).catch(() => undefined)
    const saved = await cache?.match(file.key).catch(() => undefined)
    if (saved && (await valid(saved, file))) return saved
    const pack = await packStore(path)
      ?.read(path)
      .catch(() => undefined)
    const response =
      pack && (await digestMatches(pack, file))
        ? new Response(pack)
        : await fetch(file.url, {
            integrity: file.integrity,
            cache: saved ? "reload" : "default",
          })
    if (!(await valid(response, file))) throw Error("Invalid offline artwork")
    await cache?.put(file.key, response.clone()).catch(() => undefined)
    return response
  }
  async function serve(path: string) {
    const file = art.get(path)
    if (!file) throw Error("Unknown artwork")
    let task = pending.get(path)
    if (!task) {
      task = acquire(path, file).finally(() => pending.delete(path))
      pending.set(path, task)
    }
    return (await task).clone()
  }

  async function prepare(mode: "stage" | "installed") {
    const cache = await caches.open(SELECTED_ART_CACHE)
    await finishAll(art.entries(), async ([path, file]) => {
      await serve(path)
      const stored = await requireStored(cache, file)
      const store = mode === "installed" ? packStore(path) : undefined
      if (!store) return
      const retained = await store.read(path).catch(() => undefined)
      if (!retained || !(await digestMatches(retained, file)))
        await store
          .write(path, await stored.arrayBuffer())
          .catch(() => undefined)
    })
  }
  return { serve, prepare }
}
