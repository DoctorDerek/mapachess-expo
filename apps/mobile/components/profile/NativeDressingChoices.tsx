import cx from "classix"
import { useRef, type RefObject } from "react"
import { View } from "react-native"
import SetupAnimalChoices from "@mapachess/application-ui/setup-animal-choices"
import dressingRoomChoices, {
  type DressingCategory,
  type DressingChoice,
} from "@mapachess/profile/dressing-room-choices"
import type { PlayerAppearance } from "@mapachess/profile/player-appearance"
import type { StoryProgress } from "@mapachess/profile/story-progress"
import nativeSetupElements, {
  SelectedSetupChoice,
} from "../gameplay/NativeSetupElements"
import NativeButton from "../presentation/NativeButton"
import { NativeScrollPane } from "../presentation/NativePanel"
import NativeText from "../presentation/NativeText"
import { useNativeLocale } from "./NativeLocaleProvider"
import NativePlayerArtwork from "./NativePlayerArtwork"

export default function NativeDressingChoices({
  category,
  draft,
  disabled,
  storyProgress,
  position,
  onChange,
}: Readonly<{
  category: DressingCategory
  draft: PlayerAppearance
  disabled: boolean
  storyProgress: StoryProgress
  position: RefObject<number | null>
  onChange: (appearance: PlayerAppearance) => void
}>) {
  const { copy } = useNativeLocale()
  const equipped = useRef<View>(null)
  const dressing = copy.profile.dressing
  const { colors, styles } = dressingRoomChoices(category, draft, dressing)
  const animal = category === "Animal"
  const choice = (entry: DressingChoice, swatch: boolean) => (
    <NativeButton
      key={entry.label}
      characterInput
      accessibilityLabel={entry.label}
      accessibilityState={{ selected: entry.selected }}
      disabled={disabled}
      className={cx(
        "bg-mapachito-surface rounded-lg border-2",
        entry.selected
          ? "border-profile-card-cyan"
          : "border-mapachito-surface",
        swatch
          ? "h-12 max-w-14 grow basis-12 px-0 py-0 xl:max-w-full"
          : "grow px-1 py-1",
      )}
      onPress={() => onChange(entry.appearance)}
    >
      <View className={cx("w-full", swatch ? "flex-1" : "h-14 xl:h-20")}>
        <NativePlayerArtwork appearance={entry.appearance} animal={false} />
      </View>
      {swatch ? (
        entry.selected ? (
          <NativeText className="bg-mapachito-charcoal font-native absolute right-0 bottom-0 rounded text-xs leading-none">
            ✓
          </NativeText>
        ) : null
      ) : (
        <NativeText className="font-native text-center text-sm leading-tight xl:text-base">
          {entry.label}
        </NativeText>
      )}
    </NativeButton>
  )
  return (
    <>
      <NativeText
        accessibilityRole="header"
        className="font-native leading-tight"
      >
        {dressing.categories[category]}
      </NativeText>
      <View
        className={cx(
          "min-h-30 flex-row gap-1 xl:min-h-0",
          animal ? "flex-1" : "shrink-0",
          colors.length === 0 && "xl:hidden",
        )}
      >
        <View className="bg-profile-card-cyan min-w-24 flex-1 rounded-lg xl:hidden">
          <NativePlayerArtwork appearance={draft} />
        </View>
        {colors.length > 0 ? (
          <View className="max-w-56 flex-3 justify-center gap-1 xl:w-full xl:max-w-full xl:flex-none xl:flex-row xl:items-center xl:gap-2">
            <NativeText className="font-native text-sm leading-tight xl:text-base">
              {copy.interface.profileDressingRoom.color}
            </NativeText>
            <View className="flex-row flex-wrap justify-center gap-1 xl:flex-1 xl:gap-2">
              {colors.map((entry) => choice(entry, true))}
            </View>
          </View>
        ) : null}
      </View>
      <View className={animal ? "min-h-0 flex-3 xl:flex-1" : "min-h-0 flex-1"}>
        <NativeScrollPane
          contentClassName="py-1"
          initialChoice={{ target: equipped, offset: position }}
        >
          {animal ? (
            <SelectedSetupChoice value={equipped}>
              <SetupAnimalChoices
                copy={copy}
                elements={nativeSetupElements}
                presentation="dialog"
                disabled={disabled}
                onSelected={(animal) => onChange({ ...draft, animal })}
                selectedId={draft.animal}
                storyProgress={storyProgress}
              />
            </SelectedSetupChoice>
          ) : (
            <View className="flex-row flex-wrap justify-center">
              {styles.map((entry) => (
                <View
                  key={entry.label}
                  ref={entry.selected ? equipped : undefined}
                  className="w-1/3 max-w-32 p-1 xl:grow xl:basis-24"
                >
                  {choice(entry, false)}
                </View>
              ))}
            </View>
          )}
        </NativeScrollPane>
      </View>
    </>
  )
}
