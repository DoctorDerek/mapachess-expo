import Chessboard, {
  type ChessboardProps,
} from "@mapachess/application-ui/chessboard"
import type { ChessAppearanceSettings } from "@mapachess/profile/chess-appearance-settings"
import nativeBoardElements, {
  NativeBoardAppearance,
} from "@/components/gameplay/NativeBoardElements"
import { useNativeLocale } from "@/components/profile/NativeLocaleProvider"

export default function NativeChessboard({
  appearance,
  position,
  orientation,
  legalMoves,
  disabled,
  hints,
  showMoveHints,
  lastMove,
  onMove,
  renderBoardHost,
}: Omit<ChessboardProps, "copy" | "elements" | "palette"> &
  Readonly<{ appearance: ChessAppearanceSettings }>) {
  const { copy } = useNativeLocale()
  return (
    <NativeBoardAppearance appearance={appearance}>
      {(palette) => (
        <Chessboard
          position={position}
          orientation={orientation}
          legalMoves={legalMoves}
          disabled={disabled}
          hints={hints}
          showMoveHints={showMoveHints}
          lastMove={lastMove}
          onMove={onMove}
          renderBoardHost={renderBoardHost}
          palette={palette}
          copy={copy.board}
          elements={nativeBoardElements}
        />
      )}
    </NativeBoardAppearance>
  )
}
