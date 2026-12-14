import {
  expect,
  type BrowserContext,
  type Page,
  type TestInfo,
} from "@playwright/test"

export default async function observeOfflineTraffic(
  context: BrowserContext,
  testInfo: TestInfo,
  origin: string,
  engineRoot: string,
  installed: boolean,
) {
  const canceledImages = new Set<string>()
  const offlineAttempts: string[] = []
  const recordNetwork = (url: string, source: string) => {
    const { protocol, origin: host, pathname } = new URL(url)
    if (!/^https?:$/.test(protocol)) return
    if (host === origin && pathname === "/sw.js") return
    offlineAttempts.push(
      source + " " + (host === origin ? "" : host) + pathname,
    )
  }
  context.on("request", (request) => {
    if (
      new URL(request.url()).pathname.startsWith(engineRoot) ||
      (installed && request.serviceWorker())
    )
      recordNetwork(request.url(), "request")
  })
  if (installed) {
    const chromium = context.browser()?.browserType().name() === "chromium"
    const blockedScript = (url: string) => {
      const target = new URL(url)
      if (
        process.env.PLAYWRIGHT_PREVIEW_DEPLOYMENT_URL &&
        target.origin === "https://vercel.live" &&
        target.pathname === "/_next-live/feedback/feedback.js"
      ) {
        const type = "blocked-preview-script"
        if (testInfo.annotations.some((entry) => entry.type === type)) return
        testInfo.annotations.push({
          type,
          description: target.origin + target.pathname,
        })
      } else recordNetwork(url, "blocked script")
    }
    await context.exposeFunction("recordBlockedScript", blockedScript)
    await context.addInitScript(() => {
      window.addEventListener(
        "error",
        (event) => {
          const script = event.target
          if (
            script instanceof HTMLScriptElement &&
            script.src &&
            new URL(script.src).origin !== location.origin &&
            "recordBlockedScript" in window &&
            typeof window.recordBlockedScript === "function"
          )
            void window.recordBlockedScript(script.src)
        },
        true,
      )
    })
    context.on("requestfailed", (request) => {
      const failure = request.failure()?.errorText
      if (
        request.resourceType() === "image" &&
        new URL(request.url()).origin === origin &&
        (failure === "net::ERR_ABORTED" || failure === "NS_BINDING_ABORTED")
      ) {
        canceledImages.add(request.url())
        return
      }
      if (
        request.resourceType() === "script" &&
        request.method() === "GET" &&
        new URL(request.url()).origin !== origin
      )
        blockedScript(request.url())
      else recordNetwork(request.url(), failure ?? "failed")
    })
    context.on("response", (response) => {
      if (
        !response.fromServiceWorker() &&
        (chromium || new URL(response.url()).origin !== origin)
      )
        recordNetwork(response.url(), "network response")
    })
  }

  return async (restored: Page) => {
    for (const url of canceledImages) {
      await restored.evaluate(async (source) => {
        const image = new Image()
        image.src = source
        await image.decode()
      }, url)
      testInfo.annotations.push({
        type: "offline-image-decoded-after-cancellation",
        description: new URL(url).pathname,
      })
    }
    expect(offlineAttempts).toEqual([])
  }
}
