import AxeBuilder from "@axe-core/playwright"
import { expect, type Locator, type Page } from "@playwright/test"
import { STOCKFISH_OPPONENTS } from "../packages/match/src/stockfishOpponent.js"
import createInitialMapachessPlayerData from "../packages/profile/src/playerData.js"
import { test } from "./fixtures.js"
import importPlayerData from "./importPlayerData.js"
import chooseDressingCategory, {
  selectPlayerAnimal,
} from "./profileDressingRoom.js"
import savedProfile from "./savedProfile.js"

async function openStoryPlayerChoices(page: Page): Promise<void> {
  await page
    .getByRole("button", { name: "Standard Chess Story", exact: true })
    .click()
  await expect(
    page.getByRole("region", { name: "Player animals", exact: true }),
  ).toHaveCount(0)
  const choice = page.getByRole("button", { name: /^Play as / })
  await expect(choice).toBeEnabled()
  await choice.press("Enter")
  await expect(
    page.getByRole("dialog", { name: "Play as", exact: true }),
  ).toBeVisible({ timeout: 30000 })
}

test("replaces a failed animal portrait on reconnect without reloading or changing the selection", async ({
  page,
}) => {
  let offline = true
  let recovered = 0
  await page.route(
    "**/generated/presentation-assets/characters/*.pack",
    async (route) => {
      if (offline) return route.abort("internetdisconnected")
      recovered++
      await route.fallback()
    },
  )
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  await page
    .getByRole("button", { name: "Customize profile card", exact: true })
    .click()
  await chooseDressingCategory(page, "Animal")
  const selected = page.getByRole("radio", { name: /Raccoon/ })
  const chicken = page.getByRole("radio", { name: /Chicken/ }).locator("..")
  const fallback = chicken.getByText("Chicken Stockfish", { exact: true })
  await expect(selected).toBeChecked()
  await expect(fallback).toBeVisible()
  const initial = await page.evaluate(() => performance.timeOrigin)
  offline = false
  await page.evaluate(() => window.dispatchEvent(new Event("online")))
  await expect(chicken.getByTestId("animal-artwork")).toHaveCSS(
    "background-image",
    /data:image\/webp/,
  )
  await expect(fallback).toHaveCount(0)
  await expect(selected).toBeChecked()
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(initial)
  expect(recovered).toBe(1)
})

test("opens the complete locked roster from the selected animal and keeps it keyboard-scrollable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 915 })
  await page.goto("/")
  await openStoryPlayerChoices(page)
  const gallery = page.getByRole("region", {
    name: "Player animals",
    exact: true,
  })
  await expect(gallery.getByRole("radio")).toHaveCount(
    STOCKFISH_OPPONENTS.length,
  )
  const selected = gallery.getByRole("radio", { name: /Raccoon/ })
  const last = gallery.getByRole("radio", { name: /Dragonfly/ })
  const sprite = (radio: Locator) =>
    radio.locator("..").getByTestId("animal-artwork")
  await expect(sprite(selected)).toHaveCount(1)
  await expect(sprite(selected)).toHaveCSS("filter", "none")
  await expect(sprite(last)).toHaveCount(0)
  await expect(gallery.getByRole("radio", { name: /Raccoon/ })).toBeChecked()
  await expect(gallery.getByRole("radio", { name: /Chicken/ })).toBeDisabled()
  await expect(gallery.getByRole("radio", { disabled: true })).toHaveCount(
    STOCKFISH_OPPONENTS.length - 1,
  )
  const done = page.getByRole("button", { name: "Done", exact: true })
  await expect(done).toBeInViewport({ ratio: 1 })
  const doneBounds = await done.boundingBox()
  await selected.press("End")
  await expect(gallery.getByText("Dragonfly", { exact: false })).toBeInViewport(
    { ratio: 1 },
  )
  await expect(sprite(last)).toHaveCount(1)
  await expect(sprite(last)).toHaveCSS("filter", "grayscale(1)")
  await expect.poll(() => done.boundingBox()).toEqual(doneBounds)
  const raccoon = gallery.getByRole("radio", { name: /Raccoon/ })
  const chicken = gallery.getByRole("radio", { name: /Chicken/ })
  const [raccoonBounds, chickenBounds] = await raccoon
    .locator("..")
    .or(chicken.locator(".."))
    .evaluateAll((elements) =>
      elements.map((element) => {
        const { x, y } = element.getBoundingClientRect()
        return { x, y }
      }),
    )
  expect(chickenBounds?.y).toBeGreaterThan(raccoonBounds?.y ?? 0)
  expect(chickenBounds?.x).toBe(raccoonBounds?.x)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Player animals"]')
        .analyze()
    ).violations,
  ).toEqual([])
})

