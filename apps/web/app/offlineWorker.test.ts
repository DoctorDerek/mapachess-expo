import { createHash } from "node:crypto"
import { afterEach, describe, expect, it, vi } from "vitest"
import createOfflineArtwork from "../lib/offline/createOfflineArtwork"
import { PREPARE_INSTALLED_GAME } from "../lib/offline/installedGame"
import partitionOfflineAssets from "../lib/offline/partitionOfflineAssets"
import Icon from "./icon"
import { GET as installIcon } from "./install-icon/[size]/route"
import manifest from "./manifest"

type WorkerConfiguration = {
  precacheEntries: unknown[]
  precacheOptions: {
    urlManipulation: (input: { url: URL }) => URL[]
    plugins: {
      handlerWillRespond: (input: {
        request: Pick<Request, "destination">
        response: Response
      }) => Promise<Response>
    }[]
  }
  runtimeCaching: {
    matcher: (input: { url: URL }) => boolean
    handler: (input: { url: URL }) => Promise<Response>
  }[]
  skipWaiting: boolean
  clientsClaim: boolean
}
const worker = vi.hoisted(() => ({
  configuration: null as WorkerConfiguration | null,
  activate: vi.fn(async () => undefined),
  shell: new Map<string, string>(),
  hashes: new Map<string, string>(),
}))
vi.mock("serwist", () => ({
  Serwist: class {
    constructor(configuration: WorkerConfiguration) {
      worker.configuration = configuration
    }
    handleActivate = worker.activate
    precacheStrategy = { cacheName: "current-shell" }
    getUrlsToPrecacheKeys = () => worker.shell
    getIntegrityForPrecacheKey = (key: string) => worker.hashes.get(key)
    handleFetch = vi.fn()
    handleCache = vi.fn()
  },
}))
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  worker.shell.clear()
  worker.hashes.clear()
})

const portrait = "coach portrait"
async function setup() {
  const entries = [
    { url: "/", revision: "app-1" },
    {
      url: "/generated/presentation-assets/coach/neutral.png",
      revision: "art-1",
      integrity:
        "sha256-" + createHash("sha256").update(portrait).digest("base64"),
    },
  ]
  const scope = Object.assign(new EventTarget(), {
    location: new URL("https://mapachess.test"),
    __SW_MANIFEST: entries,
  })
  const art = partitionOfflineAssets(entries, scope.location.origin).art
  const current = art.values().next().value
  if (current === undefined)
    throw new Error("The manifest must contain versioned art.")
  const stale = new Request(
    "https://mapachess.test/generated/presentation-assets/coach/old.png",
  )
  const retained = new Request(current.key)
  const remove = vi.fn<(request: Request) => Promise<boolean>>(async () => true)
  const files = new Map<string, Response>()
  const open = vi.fn(async (_name: string) => ({
    match: async (key: string) => files.get(key)?.clone(),
    put: async (key: string, response: Response) => {
      files.set(key, response)
    },
    keys: async () => [stale, retained],
    delete: remove,
  }))
  vi.stubGlobal("self", scope)
  vi.stubGlobal("caches", {
    open,
    has: async (name: string) => open.mock.calls.some(([key]) => key === name),
  })
  vi.resetModules()
  await import("./sw")
  const configuration = worker.configuration
  if (configuration === null)
    throw new Error("The offline worker must register its policy.")
  function dispatch(
    type: "install" | "activate" | "message",
    data?: string,
    origin = scope.location.origin,
  ) {
    const pending: Promise<unknown>[] = []
    scope.dispatchEvent(
      Object.assign(new Event(type), {
        data,
        origin,
        waitUntil: (promise: Promise<unknown>) => pending.push(promise),
      }),
    )
    return Promise.all(pending)
  }
  return {
    scope,
    configuration,
    art,
    stale,
    retained,
    remove,
    open,
    files,
    dispatch,
  }
}

