import { useCallback, useLayoutEffect, useRef, useState } from "react"
import {
  profileCharacterExpression,
  type CharacterStep,
  type ProfileCharacter,
} from "@mapachess/profile/character-expression"
import type { PlayerAppearance } from "@mapachess/profile/player-appearance"

export type CharacterPose<Asset> = Readonly<{
  step: CharacterStep
  assets: readonly Asset[]
  frame: number
}>
export default function useCharacterExpression<Asset>(
  appearance: PlayerAppearance,
  character: ProfileCharacter,
  enabled: boolean,
  prepare: (source: string) => Promise<Asset>,
) {
  const [pose, setPose] = useState<CharacterPose<Asset> | null>(null)
  const next = useRef(0)
  const playing = useRef<AbortController | null>(null)
  const scheduler = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const reset = useCallback(() => {
    playing.current?.abort()
    playing.current = null
    clearTimeout(scheduler.current)
    setPose(null)
  }, [])
  const identity =
    character === "animal" ? appearance.animal : JSON.stringify(appearance)
  useLayoutEffect(() => {
    reset()
    next.current = 0
    return reset
  }, [identity, character, enabled, reset])
  const request = () => {
    if (!enabled || playing.current) return
    const sequence = profileCharacterExpression(
      appearance,
      character,
      next.current,
    )
    if (!sequence.length) return
    const run = new AbortController()
    playing.current = run
    void Promise.all(
      sequence.map(async (step) => ({
        step,
        assets: await Promise.all(step.sources.map(prepare)),
      })),
    )
      .then((steps) => {
        if (run.signal.aborted) return
        next.current++
        const tick = (index: number, frame: number) => {
          if (run.signal.aborted) return
          const item = steps[index]
          if (!item) {
            reset()
            return
          }
          setPose({ ...item, frame: item.step.first + frame })
          scheduler.current = setTimeout(
            () =>
              frame + 1 < item.step.count
                ? tick(index, frame + 1)
                : tick(index + 1, 0),
            item.step.duration,
          )
        }
        tick(0, 0)
      })
      .catch(() => {
        if (!run.signal.aborted) reset()
      })
  }
  return { pose, request }
}
