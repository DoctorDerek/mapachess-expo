"use client"

import Chessboard, {
  type ChessboardProps,
} from "@mapachess/application-ui/chessboard"
import CHESS_BOARD_PALETTES from "@mapachess/match-presentation/chess-board-palettes"
import { useDisplayedChessAppearance } from "@/components/gameplay/ChessArtwork"
import webBoardElements from "@/components/gameplay/WebBoardElements"
import { useMapachessCopy } from "@/components/profile/MapachessLocaleProvider"

export type CanonicalChessboardProps = Omit<
  ChessboardProps,
  "copy" | "elements" | "palette" | "renderBoardHost"
>

export default function CanonicalChessboard({
  position,
  orientation,
  legalMoves,
  disabled,
  hints,
  showMoveHints,
  lastMove,
  onMove,
}: CanonicalChessboardProps) {
  const appearance = useDisplayedChessAppearance()
  return (
    <Chessboard
      position={position}
      orientation={orientation}
      legalMoves={legalMoves}
      disabled={disabled}
      hints={hints}
      showMoveHints={showMoveHints}
      lastMove={lastMove}
      onMove={onMove}
      palette={CHESS_BOARD_PALETTES[appearance.boardId]}
      copy={useMapachessCopy().board}
      elements={webBoardElements}
    />
  )
}