test("a Chess960 Story victory unlocks the shared choice and Story persists it without changing progress", async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const initial = createInitialMapachessPlayerData()
  await importPlayerData(page, {
    ...initial,
    storyProgress: {
      standard: [],
      chess960: [{ opponentId: "chicken-stockfish", highestMedal: "bronze" }],
    },
  })
  const before = await savedProfile(page)
  await openStoryPlayerChoices(page)
  const gallery = page.getByRole("region", {
    name: "Player animals",
    exact: true,
  })
  const raccoon = gallery.getByRole("radio", { name: /Raccoon/ })
  await raccoon.focus()
  await page.keyboard.press("ArrowRight")
  await expect(gallery.getByRole("radio", { name: /Chicken/ })).toBeChecked()
  expect(await savedProfile(page)).toEqual(before)
  await page.getByRole("button", { name: "Done", exact: true }).click()
  await expect
    .poll(async () => (await savedProfile(page)).appearance.animal, {
      timeout: 30000,
    })
    .toBe("chicken-stockfish")
  const after = await savedProfile(page)
  expect({
    ...after,
    appearance: before.appearance,
    revision: before.revision,
  }).toEqual(before)
  await expect(
    page.getByRole("button", { name: /^Play as Chicken/ }),
  ).toBeFocused()
  await page
    .getByRole("button", { name: "All game modes", exact: true })
    .click()
  await page
    .getByRole("button", { name: "Customize profile card", exact: true })
    .click()
  await chooseDressingCategory(page, "Animal")
  await expect(page.getByRole("radio", { name: /Chicken/ })).toBeChecked()
})

test("the animal editor remains accessible with an earned Chicken selected", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const initial = createInitialMapachessPlayerData()
  await importPlayerData(page, {
    ...initial,
    appearance: { ...initial.appearance, animal: "chicken-stockfish" },
    storyProgress: {
      standard: [],
      chess960: [{ opponentId: "chicken-stockfish", highestMedal: "bronze" }],
    },
  })
  await page
    .getByRole("button", { name: "Customize profile card", exact: true })
    .click()
  await chooseDressingCategory(page, "Animal")
  await expect(page.getByRole("radio", { name: /Chicken/ })).toBeChecked()
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Player animals"]')
        .analyze()
    ).violations,
  ).toEqual([])
})

test("all earned animals remain selectable after reload and editing is still a draft", async ({
  page,
}) => {
  await page.goto("/")
  await importPlayerData(page, {
    ...createInitialMapachessPlayerData(),
    storyProgress: {
      standard: STOCKFISH_OPPONENTS.map(({ id }) => ({
        opponentId: id,
        highestMedal: "bronze",
      })),
      chess960: [],
    },
  })
  await page
    .getByRole("button", { name: "Customize profile card", exact: true })
    .click()
  await chooseDressingCategory(page, "Animal")
  const gallery = page.getByRole("region", {
    name: "Player animals",
    exact: true,
  })
  await expect(gallery.getByRole("radio", { disabled: false })).toHaveCount(
    STOCKFISH_OPPONENTS.length,
  )
  await selectPlayerAnimal(
    gallery.getByRole("radio", { name: "Dragonfly", exact: true }),
  )
  expect((await savedProfile(page)).appearance.animal).toBe("raccoon-stockfish")
  await page.getByRole("button", { name: "Save changes", exact: true }).click()
  await expect(page.getByText("Changes saved", { exact: true })).toBeVisible()
  await page.reload()
  await chooseDressingCategory(page, "Animal")
  await expect(gallery.getByRole("radio", { name: /Dragonfly/ })).toBeChecked()
})

test("a legacy Chicken remains readable, but cannot be reselected after switching away", async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const initial = createInitialMapachessPlayerData()
  await importPlayerData(page, {
    ...initial,
    appearance: { ...initial.appearance, animal: "chicken-stockfish" },
  })
  await openStoryPlayerChoices(page)
  const gallery = page.getByRole("region", {
    name: "Player animals",
    exact: true,
  })
  await expect(gallery.getByRole("radio", { name: /Chicken/ })).toBeChecked()
  await selectPlayerAnimal(
    gallery.getByRole("radio", { name: "Raccoon", exact: true }),
  )
  expect((await savedProfile(page)).appearance.animal).toBe("chicken-stockfish")
  await page.getByRole("button", { name: "Done", exact: true }).click()
  await expect
    .poll(async () => (await savedProfile(page)).appearance.animal, {
      timeout: 30000,
    })
    .toBe("raccoon-stockfish")
  await page.reload()
  await page.getByRole("button", { name: /^Play as / }).click()
  await expect(gallery.getByRole("radio", { name: /Chicken/ })).toBeDisabled({
    timeout: 30000,
  })
})
