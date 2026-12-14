import { readdir, readFile } from "node:fs/promises"
import { expect, type Page } from "@playwright/test"
import { STOCKFISH_18_WEB_RUNTIME_ARTIFACTS } from "@/packages/stockfish/src/webRuntimeIdentity.js"
import loadCatalog from "../packages/localization/src/catalog.js"
import { COACH_COLLECTIONS } from "../packages/match-presentation/src/coachPortrait.js"
import type { MatchVariant } from "../packages/match/src/matchVariant.js"
import { firstArrivalTest as test } from "./fixtures.js"
import startOrigin from "./offlineOrigin.js"
import savedProfile from "./savedProfile.js"

const setup = loadCatalog("en").setup
const programCache = "mapachess-stockfish-program"
const engineRoot = "/stockfish-runtime/"

test.use({ serviceWorkers: "allow" })

async function startWhiteChallenge(page: Page, variant: MatchVariant) {
  await page.getByRole("radio", { name: setup.white, exact: true }).check()
  if (variant === "chess960") await page.getByRole("spinbutton").fill("0")
  await page
    .getByRole("button", { name: setup.startMatch, exact: true })
    .click()
  await expect(page.getByRole("grid", { name: /Chessboard/ })).toBeVisible()
}

async function reopenSavedBoard(page: Page) {
  await page.goto("/", { waitUntil: "domcontentloaded" })
  const board = page.getByRole("grid", { name: /Chessboard/ })
  const match = (await savedProfile(page)).activeMatch
  if (!match) throw new Error("Expected a saved offline match")
  const resume = page.getByRole("button", {
    name: `Resume match ${loadCatalog("en").animals.names[match.opponentId]} · Untimed`,
    exact: true,
    disabled: false,
  })
  await expect(board.or(resume).first()).toBeVisible()
  if (await resume.isVisible()) await resume.click()
  await expect(board).toBeVisible()
}

test("a refused offline installation keeps Home usable and retries on the next visit", async ({
  page,
  workerOrigin,
}) => {
  const refusal = "test-only service worker refusal"
  const diagnostics: string[] = []
  page.on("console", (message) => diagnostics.push(message.text()))
  page.on("pageerror", (error) => diagnostics.push(error.message))
  await page.addInitScript((reason) => {
    if (sessionStorage.getItem(reason)) return
    navigator.serviceWorker.register = async () => {
      sessionStorage.setItem(reason, "refused")
      throw new Error(reason)
    }
  }, refusal)
  await page.goto(workerOrigin)
  await page.getByRole("button", { name: "Start", exact: true }).click()
  await expect(
    page.getByRole("button", {
      name: setup.presentations.standard.story.title,
      exact: true,
    }),
  ).toBeEnabled()
  await expect
    .poll(() => page.evaluate((key) => sessionStorage.getItem(key), refusal))
    .toBe("refused")
  expect(
    await page.evaluate(async () =>
      Boolean(await navigator.serviceWorker.getRegistration()),
    ),
  ).toBe(false)
  await page.reload()
  await expect
    .poll(
      () =>
        page.evaluate(
          async () =>
            (await navigator.serviceWorker.getRegistration())?.active?.state,
        ),
      { timeout: 30_000 },
    )
    .toBe("activated")
  expect(diagnostics.join("\n")).not.toContain(refusal)
})

test("exports animated profile cards with an installed offline shell online and offline", async ({
  page,
  context,
  workerOrigin,
}, testInfo) => {
  test.setTimeout(90_000)
  await page.goto(workerOrigin)
  await page.getByRole("button", { name: "Start", exact: true }).click()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true)
  const before = await savedProfile(page)
  try {
    for (const offline of [false, true]) {
      await context.setOffline(offline)
      await page
        .getByRole("button", { name: "Share profile card", exact: true })
        .click()
      const save = page.getByRole("button", { name: "Save GIF", exact: true })
      await expect(save).toBeEnabled({ timeout: 60_000 })
      const download = page.waitForEvent("download")
      await save.click()
      const path = testInfo.outputPath(offline ? "offline.gif" : "online.gif")
      await (await download).saveAs(path)
      const gif = await readFile(path)
      expect(gif.subarray(0, 6).toString()).toBe("GIF89a")
      expect(gif.readUInt16LE(6)).toBe(960)
      expect(gif.readUInt16LE(8)).toBe(540)
      expect(gif.includes(Buffer.from("NETSCAPE2.0"))).toBe(true)
      expect(gif.length).toBeLessThan(5_000_000)
      await page.getByRole("button", { name: "Back", exact: true }).click()
      expect(await savedProfile(page)).toEqual(before)
    }
  } finally {
    await context.setOffline(false)
  }
})

