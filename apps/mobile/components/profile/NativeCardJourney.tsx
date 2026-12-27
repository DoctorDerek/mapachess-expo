import cx from "classix"
import { useEffect, useRef, useState } from "react"
import { View } from "react-native"
import { createActor, type ActorRefFrom } from "xstate"
import type {
  MatchNavigationCommands,
  MatchNavigationOverlay,
} from "@mapachess/match/match-navigation"
import { TIME_CATEGORIES } from "@mapachess/match/time-control"
import {
  DRESSING_CATEGORIES,
  type DressingCategory,
} from "@mapachess/profile/dressing-room-choices"
import { MATCH_MEDALS } from "@mapachess/profile/match-medal"
import type { PlayerAppearance } from "@mapachess/profile/player-appearance"
import type { MapachessPlayerData } from "@mapachess/profile/player-data"
import profileCardEditorMachine, {
  isProfileCardEditorDirty,
} from "@mapachess/profile/profile-card-editor-machine"
import { selectCurrentPlayerData } from "@mapachess/profile/profile-machine"
import type { ProfileActor } from "@mapachess/profile/profile-runtime"
import useActorSnapshot from "@/lib/useActorSnapshot"
import NativeAnimal from "../presentation/NativeAnimal"
import NativeButton from "../presentation/NativeButton"
import NativeMedal from "../presentation/NativeMedal"
import NativePanel, {
  NativePanelSurface,
  NativeScrollPane,
} from "../presentation/NativePanel"
import NativeText from "../presentation/NativeText"
import NativeCardShare from "./NativeCardShare"
import NativeDressingChoices from "./NativeDressingChoices"
import { useNativeLocale } from "./NativeLocaleProvider"
import NativePlayerArtwork from "./NativePlayerArtwork"
import NativeProfileCard from "./NativeProfileCard"