describe("offline worker application policy at its platform boundary", () => {
  it("preserves worker bootstrap identity without changing its cached bytes, headers or status", async () => {
    const { configuration } = await setup()
    const plugin = configuration.precacheOptions.plugins[0]
    if (plugin === undefined)
      throw new Error("Cached workers need their original bootstrap URL.")
    const response = new Response("self.postMessage(location.hash)", {
      status: 200,
      statusText: "OK",
      headers: { "content-type": "application/javascript", "x-build": "one" },
    })
    Object.defineProperty(response, "url", {
      value: "https://mapachess.test/_next/static/chunks/worker.js",
    })
    const served = await plugin.handlerWillRespond({
      request: { destination: "worker" },
      response,
    })
    expect(served.url).toBe("")
    expect(served.status).toBe(response.status)
    expect(served.statusText).toBe(response.statusText)
    expect([...served.headers]).toEqual([...response.headers])
    expect(await served.text()).toBe("self.postMessage(location.hash)")
  })

  it.each(["document", "script", "style", "image", "font"] as const)(
    "leaves the original cached %s response and URL unchanged",
    async (destination) => {
      const { configuration } = await setup()
      const plugin = configuration.precacheOptions.plugins[0]
      if (plugin === undefined)
        throw new Error("The precache response policy must exist.")
      const response = new Response("unchanged")
      expect(
        await plugin.handlerWillRespond({ request: { destination }, response }),
      ).toBe(response)
    },
  )

  it("normalizes only same-origin deployment queries and caches only declared art without arbitrary query keys", async () => {
    const { configuration } = await setup()
    expect(configuration.precacheEntries).toEqual([
      { url: "/", revision: "app-1" },
    ])
    expect(configuration.skipWaiting).toBe(false)
    expect(configuration.clientsClaim).toBe(true)
    const canonical = configuration.precacheOptions.urlManipulation({
      url: new URL("https://mapachess.test/?dpl=build-2&theme=light"),
    })
    expect(canonical.map(String)).toEqual([
      "https://mapachess.test/?theme=light",
    ])
    expect(
      configuration.precacheOptions.urlManipulation({
        url: new URL("https://outside.test/?dpl=x"),
      }),
    ).toEqual([])
    expect(
      configuration.precacheOptions.urlManipulation({
        url: new URL("https://mapachess.test/"),
      }),
    ).toEqual([])
    const icons = configuration.precacheOptions.urlManipulation({
      url: new URL("https://mapachess.test/icon?df2ed45287a0e21d"),
    })
    expect(icons.map(String)).toEqual(["https://mapachess.test/icon"])
    const route = configuration.runtimeCaching[0]
    if (route === undefined)
      throw new Error("The selected-art route must exist.")
    const path = "/generated/presentation-assets/coach/neutral.png"
    expect(
      route.matcher({ url: new URL(`https://mapachess.test${path}?dpl=x`) }),
    ).toBe(true)
    expect(
      route.matcher({
        url: new URL(`https://mapachess.test${path}?untrusted=1`),
      }),
    ).toBe(false)
    expect(route.matcher({ url: new URL(`https://outside.test${path}`) })).toBe(
      false,
    )
    expect(
      route.matcher({ url: new URL("https://mapachess.test/unknown.png") }),
    ).toBe(false)
  })

  it("keys known art by its manifest revision, leaves unknown requests alone, and deletes only stale cached artwork on activation", async () => {
    const { scope, art, stale, retained, remove, open, dispatch } =
      await setup()
    const path = "/generated/presentation-assets/coach/neutral.png"
    expect(art.get(path)?.key).toBe(
      scope.location.origin + path + "?revision=art-1",
    )
    expect(art.has("/unknown.png")).toBe(false)
    await dispatch("activate")
    expect(worker.activate).toHaveBeenCalledOnce()
    expect(open).toHaveBeenCalledWith("mapachess-selected-art")
    expect(remove.mock.calls.map(([request]) => request.url)).toEqual([
      stale.url,
    ])
    expect(remove.mock.calls[0]?.[0]).not.toBe(retained)
  })
})

