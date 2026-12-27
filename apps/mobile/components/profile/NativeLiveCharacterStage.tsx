import { useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { Image, View } from "react-native"
import useCharacterExpression, {
  type CharacterPose,
} from "@mapachess/application-ui/use-character-expression"
import {
  characterStepPlacement,
  PROFILE_CHARACTER_MIN_TARGET_SIZE,
  profileCharacterTargets,
  type CharacterBox,
  type ProfileCharacter,
} from "@mapachess/profile/character-expression"
import { heroWeaponDefinition } from "@mapachess/profile/hero-catalog"
import NativeCharacterControl from "@/components/presentation/NativeCharacterControl"
import nativeCharacterOwner from "@/components/presentation/NativeCharacterOwner"
import NativeCharacterFrame from "@/components/profile/NativeCharacterFrame"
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
  await Image.getSize(uri)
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
export default function NativeLiveCharacterStage({
  input,
  fullCard,
  enabled,
  children,
  activity,
}: Props & { activity?: Activity | undefined }) {
  return activity ? (
    <Stage
      input={input}
      fullCard={fullCard}
      enabled={enabled}
      activity={activity}
    >
      {children}
    </Stage>
  ) : (
    <Standalone input={input} fullCard={fullCard} enabled={enabled}>
      {children}
    </Standalone>
  )
}
function Standalone({ input, fullCard, enabled, children }: Props) {
  const activity = useNativePresentationActivity()
  return (
    <Stage
      input={input}
      fullCard={fullCard}
      enabled={enabled}
      activity={activity}
    >
      {children}
    </Stage>
  )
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
  const activeHero = enabled ? hero.pose : null
  const swing =
    activeHero &&
    characterStepPlacement(
      activeHero.step,
      layout.hero,
      heroWeaponDefinition(input.appearance.weapon).bounds.width,
    )
  const position = (box: CharacterBox) => {
    const width = Math.min(
      size.width,
      Math.max(PROFILE_CHARACTER_MIN_TARGET_SIZE, box.width * scale),
    )
    const height = Math.min(
      size.height,
      Math.max(PROFILE_CHARACTER_MIN_TARGET_SIZE, box.height * scale),
    )
    const centerX =
      (size.width - layout.width * scale) / 2 + (box.x + box.width / 2) * scale
    const centerY =
      (size.height - layout.height * scale) / 2 +
      (box.y + box.height / 2) * scale
    return {
      x: Math.max(0, Math.min(size.width - width, centerX - width / 2)),
      y: Math.max(0, Math.min(size.height - height, centerY - height / 2)),
      width,
      height,
    }
  }
  const heroTarget = position(layout.hero)
  const animalTarget = layout.animal && position(layout.animal)
  if (
    !fullCard &&
    animalTarget &&
    size.width >= PROFILE_CHARACTER_MIN_TARGET_SIZE * 2 &&
    heroTarget.x + heroTarget.width > animalTarget.x
  ) {
    const boundary = Math.max(
      PROFILE_CHARACTER_MIN_TARGET_SIZE,
      Math.min(
        size.width - PROFILE_CHARACTER_MIN_TARGET_SIZE,
        (heroTarget.x + heroTarget.width + animalTarget.x) / 2,
      ),
    )
    heroTarget.width = Math.min(heroTarget.width, boundary)
    heroTarget.x = boundary - heroTarget.width
    animalTarget.width = Math.min(animalTarget.width, size.width - boundary)
    animalTarget.x = boundary
  }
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
      {swing && activeHero && scale > 0 && (
        <View
          pointerEvents="none"
          className="absolute"
          style={{
            left: (size.width - layout.width * scale) / 2 + swing.x * scale,
            top: (size.height - layout.height * scale) / 2 + swing.y * scale,
            width: swing.width * scale,
            height: swing.height * scale,
          }}
        >
          <NativeCharacterFrame pose={activeHero} />
        </View>
      )}
      {enabled && owner === undefined && scale > 0 && (
        <>
          <Target
            label="Heroes99"
            box={heroTarget}
            request={hero.request}
            reduced={reducedMotion}
          />
          {animalTarget && (
            <Target
              label={copy.animals.opponent(input.appearance.animal)}
              box={animalTarget}
              request={animal.request}
              reduced={reducedMotion}
            />
          )}
        </>
      )}
    </View>
  )
}
