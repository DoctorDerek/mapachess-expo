import { assert, describe, expect, it } from "vitest"
import {
  characterStepPlacement,
  profileCharacterExpression,
  profileCharacterTargets,
} from "../src/characterExpression.js"
import {
  HERO_CATALOG,
  HERO_IDLE_GEOMETRY,
  heroWeaponDefinition,
} from "../src/heroCatalog.js"
import { DEFAULT_PLAYER_APPEARANCE } from "../src/playerAppearance.js"
import profileCardCharacterLayout from "../src/profileCardCharacterLayout.js"

describe("player-card hero framing", () => {
  it("keeps companions on the shared floor at an integral source scale in each card size", () => {
    for (const width of [180, 360, 576, 960])
      for (const height of [240, 450, 470]) {
        for (const bounds of [
          { width: 20, height: 20 },
          { width: 47, height: 39 },
        ]) {
          const { animal, ground } = profileCardCharacterLayout({
            width,
            height,
            heroBounds: heroWeaponDefinition("none").bounds,
            animalBounds: bounds,
          })
          assert(animal)
          expect(animal.y + animal.height).toBe(ground.y)
          expect(animal.x + animal.width).toBeLessThanOrEqual(width)
          const scale = animal.width / bounds.width
          expect(Number.isInteger(scale)).toBe(true)
          expect(animal.height).toBe(bounds.height * scale)
        }
      }
  })
  it.each([false, true])(
    "keeps source landmarks and floor fixed across weapons, palettes and actions (full card %s)",
    (fullCard) => {
      for (const animal of [true, false]) {
        const content = { animal, level: true, standard: true, chess960: true }
        const reference = profileCharacterTargets(
          {
            appearance: { ...DEFAULT_PLAYER_APPEARANCE, weapon: "none" },
            content,
          },
          fullCard,
        )
        const body = heroWeaponDefinition("none").bounds
        const scale = reference.hero.width / body.width
        const originX = reference.hero.x - body.x * scale
        for (const style of HERO_CATALOG.weapons)
          for (const weapon of style.variants) {
            const appearance = { ...DEFAULT_PLAYER_APPEARANCE, weapon }
            const stage = profileCharacterTargets(
              { appearance, content },
              fullCard,
            )
            const bounds = style.bounds
            expect(stage.hero.width / bounds.width).toBe(scale)
            expect(stage.hero.height / bounds.height).toBe(scale)
            expect(stage.hero.x - bounds.x * scale).toBe(originX)
            expect(stage.hero.y - bounds.y * scale).toBe(reference.hero.y)
            expect(originX).toBeGreaterThanOrEqual(0)
            expect(
              originX + HERO_IDLE_GEOMETRY.width * scale,
            ).toBeLessThanOrEqual(stage.width)
            for (const action of [0, 1, 2]) {
              const step = profileCharacterExpression(
                appearance,
                "hero",
                action,
              )[0]!
              const rect = characterStepPlacement(
                step,
                stage.hero,
                bounds.width,
              )
              const unarmedStep = profileCharacterExpression(
                { ...appearance, weapon: "none" },
                "hero",
                action,
              )[0]!
              expect(rect).toEqual(
                characterStepPlacement(unarmedStep, reference.hero, body.width),
              )
              if (!fullCard && weapon === "weapon4")
                expect(rect.x + 90 * scale).toBeGreaterThan(stage.width)
            }
          }
      }
    },
  )
})
