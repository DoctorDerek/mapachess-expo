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

  async function cachedBytes(cache: Cache | undefined) {
    const bytes = await cache
      ?.match(key)
      .then((response) => response?.arrayBuffer())
      .catch(() => undefined)
    if (bytes && (await verified(bytes))) return bytes
  }

  async function read(
    cache: Cache | undefined,
    saved: ArrayBuffer | undefined,
  ) {
    if (saved && (await verified(saved))) {
      unpersisted = undefined
      return saved
    }
    if (!unpersisted) {
      const cached = await cachedBytes(cache)
      if (cached) return cached
      const response = await fetch(url, { integrity })
      if (!response.ok) throw Error("Unable to load " + artifact.fileName)
      const bytes = await response.arrayBuffer()
      if (!(await verified(bytes)))
        throw Error("Incomplete or invalid " + artifact.fileName)
      unpersisted = bytes
    }
    const bytes = unpersisted
    if (cache) {
      try {
        await cache.put(key, new Response(bytes))
        unpersisted = undefined
      } catch {
        // ONE-TIME EXCEPTION: Keep verified bytes when persistent storage is full.
      }
    }
    return bytes
  }

  function acquire(cache: Cache | undefined, saved?: ArrayBuffer) {
    inFlight ??= read(cache, saved).finally(() => {
      inFlight = undefined
    })
    return inFlight
  }

  return {
    url,
    key,
    acquire,
    async stage(cache: Cache, saved?: ArrayBuffer) {
      const bytes = await acquire(cache, saved)
      if (!(await cachedBytes(cache))) {
        await cache.put(key, new Response(bytes))
        if (!(await cachedBytes(cache)))
          throw Error("Stockfish member was not retained")
      }
      return bytes
    },
  }
}

const loaderFile = programFile(loader)
const binaryFile = programFile(binary)
export const stockfishFiles = [loaderFile, binaryFile] as const

async function openProgramCache() {
  return globalThis.caches?.open(cacheName)
}

export async function serveStockfishFile(path: string) {
  const member = stockfishFiles.find((file) => file.url === path)
  if (!member) throw Error("Unknown chess program member")
  const bytes = await member.acquire(
    await openProgramCache().catch(() => undefined),
  )
  return new Response(bytes, {
    headers: {
      "Content-Type":
        member === binaryFile ? "application/wasm" : "text/javascript",
    },
  })
}

async function savedProgram() {
  // ONE-TIME EXCEPTION: Online chess can use memory when storage is denied.
  return retainedProgram.read(release).catch(() => undefined)
}

async function acquireProgram(mode: "play" | "stage" | "installed") {
  // 1. A completed member survives interruption independently of its sibling.
  const [saved, cache] = await Promise.all([
    savedProgram(),
    openProgramCache().catch(() => undefined),
  ])
  const member = (file: typeof loaderFile, bytes?: ArrayBuffer) => {
    if (mode === "play") return file.acquire(cache, bytes)
    if (!cache) throw Error("Offline program storage unavailable")
    return file.stage(cache, bytes)
  }
  const transfer = [
    member(loaderFile, saved?.loader),
    member(binaryFile, saved?.binary),
  ] as const
  if (mode !== "play") await Promise.allSettled(transfer)
  const [loaderBytes, binaryBytes] = await Promise.all(transfer)
  // 2. Only the active release may replace the committed, verified pair.
  if (
    mode !== "stage" &&
    (saved?.loader !== loaderBytes || saved.binary !== binaryBytes)
  )
    await retainedProgram
      .write(release, { loader: loaderBytes, binary: binaryBytes })
      .catch(() => undefined)
  return [loaderBytes, binaryBytes] as const
}

export async function prepareInstalledStockfish(mode: "stage" | "installed") {
  await acquireProgram(mode)
}

export function loadWebStockfishBytes(): Promise<readonly [Blob, Blob]> {
  pending ??= acquireProgram("play")
    .then(([js, wasm]) => [new Blob([js]), new Blob([wasm])] as const)
    .finally(() => {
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
