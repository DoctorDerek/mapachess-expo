import {
  STOCKFISH_18_WEB_WASM_ARTIFACT as binary,
  STOCKFISH_18_WEB_LOADER_ARTIFACT as loader,
  type StockfishWebRuntimeArtifact,
} from "@mapachess/stockfish/web-runtime-identity"
import createRetainedRelease from "@/lib/offline/createRetainedRelease"

const cacheName = "mapachess-stockfish-program"
const release = loader.sha256 + "." + binary.sha256
const retainedProgram = createRetainedRelease(
  cacheName,
  "verified-program",
  (value) => {
    if (!value || typeof value !== "object") return undefined
    return {
      loader:
        "loader" in value && value.loader instanceof ArrayBuffer
          ? value.loader
          : undefined,
      binary:
        "binary" in value && value.binary instanceof ArrayBuffer
          ? value.binary
          : undefined,
    }
  },
)
let pending: Promise<readonly [Blob, Blob]> | null = null

function programFile(artifact: StockfishWebRuntimeArtifact) {
  const url = "/stockfish-runtime/" + artifact.fileName
  const key = url + "?sha256=" + artifact.sha256
  const digest = Uint8Array.from(artifact.sha256.match(/../g) ?? [], (pair) =>
    parseInt(pair, 16),
  )
  const integrity = "sha256-" + btoa(String.fromCharCode(...digest))
  let inFlight: Promise<ArrayBuffer> | undefined
  let unpersisted: ArrayBuffer | undefined

  async function verified(bytes: ArrayBuffer | undefined) {
    if (bytes?.byteLength !== artifact.byteLength) return false
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
    return hash.every((byte, index) => byte === digest[index])
  }

  async function read(
    cache: Cache | undefined,
    saved: ArrayBuffer | undefined,
  ) {
    if (saved && (await verified(saved))) {
      unpersisted = undefined
      return saved
    }
    if (unpersisted) return unpersisted
    const cached = await cache
      ?.match(key)
      .then((response) => response?.arrayBuffer())
      .catch(() => undefined)
    if (cached && (await verified(cached))) return cached
    const response = await fetch(url, { integrity })
    if (!response.ok) throw Error("Unable to load " + artifact.fileName)
    const bytes = await response.arrayBuffer()
    if (!(await verified(bytes)))
      throw Error("Incomplete or invalid " + artifact.fileName)
    unpersisted = bytes
    return bytes
  }

  return {
    acquire(cache: Cache | undefined, saved: ArrayBuffer | undefined) {
      inFlight ??= read(cache, saved).finally(() => {
        inFlight = undefined
      })
      return inFlight
    },
    async cacheDownload(cache: Cache | undefined) {
      if (!cache || !unpersisted) return
      try {
        await cache.put(key, new Response(unpersisted))
        unpersisted = undefined
      } catch {
        // ONE-TIME EXCEPTION: Keep verified bytes when persistent storage is full.
      }
    },
  }
}

const loaderFile = programFile(loader)
const binaryFile = programFile(binary)

async function openProgramCache() {
  return globalThis.caches?.open(cacheName)
}

async function acquireProgram() {
  // 1. Read the committed pair and the independent HTTP responses before fetching.
  const [saved, cache] = await Promise.all([
    // ONE-TIME EXCEPTION: Online chess can use memory when storage is denied.
    retainedProgram.read(release).catch(() => undefined),
    openProgramCache().catch(() => undefined),
  ])
  const [loaderBytes, binaryBytes] = await Promise.all([
    loaderFile.acquire(cache, saved?.loader),
    binaryFile.acquire(cache, saved?.binary),
  ])
  // 2. Commit both verified members together before exposing two cache keys.
  if (saved?.loader !== loaderBytes || saved.binary !== binaryBytes)
    await retainedProgram
      .write(release, { loader: loaderBytes, binary: binaryBytes })
      .catch(() => undefined)
  // 3. Preserve a second path for browsers that deny IndexedDB or evict a store.
  await Promise.all([
    loaderFile.cacheDownload(cache),
    binaryFile.cacheDownload(cache),
  ])
  return [new Blob([loaderBytes]), new Blob([binaryBytes])] as const
}

export function loadWebStockfishBytes(): Promise<readonly [Blob, Blob]> {
  pending ??= acquireProgram().finally(() => {
    pending = null
  })
  return pending
}

export default async function prepareWebStockfishProgram(
  signal?: AbortSignal,
): Promise<Readonly<{ url: string; release: () => void }>> {
  signal?.throwIfAborted()
  // Fetch from the page. WebKit's dedicated workers can bypass a service worker.
  const [loader, binary] = await loadWebStockfishBytes()
  signal?.throwIfAborted()
  const loaderUrl = URL.createObjectURL(
    new Blob([loader], { type: "text/javascript" }),
  )
  let wasmUrl: string
  try {
    wasmUrl = URL.createObjectURL(
      new Blob([binary], { type: "application/wasm" }),
    )
  } catch (error) {
    URL.revokeObjectURL(loaderUrl)
    throw error
  }
  return {
    // Stockfish.js accepts an explicit WASM URL in its worker fragment.
    url: loaderUrl + "#" + encodeURIComponent(wasmUrl),
    release: () => {
      URL.revokeObjectURL(loaderUrl)
      URL.revokeObjectURL(wasmUrl)
    },
  }
}