function ReadyCardJourney({
  editor,
  actor,
  data,
  overlays,
  navigation,
}: Readonly<{
  editor: ActorRefFrom<typeof profileCardEditorMachine>
  actor: ProfileActor
  data: MapachessPlayerData
  overlays: readonly MatchNavigationOverlay[]
  navigation: MatchNavigationCommands
}>) {
  const { copy } = useNativeLocale()
  const snapshot = useActorSnapshot(editor)
  const profile = useActorSnapshot(actor)
  const [category, setCategory] = useState<DressingCategory | null>(null)
  const position = useRef<number | null>(null)
  const dressing = overlays.includes("dressing-room")
  const choosing = overlays.includes("dressing-category")
  const { draft, draftRatingContext } = snapshot.context
  const busy = snapshot.matches("saving") || !profile.matches("ready")
  const dirty = isProfileCardEditorDirty(snapshot.context)
  const failed = snapshot.matches("failed")
  const change = (appearance: PlayerAppearance): void =>
    editor.send({ type: "CARD.APPEARANCE_CHANGED", appearance })
  const cancel = (): void => {
    editor.send({ type: "CARD.DISCARD_REQUESTED" })
    navigation.close("dressing-room")
  }
  const leave = (): void => {
    if (busy) return
    if (dirty) editor.send({ type: "CARD.LEAVE_REQUESTED" })
    else cancel()
  }
  if (overlays.at(-1) === "profile-card")
    return (
      <NativeCardShare
        data={data}
        appearance={dressing ? draft : data.appearance}
        ratingContext={
          dressing ? draftRatingContext : data.settings.cardRatingContext
        }
        onBack={navigation.back}
      />
    )
  if (snapshot.matches("confirmingDiscard")) {
    const messages = copy.interface.profileCardJourney
    return (
      <NativePanel
        title={messages.keepYourAppearanceChanges}
        onBack={() => editor.send({ type: "CARD.RETURN_REQUESTED" })}
        actions={
          <>
            <View className="flex-row flex-wrap gap-2">
              <NativeButton
                variant="secondary"
                className="min-w-28 flex-1"
                onPress={() => editor.send({ type: "CARD.RETURN_REQUESTED" })}
              >
                {messages.keepEditing}
              </NativeButton>
              <NativeButton
                className="min-w-28 flex-1"
                onPress={() => editor.send({ type: "CARD.SAVE_REQUESTED" })}
              >
                {messages.saveAppearance}
              </NativeButton>
            </View>
            <NativeButton variant="destructive" onPress={cancel}>
              {messages.discardChanges}
            </NativeButton>
          </>
        }
      >
        <NativeProfileCard
          data={data}
          appearance={draft}
          ratingContext={draftRatingContext}
        />
      </NativePanel>
    )
  }
  const messages = copy.interface.profileDressingRoom
  const activeCategory = category ?? "Clothes"
  return (
    <NativePanelSurface onBack={choosing ? navigation.back : leave}>
      <View className="min-h-0 flex-1 xl:flex-row xl:gap-4">
        <View
          className={cx(
            "min-h-0 min-w-0 flex-1 xl:flex xl:w-2/5 xl:flex-none",
            choosing && "hidden",
          )}
        >
          <NativeScrollPane contentClassName="gap-3 p-4">
            <NativeText
              accessibilityRole="header"
              className="font-native text-2xl"
            >
              {copy.setup.customizeProfile}
            </NativeText>
            <NativeProfileCard
              data={data}
              appearance={draft}
              ratingContext={draftRatingContext}
            />
            <NativeText className="font-native">
              {copy.profile.cardRatings}
            </NativeText>
            <NativeText>{copy.profile.cardTimeCategory}</NativeText>
            <View className="flex-row flex-wrap gap-2">
              {TIME_CATEGORIES.map((value) => (
                <NativeButton
                  key={value}
                  variant="secondary"
                  className="min-w-28 flex-1 px-1"
                  disabled={busy}
                  accessibilityState={{
                    selected: value === draftRatingContext.category,
                  }}
                  onPress={() =>
                    editor.send({
                      type: "CARD.RATING_CONTEXT_CHANGED",
                      ratingContext: { ...draftRatingContext, category: value },
                    })
                  }
                >
                  {copy.gameplay.clock.category[value]}
                </NativeButton>
              ))}
            </View>
            <NativeText>{copy.profile.cardAssistance}</NativeText>
            <View className="flex-row flex-wrap gap-2">
              {MATCH_MEDALS.map((value) => (
                <NativeButton
                  key={value}
                  variant="secondary"
                  className="min-w-24 flex-1"
                  disabled={busy}
                  accessibilityState={{
                    selected: value === draftRatingContext.assistance,
                  }}
                  onPress={() =>
                    editor.send({
                      type: "CARD.RATING_CONTEXT_CHANGED",
                      ratingContext: {
                        ...draftRatingContext,
                        assistance: value,
                      },
                    })
                  }
                >
                  <NativeMedal medal={value} />
                  <NativeText>{copy.shared.story.medals[value]}</NativeText>
                </NativeButton>
              ))}
            </View>
            <View className="flex-row flex-wrap gap-2">
              {DRESSING_CATEGORIES.map((value) => (
                <NativeButton
                  key={value}
                  characterInput
                  className={cx(
                    "grow basis-32 flex-row flex-wrap gap-1 px-1 py-1 xl:basis-36",
                    value === activeCategory && "bg-mapachito-blue-ink",
                  )}
                  variant="secondary"
                  disabled={busy}
                  focusRequested={!choosing && category === value}
                  accessibilityState={{ selected: value === activeCategory }}
                  onPress={() => {
                    if (value !== category) position.current = null
                    setCategory(value)
                    if (!choosing) navigation.open("dressing-category")
                  }}
                >
                  <View className="size-12 xl:hidden">
                    {value === "Animal" ? (
                      <NativeAnimal animal={draft.animal} />
                    ) : (
                      <NativePlayerArtwork appearance={draft} animal={false} />
                    )}
                  </View>
                  <NativeText className="font-native text-center">
                    {copy.profile.dressing.categories[value]}
                  </NativeText>
                </NativeButton>
              ))}
            </View>
          </NativeScrollPane>
        </View>
        <View
          className={cx(
            "min-h-0 w-full max-w-xl min-w-0 flex-1 gap-1 self-center px-2 pt-2 xl:flex xl:max-w-full xl:gap-3 xl:self-stretch xl:pt-4",
            !choosing && "hidden",
          )}
        >
          <NativeDressingChoices
            key={choosing ? activeCategory : "overview"}
            category={activeCategory}
            draft={draft}
            disabled={busy}
            storyProgress={data.storyProgress}
            position={position}
            onChange={change}
          />
        </View>
      </View>
      <View className="w-full max-w-xl shrink-0 gap-2 self-center px-3 pt-1 pb-2 xl:w-3/5 xl:max-w-full xl:self-end">
        {choosing ? (
          <NativeButton
            variant="secondary"
            className="px-2 py-1 xl:hidden"
            textClassName="text-sm leading-tight"
            disabled={busy}
            onPress={navigation.back}
          >
            {messages.backToCategories}
          </NativeButton>
        ) : null}
        {failed ? (
          <NativeText accessibilityRole="alert">
            {messages.appearanceCouldNotBeSavedLocallyYour}
          </NativeText>
        ) : null}
        <View className="flex-row gap-2">
          <NativeButton
            className="bg-mapachito-charcoal shadow-mapachito-violet flex-1 px-1 py-1"
            textClassName="text-base leading-tight"
            disabled={busy}
            onPress={cancel}
          >
            {messages.cancel}
          </NativeButton>
          <NativeButton
            className="bg-mapachito-blue-ink shadow-mapachito-deep-cyan flex-1 px-1 py-1"
            textClassName="text-base leading-tight"
            accessibilityLabel={messages.shareProfileCard}
            disabled={busy}
            onPress={() => navigation.open("profile-card")}
          >
            {messages.share}
          </NativeButton>
          <NativeButton
            variant="secondary"
            className="shadow-mapachito-raspberry flex-1 px-1 py-1"
            textClassName="text-base leading-tight"
            disabled={!failed && (busy || !dirty)}
            accessibilityLabel={
              failed ? copy.interface.webGame.retry : messages.saveAppearance
            }
            onPress={() => {
              if (failed) {
                editor.send({ type: "CARD.RETRY_REQUESTED" })
                actor.send({ type: "PROFILE.PERSISTENCE_RETRY_REQUESTED" })
              } else editor.send({ type: "CARD.SAVE_REQUESTED" })
            }}
          >
            {failed
              ? messages.retrySave
              : busy
                ? copy.profile.dressing.saving
                : messages.save}
          </NativeButton>
        </View>
      </View>
    </NativePanelSurface>
  )
}

