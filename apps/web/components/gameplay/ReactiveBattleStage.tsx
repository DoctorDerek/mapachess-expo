"use client"

import { useMemo } from "react"
import type { MapachessCatalog } from "@mapachess/localization/catalog"
import type { AnimalPresentationId } from "@mapachess/match-presentation/animal-opponent"
import {
  selectMatchPresentationAnimalReaction,
  selectMatchPresentationBeat,
  selectMatchPresentationVariationOrdinal,
  type MatchPresentationMachineSnapshot,
} from "@mapachess/match-presentation/match-presentation-machine"
import type {
  MatchPresentationParticipant,
  MatchPresentationPhase,
} from "@mapachess/match-presentation/match-reaction"
import { type ResolvedSpritePresentation } from "@mapachess/match-presentation/presentation-asset-manifest"
import { battleStageStyle } from "../../lib/presentation/battleSpriteFrames"
import resolveWebOpponentPresentation from "../../lib/presentation/webOpponentPresentation"
import { useMapachessCopy } from "../profile/MapachessLocaleProvider"
import BattleFighter from "./BattleFighter"

export type ReactiveBattleStageProps = Readonly<{
  opponentAnimal?: AnimalPresentationId
  playerAnimal?: AnimalPresentationId
  opponentName: string
  opponentPresentation: ResolvedSpritePresentation<string, string>
  onParticipantAnimationCompleted: (
    participant: MatchPresentationParticipant,
    phaseIndex: number,
    reactionSequence: number,
  ) => void
  presentationSnapshot: MatchPresentationMachineSnapshot
  pauseTransientOnBackground?: boolean
}>

const participantWithRole = (
  phase: MatchPresentationPhase,
  role: "attacker" | "victim",
): MatchPresentationParticipant => {
  const playerReaction = phase.player
  return (playerReaction.family === "capture" ||
    playerReaction.family === "check") &&
    playerReaction.role === role
    ? "player"
    : "opponent"
}

const stageAnnouncement = (
  phase: MatchPresentationPhase | null,
  opponentName: ReactiveBattleStageProps["opponentName"],
  copy: MapachessCatalog["presentation"],
): string => {
  if (phase === null) {
    return copy.ready(opponentName)
  }
  if (phase.kind === "capture" || phase.kind === "check") {
    const attacker = participantWithRole(phase, "attacker")
    const attackerName = attacker === "player" ? copy.playerName : opponentName
    const victimName =
      participantWithRole(phase, "victim") === "player"
        ? copy.playerName
        : opponentName
    return phase.kind === "capture"
      ? copy.capture(attackerName, victimName)
      : copy.check(attackerName, victimName)
  }

  return phase.player.family === "victory"
    ? copy.victory(copy.playerName)
    : copy.victory(opponentName)
}

export default function ReactiveBattleStage({
  onParticipantAnimationCompleted,
  opponentName,
  opponentAnimal,
  opponentPresentation,
  presentationSnapshot,
  pauseTransientOnBackground = false,
  playerAnimal = "raccoon-stockfish",
}: ReactiveBattleStageProps) {
  const copy = useMapachessCopy()
  const messages = copy.interface.reactiveBattleStage

  const { currentPhase, pendingParticipants, phaseIndex, reactionSequence } =
    presentationSnapshot.context
  const playerReaction = selectMatchPresentationAnimalReaction(
    presentationSnapshot,
    "player",
  )
  const playerVariationOrdinal = selectMatchPresentationVariationOrdinal(
    presentationSnapshot,
    "player",
  )
  const opponentSourceAnimalId =
    opponentPresentation.kind === "sprite"
      ? opponentPresentation.sourceAnimalId
      : undefined
  const playerPresentation = useMemo(
    () =>
      resolveWebOpponentPresentation(
        playerAnimal,
        playerReaction,
        playerVariationOrdinal,
        opponentSourceAnimalId,
      ),
    [
      playerAnimal,
      playerReaction,
      playerVariationOrdinal,
      opponentSourceAnimalId,
    ],
  )
  const beat = selectMatchPresentationBeat(presentationSnapshot)
  const isReacting = presentationSnapshot.matches("reacting")

  return (
    <section
      aria-labelledby="reactive-battle-stage-title"
      className="text-mapachito-white relative isolate"
    >
      <h2 className="sr-only" id="reactive-battle-stage-title">
        {messages.reactiveBattleStage}
      </h2>

      <p aria-live="polite" className="sr-only">
        {stageAnnouncement(currentPhase, opponentName, copy.presentation)}
      </p>

      <div
        className="bg-mapachito-blue before:bg-mapachito-deep-gold relative isolate grid grid-cols-2 gap-x-(--battle-gap) overflow-hidden pr-[calc(var(--battle-opponent-radius)+var(--battle-recoil-limit))] pb-2 pl-[calc(var(--battle-player-radius)+var(--battle-recoil-limit))] [--battle-above:var(--battle-mobile-above)] [--battle-below:var(--battle-mobile-below)] [--battle-fallback-size:var(--spacing-battle-fallback)] [--battle-gap:--spacing(8)] [--battle-opponent-radius:var(--battle-mobile-opponent-radius)] [--battle-player-radius:var(--battle-mobile-player-radius)] [--battle-recoil-limit:var(--spacing-battle-recoil-limit)] before:absolute before:inset-x-0 before:bottom-0 before:h-2 xl:[--battle-above:var(--battle-desktop-above)] xl:[--battle-below:var(--battle-desktop-below)] xl:[--battle-opponent-radius:var(--battle-desktop-opponent-radius)] xl:[--battle-player-radius:var(--battle-desktop-player-radius)] forced-colors:before:hidden"
        style={battleStageStyle(playerPresentation, opponentPresentation)}
      >
        <BattleFighter
          beat={beat}
          displayName={copy.presentation.playerName}
          facing="right"
          onAnimationCompleted={onParticipantAnimationCompleted}
          opposingPresentation={opponentPresentation}
          participant="player"
          animalId={playerAnimal}
          allowAttention={!isReacting && beat === "idle"}
          pauseTransientOnBackground={pauseTransientOnBackground}
          phaseIndex={phaseIndex}
          presentation={playerPresentation}
          reactionSequence={reactionSequence}
          shouldReportCompletion={
            isReacting && pendingParticipants.includes("player")
          }
        />

        <BattleFighter
          beat={beat}
          displayName={opponentName}
          facing="left"
          onAnimationCompleted={onParticipantAnimationCompleted}
          opposingPresentation={playerPresentation}
          participant="opponent"
          {...(opponentAnimal && { animalId: opponentAnimal })}
          allowAttention={!isReacting && beat === "idle"}
          pauseTransientOnBackground={pauseTransientOnBackground}
          phaseIndex={phaseIndex}
          presentation={opponentPresentation}
          reactionSequence={reactionSequence}
          shouldReportCompletion={
            isReacting && pendingParticipants.includes("opponent")
          }
        />
      </div>
    </section>
  )
}
