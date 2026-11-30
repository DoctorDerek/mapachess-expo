import { useActorRef, useSelector } from "@xstate/react"
import { useLayoutEffect, useMemo } from "react"
import animalAttentionMachine from "@mapachess/match-presentation/animal-attention-machine"
import type { AnimalPresentationId } from "@mapachess/match-presentation/animal-opponent"
import { spriteStepPlayback } from "@mapachess/match-presentation/battle-sprite-playback"
import { resolveOpponentAttentionSequence } from "@mapachess/match-presentation/opponent-presentation"

export default function useAnimalPerformance(
  animal: AnimalPresentationId | undefined,
  enabled: boolean,
) {
  const actor = useActorRef(animalAttentionMachine)
  const ordinal = useSelector(actor, (state) =>
    state.matches("attention") ? state.context.ordinal : null,
  )
  useLayoutEffect(() => {
    actor.send({
      type: "ANIMAL_ATTENTION.INPUT_CHANGED",
      active: enabled,
      attention: false,
    })
    return () => {
      actor.send({
        type: "ANIMAL_ATTENTION.INPUT_CHANGED",
        active: false,
        attention: false,
      })
    }
  }, [actor, animal, enabled])
  const request = () => {
    if (enabled && animal) actor.send({ type: "ANIMAL_ATTENTION.ACTIVATE" })
  }
  const steps = useMemo(
    () =>
      enabled && animal && ordinal !== null
        ? resolveOpponentAttentionSequence(animal, ordinal).map((step) =>
            spriteStepPlayback(step),
          )
        : [],
    [enabled, animal, ordinal],
  )
  const complete = () => {
    if (ordinal !== null)
      actor.send({ type: "ANIMAL_ATTENTION.COMPLETED", ordinal })
  }
  useLayoutEffect(() => {
    if (ordinal !== null && !steps.length)
      actor.send({ type: "ANIMAL_ATTENTION.COMPLETED", ordinal })
  }, [actor, ordinal, steps])
  return { request, steps, ordinal, complete }
}
