import { useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { Image, View } from "react-native"
import useCharacterExpression, {
  type CharacterPose,
} from "@mapachess/application-ui/use-character-expression"
import {
  profileCharacterTargets,
  type CharacterBox,
  type ProfileCharacter,
} from "@mapachess/profile/character-expression"
import NativeCharacterControl from "@/components/presentation/NativeCharacterControl"
import nativeCharacterOwner from "@/components/presentation/NativeCharacterOwner"
import { useNativeLocale } from "@/components/profile/NativeLocaleProvider"
import assets from "@/lib/presentation/nativeAssetManifest"
import useNativePresentationActivity from "@/lib/presentation/useNativePresentationActivity"

export type NativeCharacterPoses = Partial<
  Record<ProfileCharacter, CharacterPose<string> | null>
>
type StageInput = Parameters<typeof profileCharacterTargets>[0]
export async function prepareNativeCharacter(source: string) {
  const moduleId = assets.images[source]
  const uri = moduleId !== undefined && Image.resolveAssetSource(moduleId)?.uri
  if (!uri) throw new Error("Character frame is unavailable.")
  await new Promise<void>((resolve, reject) =>
    Image.getSize(uri, () => resolve(), reject),
  )
  return source
}
function Target({
  box,
  label,
  request,
  reduced,
}: {
  box: CharacterBox
  label: string
  request: () => void
  reduced: boolean
}) {
  return (
    <NativeCharacterControl
      label={label}
      request={request}
      reducedMotion={reduced}
      className="absolute"
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
    />
  )
}
type Activity = ReturnType<typeof useNativePresentationActivity>
type Props = {
  input: StageInput
  fullCard?: boolean
  enabled?: boolean
  children: (poses: NativeCharacterPoses) => ReactNode
}
export default function NativeLiveCharacterStage(
  props: Props & { activity?: Activity | undefined },
) {
  return props.activity ? (
    <Stage {...props} activity={props.activity} />
  ) : (
    <Standalone {...props} />
  )
}
function Standalone(props: Props) {
  const activity = useNativePresentationActivity()
  return <Stage {...props} activity={activity} />
}
function Stage({
  input,
  fullCard = false,
  enabled = true,
  children,
  activity: { active, reducedMotion },
}: Props & { activity: Activity }) {
  const { copy } = useNativeLocale()
  const owner = useContext(nativeCharacterOwner)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const layout = profileCharacterTargets(input, fullCard)
  const hero = useCharacterExpression(
    input.appearance,
    "hero",
    active && enabled && !reducedMotion,
    prepareNativeCharacter,
  )
  const animal = useCharacterExpression(
    input.appearance,
    "animal",
    active && enabled && input.content.animal && !reducedMotion,
    prepareNativeCharacter,
  )
  const previous = useRef(owner)
  useEffect(() => {
    if (owner !== previous.current) {
      previous.current = owner
      hero.request()
    }
  }, [owner, hero.request])
  const scale = Math.min(size.width / layout.width, size.height / layout.height)
  const position = (box: CharacterBox) => ({
    x: (size.width - layout.width * scale) / 2 + box.x * scale,
    y: (size.height - layout.height * scale) / 2 + box.y * scale,
    width: box.width * scale,
    height: box.height * scale,
  })
  return (
    <View
      className="relative size-full"
      pointerEvents="box-none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout
        setSize((previous) =>
          previous.width === width && previous.height === height
            ? previous
            : { width, height },
        )
      }}
    >
      {children(enabled ? { hero: hero.pose, animal: animal.pose } : {})}
      {enabled && owner === undefined && scale > 0 && (
        <>
          <Target
            label="Heroes99"
            box={position(layout.hero)}
            request={hero.request}
            reduced={reducedMotion}
          />
          {layout.animal && (
            <Target
              label={copy.animals.opponent(input.appearance.animal)}
              box={position(layout.animal)}
              request={animal.request}
              reduced={reducedMotion}
            />
          )}
        </>
      )}
    </View>
  )
}
