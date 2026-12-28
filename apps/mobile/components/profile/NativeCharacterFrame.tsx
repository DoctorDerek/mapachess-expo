import Svg from "react-native-svg"
import type { CharacterPose } from "@mapachess/application-ui/use-character-expression"
import type { CharacterBox } from "@mapachess/profile/character-expression"
import NativeSpriteImage from "@/components/presentation/NativeSpriteImage"

export default function NativeCharacterFrame({
  pose,
  placement,
}: {
  pose: CharacterPose<string>
  placement?: CharacterBox
}) {
  const { step, frame, assets } = pose
  const source = step.source
  return (
    <Svg
      x={placement?.x}
      y={placement?.y}
      width={placement?.width ?? "100%"}
      height={placement?.height ?? "100%"}
      viewBox={`${source.x} ${source.y} ${source.width} ${source.height}`}
    >
      {assets.map((sourceId) => (
        <NativeSpriteImage
          key={sourceId}
          sourceId={sourceId}
          frame={frame}
          frameWidth={step.frameWidth}
          frameHeight={step.frameHeight}
          frameCount={step.sheetFrames}
        />
      ))}
    </Svg>
  )
}
