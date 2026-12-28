"use client"

import { useSelector } from "@xstate/react"
import { useRef, type ReactNode } from "react"
import type { ActorRefFrom } from "xstate"
import matchMachine, {
  selectAutoHintMode,
} from "@mapachess/match/match-machine"
import profileMachine, {
  selectCanChangeAutoHintMode,
  selectCanChangePresentationPreferences,
  selectCurrentPlayerData,
  selectPendingPlayerData,
} from "@mapachess/profile/profile-machine"
import ChessAppearanceProvider, {
  ChessArtworkRecovery,
} from "@/components/gameplay/ChessArtwork"
import PortraitViewport from "@/components/gameplay/PortraitViewport"
import ProfileFrame from "@/components/profile/ProfileFrame"
import useWebMatchSession from "../../lib/gameplay/useWebMatchSession"
import useWebNavigationHistory from "../../lib/gameplay/useWebNavigationHistory"
import type { WebMatchSessionActor } from "../../lib/gameplay/webMatchSessionMachine"
import CoachCollectionContext from "../../lib/presentation/CoachCollectionContext"
import WebGame from "../gameplay/WebGame"
import { usePlayerInputScope } from "../input/PlayerInputProvider"
import MapachessButton from "../presentation/MapachessButton"
import MapachessDialog from "../presentation/MapachessDialog"
import RecoverableView from "../presentation/RecoverableView"
import { useMapachessCopy, useMapachessLocale } from "./MapachessLocaleProvider"
import ProfileCardJourney from "./ProfileCardJourney"
import ProfileSettingsPanel, {
  type ProfileSettingsPanelProps,
} from "./ProfileSettingsPanel"

export type ProfilePlayExperienceProps = Readonly<{
  profileActor: ActorRefFrom<typeof profileMachine>
  blocked: boolean
  settings: Required<
    Pick<
      ProfileSettingsPanelProps,
      | "activityMessage"
      | "exporting"
      | "importIssue"
      | "onBackupRead"
      | "onExportPlayerData"
      | "onEloResetConfirmed"
    >
  >
}>

function MatchSettings({
  actor,
  children,
}: Readonly<{
  actor: ActorRefFrom<typeof matchMachine>
  children: (mode: ProfileSettingsPanelProps["autoHintMode"]) => ReactNode
}>) {
  const autoHintMode = useSelector(actor, selectAutoHintMode)
  return children(autoHintMode)
}

