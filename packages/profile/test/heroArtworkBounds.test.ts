import { describe, expect, it } from "vitest"
import {
  characterStepPlacement,
  profileCharacterExpression,
  profileCharacterTargets,
} from "../src/characterExpression.js"
import heroArtworkBounds from "../src/heroArtworkBounds.js"
import { DEFAULT_PLAYER_APPEARANCE } from "../src/playerAppearance.js"
import { HISTORICAL_UNARMED_APPEARANCE } from "./profileTestSupport.js"

describe("equipped hero clearance", () => {
  const content = { animal: true, level: true, standard: true, chess960: true }

  it("retains the unarmed standing pose and includes trailing clothes and hair when equipped", () => {
    expect(
      profileCharacterTargets(
        { appearance: HISTORICAL_UNARMED_APPEARANCE, content },
        false,
      ).hero,
    ).toEqual({ x: 19, y: 86, width: 250, height: 310 })
    expect(
      heroArtworkBounds({
        ...HISTORICAL_UNARMED_APPEARANCE,
        cloth: "cloth15",
        hair: "m11",
      }),
    ).toMatchObject({ reachLeft: 6, reachRight: 2 })
  })

  it("keeps the axe framing shared by the export preview and saved card", () => {
    const appearance = {
      ...DEFAULT_PLAYER_APPEARANCE,
      weapon: "weapon4",
    } as const
    expect(
      profileCharacterTargets(
        { appearance, content: { ...content, animal: false } },
        true,
      ).hero,
    ).toMatchObject({ x: 425, width: 495 })
  })

  it.each([
    ["none", 32, 53],
    ["weapon1", 22, 69],
    ["weapon2", 22, 69],
    ["weapon3", 23, 65],
    ["weapon4", 5, 90],
    ["weapon5_c1", 21, 69],
    ["weapon5_c4", 21, 69],
  ] as const)(
    "keeps the full %s swing inside the picture at one scale",
    (weapon, left, right) => {
      const appearance = { ...DEFAULT_PLAYER_APPEARANCE, weapon }
      const idle = heroArtworkBounds(appearance)
      const step = profileCharacterExpression(appearance, "hero", 0)[0]!
      for (const animal of [false, true]) {
        const stage = profileCharacterTargets(
          { appearance, content: { ...content, animal } },
          false,
        )
        const frame = characterStepPlacement(step, stage.hero, idle.width)
        const scale = stage.hero.width / idle.width
        expect(Number.isInteger(scale)).toBe(true)
        expect(frame.x + left * scale).toBeGreaterThanOrEqual(0)
        expect(frame.x + right * scale).toBeLessThanOrEqual(stage.width)
        expect(frame.y + 4 * scale).toBeGreaterThanOrEqual(0)
        expect(frame.y + 35 * scale).toBeLessThanOrEqual(stage.height)
      }
    },
  )
})
