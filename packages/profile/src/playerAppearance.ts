import { MATCH_VARIANTS } from "@mapachess/match/match-variant"
import {
  STOCKFISH_OPPONENTS,
  type StockfishOpponentId,
} from "@mapachess/match/stockfish-opponent"
import {
  failData,
  requireEnumValue,
  requireExactKeys,
  requireObject,
} from "./decodePrimitives.js"
import {
  HERO_CATALOG,
  heroWeaponDefinition,
  type HeroClothId,
  type HeroHairId,
  type HeroWeaponId,
} from "./heroCatalog.js"
import type { StoryProgress } from "./storyProgress.js"

export type PlayerAppearance = Readonly<{
  skin: number
  face: number
  hair: HeroHairId
  hairColor: number
  cloth: HeroClothId
  clothColor: number
  animal: StockfishOpponentId
  weapon: HeroWeaponId
  weaponPalette?: number
  weaponChoicePending?: true
}>

export const DEFAULT_PLAYER_APPEARANCE: PlayerAppearance = Object.freeze({
  skin: 1,
  face: 2,
  hair: "m4",
  hairColor: 2,
  cloth: "cloth13",
  clothColor: 3,
  animal: "raccoon-stockfish",
  weapon: "weapon1",
})

export const samePlayerAppearance = (
  left: PlayerAppearance,
  right: PlayerAppearance,
): boolean =>
  left.skin === right.skin &&
  left.face === right.face &&
  left.hair === right.hair &&
  left.hairColor === right.hairColor &&
  left.cloth === right.cloth &&
  left.clothColor === right.clothColor &&
  left.animal === right.animal &&
  left.weapon === right.weapon &&
  left.weaponPalette === right.weaponPalette &&
  left.weaponChoicePending === right.weaponChoicePending

export function choosePlayerWeapon(
  appearance: PlayerAppearance,
  weapon: HeroWeaponId,
  palette = 1,
): PlayerAppearance {
  const {
    weaponPalette: _palette,
    weaponChoicePending: _pending,
    ...rest
  } = appearance
  return {
    ...rest,
    weapon,
    ...(heroWeaponDefinition(weapon).variants.length > 1
      ? { weaponPalette: palette }
      : {}),
  }
}

export function otherLegacyWeapon(weapon: HeroWeaponId) {
  return weapon === "weapon3"
    ? "weapon5"
    : weapon === "weapon5"
      ? "weapon3"
      : null
}

export function migrateLabeledWeapon(
  appearance: PlayerAppearance,
  ambiguousLabels: boolean,
): PlayerAppearance {
  const alternative = otherLegacyWeapon(appearance.weapon)
  if (alternative === null) return appearance
  return ambiguousLabels || (appearance.weaponPalette ?? 1) > 1
    ? { ...appearance, weaponChoicePending: true }
    : choosePlayerWeapon(appearance, alternative)
}

export const eligiblePlayerAnimals = (
  progress: StoryProgress,
): readonly StockfishOpponentId[] =>
  Object.freeze([
    DEFAULT_PLAYER_APPEARANCE.animal,
    ...STOCKFISH_OPPONENTS.filter(
      ({ id }) =>
        id !== DEFAULT_PLAYER_APPEARANCE.animal &&
        MATCH_VARIANTS.some((variant) =>
          progress[variant].some(({ opponentId }) => opponentId === id),
        ),
    ).map(({ id }) => id),
  ])

const catalogNumber = (
  received: unknown,
  values: readonly number[],
  path: string,
): number => values.find((value) => value === received) ?? failData(path)

const BODY_FIELDS = [
  "skin",
  "face",
  "hair",
  "hairColor",
  "cloth",
  "clothColor",
  "animal",
] as const