export default function NativeCardJourney({
  actor,
  data,
  overlays,
  navigation,
}: Readonly<{
  actor: ProfileActor
  data: MapachessPlayerData
  overlays: readonly MatchNavigationOverlay[]
  navigation: MatchNavigationCommands
}>) {
  const [editor, setEditor] = useState<ActorRefFrom<
    typeof profileCardEditorMachine
  > | null>(null)
  useEffect(() => {
    const opened = createActor(profileCardEditorMachine, {
      input: {
        appearance: data.appearance,
        ratingContext: data.settings.cardRatingContext,
        save: (appearance, cardRatingContext) =>
          actor.send({
            type: "PROFILE.APPEARANCE_SAVE_REQUESTED",
            appearance,
            cardRatingContext,
          }),
      },
    }).start()
    const subscription = actor.subscribe((snapshot) => {
      const accepted = selectCurrentPlayerData(snapshot)
      if (accepted !== null)
        opened.send({
          type: "CARD.PROFILE_ACCEPTED",
          appearance: accepted.appearance,
          ratingContext: accepted.settings.cardRatingContext,
        })
      if (snapshot.matches("persistenceFailure"))
        opened.send({ type: "CARD.SAVE_FAILED" })
    })
    setEditor(opened)
    return () => {
      subscription.unsubscribe()
      opened.stop()
    }
  }, [actor])
  return editor === null ? null : (
    <ReadyCardJourney
      editor={editor}
      actor={actor}
      data={data}
      overlays={overlays}
      navigation={navigation}
    />
  )
}
