import resolveOpponentPresentation, {
  resolveOpponentAttentionSequence,
} from "@mapachess/match-presentation/opponent-presentation"
import { presentationAssetSource } from "@mapachess/match-presentation/presentation-assets"
import {
  CARD_IDLE_FRAME_MILLISECONDS,
  PROFILE_ARTWORK_HEIGHT,
  PROFILE_ARTWORK_WIDTH,
  PROFILE_CARD_HEIGHT,
  PROFILE_CARD_LAYOUT,
  PROFILE_CARD_WIDTH,
  profileCardCharacterLayout,
} from "@mapachess/match-presentation/profile-card-format"
import heroArtworkBounds from "./heroArtworkBounds.js"
import { HERO_IDLE_GEOMETRY, heroWeaponDefinition } from "./heroCatalog.js"
import { heroLayerPaths, type PlayerAppearance } from "./playerAppearance.js"
import type { CardInput } from "./profileCardModel.js"

export const PROFILE_CHARACTER_MIN_TARGET_SIZE = 48

export type ProfileCharacter = "hero" | "animal" | "portrait"
export type CharacterBox = Readonly<{
  x: number
  y: number
  width: number
  height: number
}>
export type CharacterStep = Readonly<{
  sources: readonly string[]
  first: number
  count: number
  frameWidth: number
  frameHeight: number
  sheetFrames: number
  duration: number
  offsetX: number
  offsetY: number
  source: CharacterBox
}>

const heroActions = [
  { first: 0, count: 6 },
  { first: 6, count: 6 },
  { first: 12, count: 4 },
] as const
export const HERO_ACTION_SHEET = {
  width: 100,
  height: 40,
  frames: 16,
  idleX: 19,
  idleY: 3,
  cadence: 120,
} as const

export function profileCharacterExpression(
  appearance: PlayerAppearance,
  character: ProfileCharacter,
  ordinal: number,
): readonly CharacterStep[] {
  if (character === "portrait")
    return [
      {
        sources: heroLayerPaths(appearance).map(presentationAssetSource),
        first: 0,
        count: HERO_IDLE_GEOMETRY.frameCount,
        frameWidth: HERO_IDLE_GEOMETRY.width,
        frameHeight: HERO_IDLE_GEOMETRY.height,
        sheetFrames: HERO_IDLE_GEOMETRY.frameCount,
        duration: CARD_IDLE_FRAME_MILLISECONDS,
        offsetX: 0,
        offsetY: 0,
        source: {
          x: 0,
          y: 0,
          width: HERO_IDLE_GEOMETRY.width,
          height: HERO_IDLE_GEOMETRY.height,
        },
      },
    ]
  if (character === "hero") {
    const bounds = heroWeaponDefinition(appearance.weapon).bounds
    const action = heroActions[ordinal % heroActions.length]!
    return [
      {
        sources: heroLayerPaths(appearance).map((path) =>
          presentationAssetSource(
            path.replace("profile/hero/", "profile/hero/attention/"),
          ),
        ),
        ...action,
        frameWidth: HERO_ACTION_SHEET.width,
        frameHeight: HERO_ACTION_SHEET.height,
        sheetFrames: HERO_ACTION_SHEET.frames,
        duration: HERO_ACTION_SHEET.cadence,
        offsetX: -HERO_ACTION_SHEET.idleX - bounds.x,
        offsetY: -HERO_ACTION_SHEET.idleY - bounds.y,
        source: {
          x: 0,
          y: 0,
          width: HERO_ACTION_SHEET.width,
          height: HERO_ACTION_SHEET.height,
        },
      },
    ]
  }
  const idle = resolveOpponentPresentation(appearance.animal)
  if (idle.kind !== "sprite") return []
  const base = idle.steps[0].animation.geometry
  return resolveOpponentAttentionSequence(appearance.animal, ordinal).map(
    ({ animation, frames }) => {
      const g = animation.geometry
      const [first, end] = frames ?? [0, animation.frameCount]
      return {
        sources: [animation.sourceId],
        first,
        count: end - first,
        frameWidth: g.frameWidth,
        frameHeight: g.frameHeight,
        sheetFrames: animation.frameCount,
        duration: animation.frameDurationMilliseconds,
        offsetX:
          base.bottomCenterX - base.visibleX - g.bottomCenterX + g.visibleX,
        offsetY: base.bottomY - base.visibleY - g.bottomY + g.visibleY,
        source: {
          x: g.visibleX,
          y: g.visibleY,
          width: g.visibleWidth,
          height: g.visibleHeight,
        },
      }
    },
  )
}

export function characterStepPlacement(
  step: CharacterStep,
  target: CharacterBox,
  idleWidth: number,
): CharacterBox {
  const scale = target.width / idleWidth
  return {
    x: target.x + step.offsetX * scale,
    y: target.y + step.offsetY * scale,
    width: step.source.width * scale,
    height: step.source.height * scale,
  }
}

export function profileCharacterTargets(
  input: Pick<CardInput, "appearance"> & {
    content: Pick<
      CardInput["content"],
      "level" | "standard" | "chess960" | "animal"
    >
  },
  fullCard: boolean,
) {
  const width = fullCard ? PROFILE_CARD_WIDTH : PROFILE_ARTWORK_WIDTH
  const height = fullCard ? PROFILE_CARD_HEIGHT : PROFILE_ARTWORK_HEIGHT
  const left =
    fullCard &&
    (input.content.level || input.content.standard || input.content.chess960)
      ? PROFILE_CARD_LAYOUT.factsWidth
      : 0
  const animal = resolveOpponentPresentation(input.appearance.animal)
  const geo =
    animal.kind === "sprite" && input.content.animal
      ? animal.steps[0].animation.geometry
      : null
  const layout = profileCardCharacterLayout({
    width: width - left,
    height: height - (fullCard ? PROFILE_CARD_LAYOUT.invitationHeight : 0),
    heroBounds: heroArtworkBounds(
      input.appearance,
      fullCard ? "share" : "portrait",
    ),
    animalBounds: geo
      ? { width: geo.visibleWidth, height: geo.visibleHeight }
      : null,
  })
  return {
    width,
    height,
    hero: { ...layout.hero, x: layout.hero.x + left },
    animal: layout.animal
      ? { ...layout.animal, x: layout.animal.x + left }
      : null,
  }
}
