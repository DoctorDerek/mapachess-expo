import { useActorRef, useSelector } from "@xstate/react"
import cx from "classix"
import { useEffect, useMemo, useRef, useState } from "react"
import type { CSSProperties } from "react"
import animalAttentionMachine from "@mapachess/match-presentation/animal-attention-machine"
import type { AnimalPresentationId } from "@mapachess/match-presentation/animal-opponent"
import { STANDALONE_ANIMAL_SCALE } from "@mapachess/match-presentation/presentation-asset-manifest"
import useCharacterArtPack from "@/lib/presentation/useCharacterArtPack"
import animateBattleSprite from "../../lib/presentation/animateBattleSprite"
import {
  battleSpriteFrameStyle,
  showBattleSpriteFrame,
  SPRITE_FRAME_CLASSES,
  type BattleSpriteStep,
} from "../../lib/presentation/battleSpriteFrames"
import createPresentationImages from "../../lib/presentation/presentationImages"
import resolveWebOpponentPresentation, {
  resolveWebOpponentAttentionSequence,
} from "../../lib/presentation/webOpponentPresentation"
import { useMapachessCopy } from "../profile/MapachessLocaleProvider"
import { usePortraitViewport } from "./PortraitViewport"

export default function ChallengeAnimalPortrait({
  opponent,
  active,
  attention = false,
  request = 0,
  grayscale = false,
}: Readonly<{
  opponent: Readonly<{ id: AnimalPresentationId }>
  active: boolean
  attention?: boolean
  request?: number
  grayscale?: boolean
}>) {
  const animalCopy = useMapachessCopy().animals
  const { ref: viewportRef, near } = usePortraitViewport()
  const isPlaying = active && near

  const attentionActor = useActorRef(animalAttentionMachine)
  const attentionOrdinal = useSelector(attentionActor, (snapshot) =>
    snapshot.matches("attention") ? snapshot.context.ordinal : null,
  )
  const calmOrdinal = useSelector(attentionActor, (snapshot) =>
    Math.max(0, snapshot.context.calmOrdinal),
  )
  useEffect(() => {
    attentionActor.send({
      type: "ANIMAL_ATTENTION.INPUT_CHANGED",
      active: isPlaying,
      attention,
      request,
    })
  }, [isPlaying, attention, request, attentionActor])
  const presentation = useMemo(
    () =>
      resolveWebOpponentPresentation(
        opponent.id,
        { family: "idle" },
        calmOrdinal,
      ),
    [opponent.id, calmOrdinal],
  )
  const step = presentation.kind === "sprite" ? presentation.steps[0] : null
  const artReady = useCharacterArtPack(near && step !== null)
  const [initialStep] = useState(step)
  const initialFrameStyle =
    initialStep === null
      ? undefined
      : battleSpriteFrameStyle(initialStep, false)
  const attentionSteps = useMemo(
    () =>
      resolveWebOpponentAttentionSequence(opponent.id, attentionOrdinal ?? 0),
    [opponent.id, attentionOrdinal],
  )
  const spriteRef = useRef<HTMLSpanElement>(null)
  const hasVisiblePose = useRef(false)
  const [images] = useState(() => createPresentationImages())
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => () => images.retain([]), [images])
  useEffect(() => {
    const sprite = spriteRef.current
    if (!isPlaying) {
      images.retain([])
      return
    }
    if (step === null || sprite === null) return
    let cancelled = false
    let readyStep: BattleSpriteStep | null = null
    let attentionStepIndex = -1
    let playingStep: BattleSpriteStep | null = null
    let frames: ReturnType<typeof animateBattleSprite> | null = null
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    )
    const finishAttention = (): void => {
      if (!cancelled && attentionOrdinal !== null)
        attentionActor.send({
          type: "ANIMAL_ATTENTION.COMPLETED",
          ordinal: attentionOrdinal,
        })
    }
    const updatePlayback = (): void => {
      if (readyStep === null) return
      if (motionPreference.matches) {
        frames?.cancel()
        frames = null
        playingStep = null
        showBattleSpriteFrame(sprite, step, true)
        finishAttention()
        return
      }
      if (playingStep !== readyStep || frames === null) {
        frames?.cancel()
        const next = readyStep
        playingStep = next
        showBattleSpriteFrame(sprite, next, false)
        frames = animateBattleSprite(
          sprite,
          next.animation.frameCount,
          next.animation.frameCount * next.animation.frameDurationMilliseconds,
          next.playback === "loop",
        )
        if (next.playback !== "loop") {
          const playing = frames
          void playing.finished.then(() => {
            if (cancelled || playing !== frames || playingStep !== next) return
            attentionStepIndex += 1
            readyStep = attentionSteps[attentionStepIndex] ?? step
            updatePlayback()
            if (readyStep === step) finishAttention()
          })
        }
      }
      if (document.visibilityState === "hidden") frames?.pause()
      else frames?.play()
    }
    const sources = [
      step.animation.sourceId,
      ...attentionSteps.map(({ animation }) => animation.sourceId),
    ]
    images.retain(sources)
    const attentionReady =
      attentionSteps.length === 0
        ? Promise.resolve(false)
        : images.prepare(
            attentionSteps.map(({ animation }) => animation.sourceId),
          )
    void images.prepare([step.animation.sourceId]).then(async (decoded) => {
      if (cancelled) return
      setUnavailable(!decoded && !hasVisiblePose.current)
      if (!decoded) return
      hasVisiblePose.current = true
      readyStep = step
      updatePlayback()
      if (
        attentionOrdinal !== null &&
        attentionSteps.length > 0 &&
        (await attentionReady) &&
        !cancelled
      ) {
        attentionStepIndex = 0
        readyStep = attentionSteps[0]!
        updatePlayback()
      } else {
        finishAttention()
      }
    })
    motionPreference.addEventListener("change", updatePlayback)
    document.addEventListener("visibilitychange", updatePlayback)
    return () => {
      cancelled = true
      if (frames !== null) {
        sprite.style.setProperty(
          "--sprite-frame",
          getComputedStyle(sprite).backgroundPosition,
        )
        frames.cancel()
      }
      document.removeEventListener("visibilitychange", updatePlayback)
      motionPreference.removeEventListener("change", updatePlayback)
    }
  }, [
    isPlaying,
    artReady,
    attentionOrdinal,
    attentionActor,
    attentionSteps,
    images,
    step,
  ])

  const scale = presentation.layout.standaloneScale ?? STANDALONE_ANIMAL_SCALE
  const portraitStyle: CSSProperties & {
    "--sprite-scale": number
    "--portrait-width": string
    "--portrait-height": string
    "--portrait-baseline": string
  } = {
    "--sprite-scale": scale,
    "--portrait-width": `${presentation.layout.clearance.horizontalRadius * 2 * scale}px`,
    "--portrait-height": `${(presentation.layout.clearance.above + presentation.layout.clearance.below) * scale}px`,
    "--portrait-baseline": `${presentation.layout.clearance.below * scale}px`,
  }
  return (
    <span
      ref={viewportRef}
      aria-hidden="true"
      className="relative mx-auto block min-h-[calc(var(--portrait-height)+--spacing(2))] min-w-(--portrait-width)"
      style={portraitStyle}
    >
      {step === null || unavailable ? (
        <span
          className={cx(
            "absolute inset-0 grid place-items-center text-center text-xs font-bold",
            grayscale && "grayscale",
          )}
        >
          {animalCopy.opponent(opponent.id)}
        </span>
      ) : null}
      <span className="absolute bottom-[calc(var(--portrait-baseline)+--spacing(1))] left-1/2 block size-0">
        {near && (
          <span
            ref={spriteRef}
            data-testid="animal-artwork"
            className={cx(
              SPRITE_FRAME_CLASSES,
              "top-(--sprite-top) left-(--sprite-left)",
              grayscale && "grayscale",
            )}
            style={initialFrameStyle as CSSProperties}
          />
        )}
      </span>
    </span>
  )
}
