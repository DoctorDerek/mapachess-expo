// @vitest-environment happy-dom
import { act, fireEvent, render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PREPARE_INSTALLED_GAME } from "@/lib/offline/installedGame"
import type sanitizeWebsiteAnalyticsEvent from "@/lib/sanitizeWebsiteAnalyticsEvent"
import { installDomHarness } from "../test/domHarness"
import InstalledGamePreparation from "./InstalledGamePreparation"
import OfflineRegistration from "./OfflineRegistration"
import WebsiteAnalytics from "./WebsiteAnalytics"

const analytics = vi.hoisted(() =>
  vi.fn<
    ({
      beforeSend,
    }: {
      beforeSend: typeof sanitizeWebsiteAnalyticsEvent
    }) => null
  >(() => null),
)
vi.mock("@vercel/analytics/next", () => ({ Analytics: analytics }))
vi.mock("@/lib/presentation/waitForFirstContentfulPaint", () => ({
  default: async () => undefined,
}))

installDomHarness()
afterEach(() => vi.unstubAllEnvs())

describe("non-blocking offline registration lifecycle", () => {
  it("registers only after page load with the canonical scope and cache policy", async () => {
    const register = vi.fn(async () => undefined)
    vi.stubEnv("NODE_ENV", "production")
    vi.stubGlobal("navigator", { serviceWorker: { register } })
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading")
    const view = render(<OfflineRegistration />)
    expect(register).not.toHaveBeenCalled()
    await act(async () => fireEvent(window, new Event("load")))
    expect(register).toHaveBeenCalledExactlyOnceWith("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    })
    view.unmount()
    fireEvent(window, new Event("load"))
    expect(register).toHaveBeenCalledOnce()
  })

  it("recovers a rejected registration without blocking the application or retrying forever", async () => {
    const register = vi.fn(async () => {
      throw new Error("Offline storage unavailable")
    })
    vi.stubEnv("NODE_ENV", "production")
    vi.stubGlobal("navigator", { serviceWorker: { register } })
    vi.spyOn(document, "readyState", "get").mockReturnValue("complete")
    await act(async () => {
      render(<OfflineRegistration />)
    })
    expect(register).toHaveBeenCalledOnce()
  })

  it("cancels a pending page-load listener on unmount", () => {
    const register = vi.fn(async () => undefined)
    vi.stubEnv("NODE_ENV", "production")
    vi.stubGlobal("navigator", { serviceWorker: { register } })
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading")
    const view = render(<OfflineRegistration />)
    view.unmount()
    fireEvent(window, new Event("load"))
    expect(register).not.toHaveBeenCalled()
  })

  it.each(["development", "test"])(
    "does not install a service worker in %s",
    (environment) => {
      const register = vi.fn()
      vi.stubEnv("NODE_ENV", environment)
      vi.stubGlobal("navigator", { serviceWorker: { register } })
      render(<OfflineRegistration />)
      fireEvent(window, new Event("load"))
      expect(register).not.toHaveBeenCalled()
    },
  )

  it("tolerates a browser without service-worker support", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubGlobal("navigator", {})
    expect(() => render(<OfflineRegistration />)).not.toThrow()
  })
})

it("prepares only after install, shares a pending activation and removes reconnect listeners", async () => {
  vi.stubEnv("NODE_ENV", "production")
  const postMessage = vi.fn()
  const ready = Promise.withResolvers<{
    active: { postMessage: typeof postMessage }
  }>()
  const serviceWorker = Object.assign(new EventTarget(), {
    ready: ready.promise,
  })
  vi.stubGlobal("navigator", { serviceWorker })
  const view = render(<InstalledGamePreparation />)
  fireEvent(window, new Event("online"))
  expect(postMessage).not.toHaveBeenCalled()
  fireEvent(window, new Event("appinstalled"))
  serviceWorker.dispatchEvent(new Event("controllerchange"))
  await act(async () => ready.resolve({ active: { postMessage } }))
  expect(postMessage).toHaveBeenCalledExactlyOnceWith(PREPARE_INSTALLED_GAME)
  await act(async () => fireEvent(window, new Event("online")))
  expect(postMessage).toHaveBeenCalledTimes(2)
  view.unmount()
  await act(async () => fireEvent(window, new Event("online")))
  expect(postMessage).toHaveBeenCalledTimes(2)
})

it("prepares directly on a controlled standalone launch without another registration or analytics", async () => {
  vi.stubEnv("NODE_ENV", "production")
  const postMessage = vi.fn(),
    register = vi.fn()
  const serviceWorker = Object.assign(new EventTarget(), {
    register,
    controller: {},
    ready: Promise.resolve({ active: { postMessage } }),
  })
  vi.stubGlobal("navigator", { serviceWorker, standalone: true, onLine: true })
  analytics.mockClear()
  render(
    <>
      <WebsiteAnalytics />
      <OfflineRegistration />
      <InstalledGamePreparation />
    </>,
  )
  await act(async () => fireEvent(window, new Event("load")))
  expect(postMessage).toHaveBeenCalledExactlyOnceWith(PREPARE_INSTALLED_GAME)
  expect(register).not.toHaveBeenCalled()
  expect(analytics).not.toHaveBeenCalled()
})

it("sanitizes online website events and rejects late sends after disconnection", () => {
  const browser = { onLine: true }
  vi.stubGlobal("navigator", browser)
  analytics.mockClear()
  render(<WebsiteAnalytics />)
  const send = analytics.mock.calls[0]?.[0].beforeSend
  const event = {
    type: "pageview" as const,
    url: "https://mapachess.test/?private=1#offline",
  }
  expect(send?.(event)).toEqual({
    type: "pageview",
    url: "https://mapachess.test/",
  })
  browser.onLine = false
  fireEvent(window, new Event("offline"))
  expect(send?.(event)).toBeNull()
})
