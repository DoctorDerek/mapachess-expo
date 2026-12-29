"use client"

import { createPortal } from "react-dom"
import { battleStageStyle } from "../../lib/presentation/battleSpriteFrames"
import useBattleStageHost from "../../lib/presentation/useBattleStageHost"
import resolveWebOpponentPresentation from "../../lib/presentation/webOpponentPresentation"
import ReactiveBattleStage, {
  type ReactiveBattleStageProps,
} from "./ReactiveBattleStage"

export default function BattleStageSurface({
  celebrationSlot,
  opponentAnimal,
  playerAnimal,
  opponentName,
  opponentPresentation,
  onParticipantAnimationCompleted,
  presentationSnapshot,
}: Omit<ReactiveBattleStageProps, "pauseTransientOnBackground"> &
  Readonly<{
    celebrationSlot: HTMLElement | null
  }>) {
  const { gameplaySlotRef, host } = useBattleStageHost(celebrationSlot)

  return (
    <>
      <div
        className="min-h-[calc(max(var(--battle-lane),var(--battle-above)+var(--battle-below))+--spacing(2))] w-full [--battle-above:var(--battle-mobile-above)] [--battle-below:var(--battle-mobile-below)] [--battle-fallback-size:var(--spacing-battle-fallback)] [--battle-lane:--spacing(16)] xl:[--battle-above:var(--battle-desktop-above)] xl:[--battle-below:var(--battle-desktop-below)] xl:[--battle-lane:--spacing(24)]"
        ref={gameplaySlotRef}
        style={battleStageStyle(
          resolveWebOpponentPresentation(playerAnimal ?? "raccoon-stockfish"),
          opponentPresentation,
        )}
      />
      {host === null
        ? null
        : createPortal(
            <ReactiveBattleStage
              opponentAnimal={opponentAnimal}
              playerAnimal={playerAnimal}
              opponentName={opponentName}
              opponentPresentation={opponentPresentation}
              onParticipantAnimationCompleted={onParticipantAnimationCompleted}
              presentationSnapshot={presentationSnapshot}
              pauseTransientOnBackground={celebrationSlot !== null}
            />,
            host,
          )}
    </>
  )
}
