import {
  heroWeaponDefinition,
  type HeroClothId,
  type HeroHairId,
} from "./heroCatalog.js"
import type { PlayerAppearance } from "./playerAppearance.js"

type WeaponStyle = ReturnType<typeof heroWeaponDefinition>["id"]

const actionEdges = {
  cloth1: [9, 30],
  cloth2: [9, 31],
  cloth3: [9, 31],
  cloth4: [8, 31],
  cloth5: [12, 33],
  cloth6: [13, 31],
  cloth7: [8, 32],
  cloth8: [9, 32],
  cloth9: [11, 30],
  cloth10: [14, 31],
  cloth11: [9, 31],
  cloth12: [7, 32],
  cloth13: [13, 31],
  cloth14: [6, 33],
  cloth15: [3, 33],
  cloth16: [15, 31],
  cloth17: [14, 31],
  f1: [15, 35],
  f2: [10, 33],
  f3: [9, 35],
  f4: [15, 35],
  f5: [8, 35],
  f6: [9, 35],
  f7: [14, 35],
  f8: [11, 35],
  f9: [11, 35],
  m1: [14, 33],
  m2: [14, 34],
  m3: [15, 34],
  m4: [14, 34],
  m5: [14, 34],
  m6: [14, 32],
  m7: [15, 34],
  m8: [15, 35],
  m9: [9, 34],
  m10: [16, 35],
  m11: [15, 36],
  m12: [8, 35],
  m13: [13, 34],
  m14: [15, 34],
  weapon1: [3, 50],
  weapon2: [3, 50],
  weapon3: [4, 46],
  weapon4: [-14, 71],
  weapon5: [2, 50],
} as const satisfies Record<
  HeroClothId | HeroHairId | Exclude<WeaponStyle, "none">,
  readonly [left: number, right: number]
>

export default function heroArtworkBounds(
  { hair, cloth, weapon }: Pick<PlayerAppearance, "hair" | "cloth" | "weapon">,
  surface: "portrait" | "share" = "portrait",
) {
  const definition = heroWeaponDefinition(weapon)
  const idle = definition.bounds
  if (surface === "share") return { ...idle, reachLeft: 0, reachRight: 0 }
  const idleRight = idle.x + idle.width
  const [hairLeft, hairRight] = actionEdges[hair]
  const [clothLeft, clothRight] = actionEdges[cloth]
  const [weaponLeft, weaponRight] =
    definition.id === "none" ? [idle.x, idleRight] : actionEdges[definition.id]
  return {
    ...idle,
    reachLeft: idle.x - Math.min(idle.x, hairLeft, clothLeft, weaponLeft),
    reachRight:
      Math.max(idleRight, hairRight, clothRight, weaponRight) - idleRight,
  }
}