async function waitForInstalledArt(page: Page) {
  const prompts = await readdir("apps/web/public/input-prompts", {
    recursive: true,
  })
  const coach = Object.values(COACH_COLLECTIONS).flatMap(
    ({ portraits }) => portraits,
  )
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const cache = await caches.open("mapachess-selected-art")
          const paths = (await cache.keys()).map(
            (request) => new URL(request.url).pathname,
          )
          return {
            packs: paths.filter((path) => path.endsWith(".pack")).length,
            prompts: paths.filter((path) => path.startsWith("/input-prompts/"))
              .length,
            portraits: paths.filter((path) => path.includes("/coach/")).length,
            motion: paths
              .filter((path) => path.startsWith("/generated/first-arrival/"))
              .toSorted(),
          }
        }),
      { timeout: 60_000 },
    )
    .toEqual({
      packs: 2,
      prompts: prompts.filter((path) => /\.(png|svg)$/.test(path)).length,
      portraits: coach.length,
      motion: ["ice-cream.riv", "rive.wasm", "rive_fallback.wasm"].map(
        (name) => "/generated/first-arrival/" + name,
      ),
    })
}

for (const [variant, previous] of [
  ["standard", "fresh installation"],
  ["chess960", "fresh installation"],
  ["standard", "selected mode"],
  ["standard", "saved game"],
  ["chess960", "selected mode"],
  ["chess960", "saved game"],
] as const) {
  test(`plays ${variant} offline after a ${previous} and restores both plies with the origin stopped`, async ({
    browser,
    browserName,
    baseURL,
    request,
  }) => {
    const installed = previous === "fresh installation"
    test.setTimeout(installed ? 120_000 : 90_000)
    if (!baseURL) throw Error("A built web target is required")
    const modeTitle = setup.presentations[variant].challenge.title
    const packRequests: string[] = []
    const engineRequests: string[] = []
    const origin = await startOrigin(baseURL, request, ({ pathname }) => {
      if (pathname.startsWith(engineRoot)) engineRequests.push(pathname)
      if (pathname.endsWith(".pack")) packRequests.push(pathname)
    })
    const context = await browser.newContext({ baseURL: origin.url })
    try {
      const online = await context.newPage()
      const existing = previous === "saved game"
      await online.goto("/")
      await online.getByRole("button", { name: "Start", exact: true }).click()
      expect(engineRequests).toEqual([])
      if (!installed)
        await online
          .getByRole("button", { name: modeTitle, exact: true })
          .click()
      await online.evaluate(async () => {
        await navigator.serviceWorker.ready
      })
      await expect
        .poll(() =>
          online.evaluate(() => Boolean(navigator.serviceWorker.controller)),
        )
        .toBe(true)
      if (installed) {
        await online.evaluate(() =>
          window.dispatchEvent(new Event("appinstalled")),
        )
        await waitForInstalledArt(online)
        expect(packRequests.toSorted()).toEqual([
          expect.stringMatching(/^\/generated\/chess-appearance\//),
          expect.stringMatching(
            /^\/generated\/presentation-assets\/characters\//,
          ),
        ])
        await context.addInitScript(() =>
          Object.defineProperty(navigator, "standalone", { value: true }),
        )
      }
      await expect
        .poll(
          () =>
            online.evaluate(async (name) => {
              const programs = await caches.open(name)
              return (await programs.keys()).length
            }, programCache),
          {
            timeout: 30_000,
            message: "Wait for the first chess download to reach Cache Storage",
          },
        )
        .toBe(2)
      if (existing) {
        await startWhiteChallenge(online, variant)
        await expect
          .poll(async () => (await savedProfile(online)).activeMatch?.matchId)
          .toBeTruthy()
      }
      const id = existing
        ? (await savedProfile(online)).activeMatch?.matchId
        : undefined
      const rosterStrips = await online.evaluate(async () => {
        const names = (await caches.keys()).filter((name) =>
          name.includes("precache"),
        )
        const entries = (
          await Promise.all(
            names.map(async (name) => (await caches.open(name)).keys()),
          )
        ).flat()
        return entries.filter((entry) =>
          new URL(entry.url).pathname.startsWith(
            "/generated/presentation-assets/battle/",
          ),
        ).length
      })
      expect(rosterStrips).toBe(0)
      expect(engineRequests.toSorted()).toEqual(
        STOCKFISH_18_WEB_RUNTIME_ARTIFACTS.map(
          (file) => engineRoot + file.fileName,
        ).toSorted(),
      )
      if (installed && browserName === "chromium") {
        const session = await context.newCDPSession(online)
        await session.send("Network.clearBrowserCache")
        await session.detach()
      }
      if (!existing && !installed) {
        const release = STOCKFISH_18_WEB_RUNTIME_ARTIFACTS.map(
          (file) => file.sha256,
        ).join(".")
        await expect
          .poll(
            () =>
              online.evaluate(
                ({ name, release }) =>
                  new Promise<boolean>((resolve, reject) => {
                    const open = indexedDB.open(name)
                    open.onerror = () => reject(open.error)
                    open.onsuccess = () => {
                      const database = open.result
                      const transaction =
                        database.transaction("verified-program")
                      const query = transaction
                        .objectStore("verified-program")
                        .getKey(release)
                      transaction.oncomplete = () =>
                        resolve(query.result === release)
                      transaction.onabort = () => reject(transaction.error)
                      database.close()
                    }
                  }),
                { name: programCache, release },
              ),
            {
              message:
                "Wait for the committed backup before removing the program cache",
            },
          )
          .toBe(true)
        await online.evaluate((name) => caches.delete(name), programCache)
        expect(
          await online.evaluate((name) => caches.has(name), programCache),
        ).toBe(false)
      }

      const reopened = await context.newPage()
      await online.close()
      await origin.close()
      await expect(fetch(origin.url)).rejects.toThrow()
      const offlineAttempts: string[] = []
      const recordNetwork = (url: string, source: string) => {
        const { protocol, pathname } = new URL(url)
        if (/^https?:$/.test(protocol) && pathname !== "/sw.js")
          offlineAttempts.push(source + " " + pathname)
      }
      context.on("request", (request) => {
        if (
          new URL(request.url()).pathname.startsWith(engineRoot) ||
          (installed && request.serviceWorker())
        )
          recordNetwork(request.url(), "request")
      })
      if (installed) {
        context.on("requestfailed", (request) =>
          recordNetwork(
            request.url(),
            request.failure()?.errorText ?? "failed",
          ),
        )
        if (browserName === "chromium")
          context.on("response", (response) => {
            if (!response.fromServiceWorker())
              recordNetwork(response.url(), "network response")
          })
      }
      const board = reopened.getByRole("grid", { name: /Chessboard/ })
      if (existing) {
        await reopenSavedBoard(reopened)
        expect((await savedProfile(reopened)).activeMatch?.matchId).toBe(id)
      } else {
        await reopened.goto("/")
        await reopened
          .getByRole("button", { name: modeTitle, exact: true })
          .click()
        await startWhiteChallenge(reopened, variant)
      }
      await expect
        .poll(
          async () => (await savedProfile(reopened)).activeMatch?.moveHintsUsed,
          {
            timeout: 30_000,
            message:
              "Wait for the default automatic hints to finish saving offline",
          },
        )
        .toBe(true)
      const isChess960 = variant === "chess960"
      const piece = board.getByRole("gridcell", {
        name: isChess960 ? /^d1, White knight/ : /^e2, White pawn/,
      })
      await expect(piece).toHaveAttribute("aria-disabled", "false", {
        timeout: 30000,
      })
      await piece.click()
      await expect(piece).toHaveAttribute("aria-selected", "true")
      await board
        .getByRole("gridcell", {
          name: isChess960
            ? /^c3, empty, legal destination/
            : /^e4, empty, legal destination/,
        })
        .click()
      await expect
        .poll(async () => (await savedProfile(reopened)).activeMatch, {
          timeout: 30_000,
        })
        .toMatchObject({
          cursor: 2,
          moveIds: [isChess960 ? "d1c3" : "e2e4", expect.any(String)],
          playerColor: "white",
          startingPosition: {
            variant,
            chess960PositionId: isChess960 ? 0 : null,
          },
        })
      const played = (await savedProfile(reopened)).activeMatch
      if (!played) throw new Error("Expected the saved two-ply game")
      await reopened.close()
      const restored = await context.newPage()
      await reopenSavedBoard(restored)
      expect((await savedProfile(restored)).activeMatch).toMatchObject({
        matchId: played.matchId,
        startingPosition: played.startingPosition,
        currentFen: played.currentFen,
        cursor: played.cursor,
        moveIds: played.moveIds,
      })
      expect(offlineAttempts).toEqual([])
    } finally {
      await context.close()
      await origin.close()
    }
  })
}