function ReadyPlayExperience({
  profileActor,
  actor,
  blocked,
  settings,
}: ProfilePlayExperienceProps & Readonly<{ actor: WebMatchSessionActor }>) {
  const copy = useMapachessCopy()
  const messages = copy.interface.profilePlayExperience

  const snapshot = useSelector(actor, (current) => current)
  const profile = useSelector(profileActor, (current) => current)
  const locale = useMapachessLocale()
  const navigation = useWebNavigationHistory(actor)
  const settingsButton = useRef<HTMLButtonElement>(null)
  const gameSurface = useRef<HTMLDivElement>(null)
  usePlayerInputScope({
    root: gameSurface,
    enabled: !blocked,
    handle: (action) => {
      if (action !== "cancel") return false
      navigation.back()
      return true
    },
  })
  const settingsOpen =
    snapshot.context.overlays.includes("settings") && !blocked
  const personalOpen = snapshot.context.overlays.some(
    (overlay) => overlay === "dressing-room" || overlay === "profile-card",
  )
  const matchActor = snapshot.context.session?.actor ?? null
  const playerData = selectCurrentPlayerData(profile)
  if (playerData === null)
    throw new Error("Play requires accepted player data.")
  const preferences = (selectPendingPlayerData(profile) ?? playerData).settings
  const renderSettings = (
    autoHintMode: ProfileSettingsPanelProps["autoHintMode"],
  ) => (
    <ProfileSettingsPanel
      activityMessage={settings.activityMessage}
      exporting={settings.exporting}
      importIssue={settings.importIssue}
      onBackupRead={settings.onBackupRead}
      onExportPlayerData={settings.onExportPlayerData}
      onEloResetConfirmed={settings.onEloResetConfirmed}
      locale={locale}
      onLocaleChanged={(locale) =>
        profileActor.send({ type: "PROFILE.LOCALE_CHANGED", locale })
      }
      inputBindings={playerData.settings.inputBindings}
      onInputBindingsSaved={(bindings) =>
        profileActor.send({
          type: "PROFILE.INPUT_BINDINGS_SAVE_REQUESTED",
          bindings,
        })
      }
      chessAppearance={preferences.chessAppearance}
      presentationPreferencesDisabled={
        !selectCanChangePresentationPreferences(profile)
      }
      coachCollection={preferences.coachCollection}
      moveReactionPlacement={preferences.moveReactionPlacement}
      onMoveReactionPlacementChanged={(placement) =>
        profileActor.send({
          type: "PROFILE.MOVE_REACTION_PLACEMENT_CHANGED",
          placement,
        })
      }
      onCoachCollectionChanged={(coachCollection) =>
        profileActor.send({
          type: "PROFILE.COACH_COLLECTION_CHANGED",
          coachCollection,
        })
      }
      onChessAppearanceChanged={(change) =>
        profileActor.send({ type: "PROFILE.CHESS_APPEARANCE_CHANGED", change })
      }
      autoHintMode={autoHintMode}
      ratings={playerData.ratings}
      ratedMatchCounts={playerData.ratedMatchCounts}
      hintChangesDisabled={
        matchActor === null && !selectCanChangeAutoHintMode(profile)
      }
      onClose={navigation.back}
      overlays={snapshot.context.overlays}
      navigation={navigation}
      onAutoHintModeChanged={(mode) => {
        if (matchActor !== null)
          matchActor.send({
            type: "MATCH.AUTO_HINT_MODE_CHANGED",
            autoHintMode: mode,
          })
        else
          profileActor.send({
            type: "PROFILE.AUTO_HINT_MODE_CHANGED",
            autoHintMode: mode,
          })
      }}
    />
  )
  return (
    <PortraitViewport>
      <ChessAppearanceProvider
        appearance={preferences.chessAppearance}
        settingsOpen={settingsOpen}
      >
        <CoachCollectionContext value={preferences.coachCollection}>
          <ProfileCardJourney
            blocked={blocked}
            profileActor={profileActor}
            overlays={snapshot.context.overlays}
            navigation={navigation}
          />
          {settingsOpen ? (
            <MapachessDialog
              label={
                snapshot.context.overlays.at(-1) === "credits"
                  ? copy.shared.creditControls.title
                  : snapshot.context.overlays.at(-1) === "auto-hints-help"
                    ? copy.shared.settingsControls.autoHints
                    : copy.profile.settingsTitle
              }
              onClose={navigation.back}
              fixedContent
            >
              <RecoverableView
                fillHeight
                title={messages.settingsCouldNotBeDisplayed}
                description={messages.yourPlayerDataHasNotBeenReset}
                actions={
                  <MapachessButton onClick={navigation.back}>
                    {messages.closeSettings}
                  </MapachessButton>
                }
              >
                {matchActor === null ? (
                  renderSettings(preferences.autoHintMode)
                ) : (
                  <MatchSettings actor={matchActor}>
                    {renderSettings}
                  </MatchSettings>
                )}
              </RecoverableView>
            </MapachessDialog>
          ) : null}
          <div
            ref={gameSurface}
            inert={blocked || settingsOpen || personalOpen}
          >
            {settingsOpen ? null : <ChessArtworkRecovery />}
            <RecoverableView
              title={messages.thisScreenCouldNotBeDisplayed}
              onRecovery={() =>
                matchActor?.send({ type: "MATCH.CLOCK_PAUSE_REQUESTED" })
              }
              description={messages.yourPlayerDataIsStillHeldIn}
              actions={
                <MapachessButton
                  disabled={settings.exporting}
                  onClick={settings.onExportPlayerData}
                >
                  {messages.exportPlayerData}
                </MapachessButton>
              }
            >
              <WebGame
                actor={actor}
                navigation={navigation}
                profileActor={profileActor}
                onSettingsRequested={() => {
                  settingsButton.current?.focus({ preventScroll: true })
                  navigation.open("settings")
                }}
                settingsButtonRef={settingsButton}
                settingsOpen={settingsOpen}
              />
            </RecoverableView>
          </div>
        </CoachCollectionContext>
      </ChessAppearanceProvider>
    </PortraitViewport>
  )
}

export default function ProfilePlayExperience({
  profileActor,
  blocked,
  settings,
}: ProfilePlayExperienceProps) {
  const actor = useWebMatchSession(profileActor)
  return actor === null ? (
    <ProfileFrame />
  ) : (
    <ReadyPlayExperience
      profileActor={profileActor}
      blocked={blocked}
      settings={settings}
      actor={actor}
    />
  )
}