describe("installed artwork transfer and retention", () => {
  const path = "/input-prompts/play.png"
  const url = "https://mapachess.test" + path
  const key = url + "?revision=1"
  const good = new Uint8Array([1, 2, 3])
  const integrity =
    "sha256-" + createHash("sha256").update(good).digest("base64")
  const catalog = new Map([[path, { url, key, integrity }]])
  it("shares a cold file with live play, verifies each cached read and refetches only damaged bytes", async () => {
    const files = new Map<string, Response>()
    const cache = {
      match: async (name: string) => files.get(name)?.clone(),
      put: async (name: string, data: Response) => {
        files.set(name, data)
      },
    }
    vi.stubGlobal("caches", { open: async () => cache })
    const first = Promise.withResolvers<Response>()
    const fetchFile = vi
      .fn(async () => new Response(good))
      .mockImplementationOnce(() => first.promise)
    vi.stubGlobal("fetch", fetchFile)
    const art = createOfflineArtwork(catalog)
    const transfer = art.prepare("installed")
    await vi.waitFor(() => expect(fetchFile).toHaveBeenCalledOnce())
    const demand = art.serve(path)
    first.resolve(new Response(good))
    expect(new Uint8Array(await (await demand).arrayBuffer())).toEqual(good)
    await transfer
    await createOfflineArtwork(catalog).prepare("stage")
    expect(fetchFile).toHaveBeenCalledOnce()
    files.set(key, new Response(new Uint8Array([1, 3, 2])))
    await art.prepare("installed")
    expect(fetchFile).toHaveBeenLastCalledWith(url, {
      integrity,
      cache: "reload",
    })
    expect(fetchFile).toHaveBeenCalledTimes(2)
    expect(new Uint8Array(await (await art.serve(path)).arrayBuffer())).toEqual(
      good,
    )
    await expect(art.serve("/missing")).rejects.toThrow("Unknown artwork")
  })
  it("allows verified live art but rejects a full cache, silently lost writes and invalid replacements", async () => {
    const put = vi
      .fn(async () => undefined)
      .mockRejectedValueOnce(Error("Full"))
    vi.stubGlobal("caches", {
      open: async () => ({ match: async () => undefined, put }),
    })
    const fetchFile = vi.fn(async () => new Response(good))
    vi.stubGlobal("fetch", fetchFile)
    const art = createOfflineArtwork(catalog)
    expect((await art.serve(path)).ok).toBe(true)
    await expect(art.prepare("stage")).rejects.toThrow("not retained")
    fetchFile.mockResolvedValueOnce(new Response(new Uint8Array([3, 2, 1])))
    await expect(art.prepare("installed")).rejects.toThrow(
      "Invalid offline artwork",
    )
    expect(put).toHaveBeenCalledTimes(2)
  })
})

it("checks the website shell without acquiring optional downloads and rejects a broken replacement", async () => {
  const { scope, open, files, dispatch } = await setup()
  const root = scope.location.href
  const key = root + "?revision=2"
  const chunk = root + "_next/static/boot.js"
  worker.shell.set(root, key)
  worker.shell.set(chunk, chunk)
  const integrity =
    "sha256-" + createHash("sha256").update("boot").digest("base64")
  const currentChunk = new Response("boot")
  files.set(chunk, currentChunk)
  files.set(root + "?revision=1", new Response("previous game"))
  const api = vi.fn(
    async () =>
      new Response(
        '<html><script src="/_next/static/boot.js"></script></html>',
        { headers: { "Content-Type": "text/html" } },
      ),
  )
  vi.stubGlobal("fetch", api)
  worker.hashes.set(chunk, integrity)
  api.mockResolvedValueOnce(
    new Response(
      '<html><script src="/_next/static/stale.js"></script></html>',
      { headers: { "Content-Type": "text/html" } },
    ),
  )
  await expect(dispatch("install")).rejects.toThrow(
    "Invalid offline shell resource",
  )
  expect(files.has(key)).toBe(false)
  expect(await files.get(root + "?revision=1")?.text()).toBe("previous game")
  await dispatch("install")
  await dispatch("install")
  expect(files.has(key)).toBe(true)
  expect(api).toHaveBeenCalledTimes(2)
  expect(open.mock.calls.flat()).toEqual([
    "current-shell",
    "current-shell",
    "current-shell",
  ])
})

