import { useEffect, useRef, type ReactNode } from "react"
import MatchSetup from "@mapachess/application-ui/match-setup"
import type { SetupEditor, SetupSource } from "@mapachess/gameplay/match-setup"
import type { AutoHintMode } from "@mapachess/match/auto-hint-mode"
import type { MatchSetup as MatchSetupRequest } from "@mapachess/match/match-setup"
import type { StockfishOpponentId } from "@mapachess/match/stockfish-opponent"
import webSetupElements, {
  WebSetupInput,
} from "@/components/gameplay/WebSetupElements"
import { useMapachessCopy } from "@/components/profile/MapachessLocaleProvider"
import { generateWebChess960Position } from "@/lib/gameplay/webOpponent"

export type WebMatchSetupProps = SetupSource &
  Readonly<{
    header?: ReactNode
    disabled: boolean
    opening?: boolean
    onPlayerAnimalChanged?: (animal: StockfishOpponentId) => void
    onAutoHintModeChanged: (mode: AutoHintMode) => void
    onBack: () => void
    onStart: (setup: MatchSetupRequest) => void
    setup: MatchSetupRequest
    visible: boolean
    editing: SetupEditor | null
    editorVisible?: boolean
    onEditorOpened: (editor: SetupEditor) => void
    onEditorClosed: () => void
  }>
export default function WebMatchSetup({
  setup,
  storyProgress,
  challengeHistory,
  autoHintMode,
  playerAppearance,
  ratings,
  header,
  disabled,
  opening,
  onPlayerAnimalChanged,
  onAutoHintModeChanged,
  onBack,
  onStart,
  visible,
  editing,
  editorVisible,
  onEditorClosed,
  onEditorOpened,
}: WebMatchSetupProps) {
  const difficultyInput = useRef<HTMLInputElement>(null)
  const editorTrigger = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!visible) {
      editorTrigger.current = null
      return
    }
    if (editing !== null || disabled || opening) return
    editorTrigger.current?.focus({ preventScroll: true })
    editorTrigger.current = null
  }, [disabled, editing, opening, visible])
  return (
    <WebSetupInput
      exactInput={difficultyInput}
      playerAnimal={
        setup.mode === "story" ? playerAppearance?.animal : "raccoon-stockfish"
      }
    >
      <MatchSetup
        storyProgress={storyProgress}
        challengeHistory={challengeHistory}
        autoHintMode={autoHintMode}
        playerAppearance={playerAppearance}
        ratings={ratings}
        header={header}
        disabled={disabled}
        opening={opening}
        onPlayerAnimalChanged={onPlayerAnimalChanged}
        onAutoHintModeChanged={onAutoHintModeChanged}
        onBack={onBack}
        onStart={onStart}
        visible={visible}
        editing={editing}
        editorVisible={editorVisible}
        onEditorClosed={onEditorClosed}
        initial={setup}
        copy={useMapachessCopy()}
        elements={webSetupElements}
        generatePosition={() => generateWebChess960Position(globalThis.crypto)}
        focusDifficulty={() => difficultyInput.current?.focus()}
        onEditorOpened={(editor) => {
          editorTrigger.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null
          onEditorOpened(editor)
        }}
      />
    </WebSetupInput>
  )
}