export function decodePlayerAppearance(
  value: unknown,
  progress: StoryProgress,
  path: string,
  legacyChicken: "preserve" | "reject" = "reject",
): PlayerAppearance {
  const received = requireObject(value, path)
  const weapon =
    HERO_CATALOG.weapons.find(({ id }) => id === received.weapon) ??
    failData(`${path}.weapon`)
  const palette =
    weapon.variants.length > 1
      ? catalogNumber(
          received.weaponPalette,
          weapon.variants.map((_, index) => index + 1),
          `${path}.weaponPalette`,
        )
      : undefined
  const pending =
    received.weaponChoicePending === true &&
    otherLegacyWeapon(weapon.id) !== null
  requireExactKeys(
    received,
    [
      ...BODY_FIELDS,
      "weapon",
      ...(palette === undefined ? [] : ["weaponPalette"]),
      ...(pending ? ["weaponChoicePending"] : []),
    ],
    path,
  )
  const hair =
    HERO_CATALOG.hair.find(({ id }) => id === received.hair) ??
    failData(`${path}.hair`)
  const cloth =
    HERO_CATALOG.cloth.find(({ id }) => id === received.cloth) ??
    failData(`${path}.cloth`)
  return Object.freeze({
    skin: catalogNumber(received.skin, HERO_CATALOG.skin, `${path}.skin`),
    face: catalogNumber(received.face, HERO_CATALOG.face, `${path}.face`),
    hair: hair.id,
    hairColor: catalogNumber(
      received.hairColor,
      hair.colors,
      `${path}.hairColor`,
    ),
    cloth: cloth.id,
    clothColor: catalogNumber(
      received.clothColor,
      cloth.colors,
      `${path}.clothColor`,
    ),
    animal: requireEnumValue(
      received.animal,
      legacyChicken === "preserve"
        ? [...eligiblePlayerAnimals(progress), "chicken-stockfish"]
        : eligiblePlayerAnimals(progress),
      `${path}.animal`,
    ),
    weapon: weapon.id,
    ...(palette === undefined ? {} : { weaponPalette: palette }),
    ...(pending ? { weaponChoicePending: true as const } : {}),
  })
}

export function decodeLegacyPlayerAppearance(
  value: unknown,
  progress: StoryProgress,
  path: string,
): PlayerAppearance {
  const received = requireObject(value, path)
  requireExactKeys(received, BODY_FIELDS, path)
  return decodePlayerAppearance(
    { ...received, weapon: "none" },
    progress,
    path,
    "preserve",
  )
}

export function legacyPlayerAppearance(appearance: PlayerAppearance) {
  const {
    weapon: _weapon,
    weaponPalette: _palette,
    weaponChoicePending: _pending,
    ...legacy
  } = appearance
  return legacy
}

function equippedWeaponVariant(appearance: PlayerAppearance) {
  const { variants } = heroWeaponDefinition(appearance.weapon)
  const variant = variants[(appearance.weaponPalette ?? 1) - 1]
  if (variant === undefined)
    throw new Error("The equipped weapon requires a supported palette.")
  return variant
}

export function legacyEquipmentAppearance(appearance: PlayerAppearance) {
  return {
    ...legacyPlayerAppearance(appearance),
    weapon: equippedWeaponVariant(appearance),
  }
}

export function decodeLegacyEquipmentAppearance(
  value: unknown,
  progress: StoryProgress,
  path: string,
) {
  const source = requireObject(value, path)
  const weapon =
    HERO_CATALOG.weapons.find(({ variants }) =>
      variants.some((variant) => variant === source.weapon),
    ) ?? failData(`${path}.weapon`)
  const palette =
    weapon.variants.findIndex((variant) => variant === source.weapon) + 1
  requireExactKeys(source, [...BODY_FIELDS, "weapon"], path)
  return decodePlayerAppearance(
    {
      ...source,
      weapon: weapon.id,
      ...(weapon.variants.length > 1 ? { weaponPalette: palette } : {}),
    },
    progress,
    path,
    "preserve",
  )
}

export function heroLayerPaths(
  appearance: PlayerAppearance,
): readonly string[] {
  const { skin, face, hair, hairColor, cloth, clothColor, weapon } = appearance
  const variant = equippedWeaponVariant(appearance)
  const weaponPath = (side: "bot" | "top"): string =>
    `profile/hero/weapon/${weapon}/${weapon}_${side}/${variant}_${side}.png`
  return [
    ...(weapon === "none" ? [] : [weaponPath("bot")]),
    `profile/hero/skin/skin_c${skin}.png`,
    `profile/hero/hair/${hair}/${hair}_bot/${hair}_c${hairColor}_bot.png`,
    `profile/hero/face/face_c${face}.png`,
    `profile/hero/cloth/${cloth}/${cloth}_bot/${cloth}_c${clothColor}_bot.png`,
    `profile/hero/cloth/${cloth}/${cloth}_top/${cloth}_c${clothColor}_top.png`,
    `profile/hero/hair/${hair}/${hair}_top/${hair}_c${hairColor}_top.png`,
    ...(weapon === "none" ? [] : [weaponPath("top")]),
  ]
}