it("repairs the installed identity with the released manifest and icons and reuses the verified shell", async () => {
  const { scope, files, dispatch } = await setup()
  const base = scope.location.origin
  const metadata = manifest()
  const favicon = Icon()
  const resources = new Map<string, Response>([
    [base + "/manifest.webmanifest", Response.json(metadata)],
    [base + "/icon", favicon],
    [
      base + "/_next/static/build/_ssgManifest.js",
      new Response("self.__SSG_MANIFEST=new Set()", {
        headers: { "Content-Type": "application/javascript" },
      }),
    ],
  ])
  for (const icon of metadata.icons ?? []) {
    const size = icon.sizes?.split("x")[0]
    if (!size) throw Error("Missing install icon size")
    const url = new URL(icon.src, base)
    resources.set(
      url.href,
      await installIcon(new Request(url), {
        params: Promise.resolve({ size }),
      }),
    )
  }
  const released = new Map<string, ArrayBuffer>()
  for (const [url, response] of resources) {
    released.set(url, await response.clone().arrayBuffer())
    worker.shell.set(url, url)
  }
  const identity = base + "/manifest.webmanifest"
  files.set(
    identity,
    Response.json({ ...metadata, icons: metadata.icons?.slice(1) }),
  )
  const wrongSize = metadata.icons?.[0]
  if (!wrongSize) throw Error("Expected a standalone icon")
  files.set(base + wrongSize.src, favicon.clone())
  const download = vi.fn(async (url: string) => {
    const response = resources.get(url)
    if (!response) throw Error("Unexpected shell download")
    return response.clone()
  })
  vi.stubGlobal("fetch", download)
  await dispatch("install")
  expect(await files.get(identity)?.clone().json()).toEqual(metadata)
  for (const [url, bytes] of released)
    expect(await files.get(url)?.clone().arrayBuffer()).toEqual(bytes)
  await dispatch("install")
  expect(download.mock.calls.map(([url]) => url).toSorted()).toEqual(
    [...resources.keys()].toSorted(),
  )
})

it("refuses an invalid install manifest and a prerender placeholder without replacing the saved shell", async () => {
  const { scope, files, dispatch } = await setup()
  const url = scope.location.origin + "/manifest.webmanifest"
  worker.shell.set(url, url)
  files.set(url, new Response("{"))
  const fetchFile = vi.fn(async () =>
    Response.json({ ...manifest(), start_url: "/unavailable" }),
  )
  vi.stubGlobal("fetch", fetchFile)
  await expect(dispatch("install")).rejects.toThrow(
    "Invalid offline shell resource",
  )
  expect(await files.get(url)?.text()).toBe("{")
  worker.shell.clear()
  const script = scope.location.origin + "/_next/static/build/_ssgManifest.js"
  worker.shell.set(script, script)
  fetchFile.mockResolvedValueOnce(
    new Response("placeholder", {
      headers: { "Content-Type": "application/javascript" },
    }),
  )
  await expect(dispatch("install")).rejects.toThrow(
    "Invalid offline shell resource",
  )
  expect(files.has(script)).toBe(false)
})

it("accepts only the installation signal from this origin, joins duplicate requests and stages repairs after interruption", async () => {
  const { dispatch, files, retained } = await setup()
  const program = await import("../lib/stockfish/prepareWebStockfishProgram")
  const transfer = Promise.withResolvers<void>()
  const engine = vi
    .spyOn(program, "prepareInstalledStockfish")
    .mockResolvedValue(undefined)
    .mockImplementationOnce(() => transfer.promise)
  const fetchFile = vi.fn(async () => new Response(portrait))
  vi.stubGlobal("fetch", fetchFile)
  await dispatch("message", PREPARE_INSTALLED_GAME, "https://outside.test")
  await dispatch("message", "unrelated")
  expect(engine).not.toHaveBeenCalled()
  expect(fetchFile).not.toHaveBeenCalled()

  const first = dispatch("message", PREPARE_INSTALLED_GAME)
  const joined = dispatch("message", PREPARE_INSTALLED_GAME)
  await vi.waitFor(() => expect(files.has(retained.url)).toBe(true))
  expect(engine.mock.calls).toEqual([["installed"]])
  const failures = Promise.all(
    [first, joined].map((task) =>
      expect(task).rejects.toThrow("Program interrupted"),
    ),
  )
  transfer.reject(Error("Program interrupted"))
  await failures

  await dispatch("install")
  await dispatch("message", PREPARE_INSTALLED_GAME)
  expect(engine.mock.calls).toEqual([["installed"], ["stage"], ["installed"]])
  expect(fetchFile).toHaveBeenCalledOnce()
  expect(await files.get(retained.url)?.text()).toBe(portrait)
})
