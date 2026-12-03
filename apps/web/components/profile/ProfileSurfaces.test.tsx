import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import ProfileRecovery, {
  type ProfileRecoveryProps,
} from "@mapachess/application-ui/profile-recovery"
import loadCatalog from "@mapachess/localization/catalog"
import createInitialMapachessPlayerData, {
  MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
} from "@mapachess/profile/player-data"
import type { MapachessPortableBackup } from "@mapachess/profile/portable-backup"
import { STOCKFISH_18_WEB_WASM_ARTIFACT } from "@mapachess/stockfish/web-runtime-identity"
import RecoverableView from "@/components/presentation/RecoverableView"
import ArtCredits from "@/components/profile/ArtCredits"
import Introduction from "@/components/profile/Introduction"
import ProfileSettingsPanel from "@/components/profile/ProfileSettingsPanel"
import WebMapachessApplication from "@/components/profile/WebMapachessApplication"
import webRecoveryElements from "@/components/profile/WebRecoveryElements"
import medalArtworkSource from "@/lib/presentation/medalArtwork"

const playerData = createInitialMapachessPlayerData()
const recoveryProps = {
  copy: loadCatalog("en"),
  delivery: "download",
  elements: webRecoveryElements,
  files: { status: "idle", operation: null },
  commands: {
    readBackup: vi.fn(),
    cancelImport: vi.fn(),
    confirmImport: vi.fn(),
    retryLoad: vi.fn(),
    retrySave: vi.fn(),
    restoreLastKnownGood: vi.fn(),
    reset: vi.fn(),
    exportData: vi.fn(),
    exportUnreadable: vi.fn(),
  },
} satisfies Omit<ProfileRecoveryProps, "state">

const backup = Object.freeze({
  applicationVersion: "0.0.0",
  format: "mapachess-portable-backup",
  formatVersion: 1,
  gddRevision: "v2.1",
  integrity: Object.freeze({
    algorithm: "SHA-256" as const,
    payloadHash: "0".repeat(64),
  }),
  payload: playerData,
  saveSchemaVersion: MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
}) satisfies MapachessPortableBackup

describe("web player-data controls", () => {
  it("retains a render exception locally while keeping technical details out of recovery copy", () => {
    const error = new Error("Private render diagnostic")
    const view = new RecoverableView({
      title: "Try this screen again",
      description: "Your saved data is unchanged.",
      children: "Player content",
    })
    view.state = RecoverableView.getDerivedStateFromError(error)
    expect(view.state.failure?.cause).toBe(error)
    expect(view.state.failure?.message).toBe(error.message)
    const markup = renderToStaticMarkup(view.render())
    expect(markup).toContain("Try this screen again")
    expect(markup).toContain("Your saved data is unchanged.")
    expect(markup).not.toContain(error.message)
    expect(markup).not.toContain("Player content")
  })

  it.each(["en", "es-419"] as const)(
    "shows the %s chess premise only on confirmed first arrival and keeps the engine deferred",
    (locale) => {
      const pending = renderToStaticMarkup(
        createElement(WebMapachessApplication),
      )
      const confirmed = renderToStaticMarkup(
        createElement(Introduction, {
          locale,
          pending: false,
          blocked: false,
          onStart: vi.fn(),
        }),
      )
      const { heading, website } = loadCatalog(locale).introduction
      expect(pending).not.toContain(heading)
      expect(pending).not.toContain("Saving player data")
      expect(pending).not.toContain("Opening local storage")
      expect(confirmed).toContain(heading)
      expect(confirmed).toContain(website)
      for (const markup of [pending, confirmed]) {
        expect(markup).not.toContain(
          `href="/stockfish-runtime/${STOCKFISH_18_WEB_WASM_ARTIFACT.fileName}"`,
        )
        expect(markup).not.toMatch(/<link[^>]*rel="preload"[^>]*as="fetch"/)
        expect(markup).not.toContain("Loading Mapachess.")
      }
    },
  )

  it("keeps hint choices and closing available while a standalone preference saves", () => {
    const markup = renderToStaticMarkup(
      createElement(ProfileSettingsPanel, {
        locale: "en",
        onLocaleChanged: vi.fn(),
        inputBindings: playerData.settings.inputBindings,
        onInputBindingsSaved: vi.fn(),
        chessAppearance: playerData.settings.chessAppearance,
        presentationPreferencesDisabled: false,
        coachCollection: playerData.settings.coachCollection,
        moveReactionPlacement: playerData.settings.moveReactionPlacement,
        onMoveReactionPlacementChanged: vi.fn(),
        onCoachCollectionChanged: vi.fn(),
        onChessAppearanceChanged: vi.fn(),
        overlays: ["settings"],
        navigation: { open: vi.fn(), back: vi.fn(), close: vi.fn() },
        activityMessage: "Saving your hint preference…",
        hintChangesDisabled: false,
        autoHintMode: "no-auto-hints",
        ratings: playerData.ratings,
        ratedMatchCounts: playerData.ratedMatchCounts,
        importIssue: null,
        onAutoHintModeChanged: vi.fn(),
        onBackupRead: vi.fn(),
        onClose: vi.fn(),
        onExportPlayerData: vi.fn(),
        onEloResetConfirmed: vi.fn(),
      }),
    )
    const hintChoices = markup.match(
      /<input[^>]*type="radio"[^>]*value="(?:auto-move-hints|auto-piece-hints|no-auto-hints)"[^>]*>/g,
    )
    expect(hintChoices).toHaveLength(3)
    const hintFieldset = markup
      .match(/<fieldset\b[^>]*>[\s\S]*?<\/fieldset>/g)
      ?.find((fieldset) => fieldset.includes('value="auto-move-hints"'))
    expect(hintFieldset).toBeDefined()
    expect(hintFieldset).not.toMatch(/^<fieldset[^>]* disabled=""/)
    for (const choice of hintChoices ?? [])
      expect(choice).not.toContain(' disabled=""')
    const close = markup.match(
      /<button\b[^>]*aria-label="Close Settings"[^>]*>/,
    )?.[0]
    expect(close).toBeDefined()
    expect(close).not.toContain('disabled=""')
    expect(markup).toContain('class="sr-only" role="status"')
    expect(markup).toContain("Saving your hint preference…")
  })

  it("names every applicable corrupt-data recovery action", () => {
    const markup = renderToStaticMarkup(
      createElement(ProfileRecovery, {
        ...recoveryProps,
        state: { kind: "recovery", hasLastKnownGood: true, importIssue: null },
      }),
    )

    expect(markup).toContain("nothing has been reset")
    expect(markup).toContain("Try Again")
    expect(markup).toContain("Export Unreadable Data")
    expect(markup).toContain("Import Backup")
    expect(markup).toContain("Restore Last Known-Good Save")
    expect(markup).toContain("Review Full Local Reset")
  })

  it("credits both existing and prepared art with safe external source and license links", () => {
    const markup = renderToStaticMarkup(
      createElement(ArtCredits, {
        onClose: vi.fn(),
      }),
    )
    expect(markup).not.toContain("<details")
    for (const creator of [
      "SeethingSwarm",
      "CaptainSkolot",
      "AU_pixel",
      "Alexis Luengas",
      "Skoll",
      "ToffeeCraft",
      "Backterria",
      "OgreofWart",
      "GreyFox",
      "Kashir0",
    ])
      expect(markup).toContain(creator)
    expect(markup).toContain("CC0 1.0")
    expect(markup).toContain("Back to Settings")
    expect(markup).toContain('rel="noopener noreferrer"')
    expect(markup).toContain("opens in a new tab")
  })

  it("omits last-known-good recovery when no valid copy exists", () => {
    const markup = renderToStaticMarkup(
      createElement(ProfileRecovery, {
        ...recoveryProps,
        state: { kind: "recovery", hasLastKnownGood: false, importIssue: null },
      }),
    )

    expect(markup).not.toContain("Restore Last Known-Good Save")
  })

  it("offers all three automatic hint modes during play", () => {
    const markup = renderToStaticMarkup(
      createElement(ProfileSettingsPanel, {
        locale: "en",
        onLocaleChanged: vi.fn(),
        inputBindings: playerData.settings.inputBindings,
        onInputBindingsSaved: vi.fn(),
        chessAppearance: playerData.settings.chessAppearance,
        presentationPreferencesDisabled: false,
        coachCollection: playerData.settings.coachCollection,
        moveReactionPlacement: playerData.settings.moveReactionPlacement,
        onMoveReactionPlacementChanged: vi.fn(),
        onCoachCollectionChanged: vi.fn(),
        onChessAppearanceChanged: vi.fn(),
        overlays: ["settings"],
        navigation: { open: vi.fn(), back: vi.fn(), close: vi.fn() },
        activityMessage: null,
        autoHintMode: playerData.settings.autoHintMode,
        ratings: playerData.ratings,
        ratedMatchCounts: playerData.ratedMatchCounts,
        importIssue: null,
        onAutoHintModeChanged: vi.fn(),
        onBackupRead: vi.fn(),
        onClose: vi.fn(),
        onExportPlayerData: vi.fn(),
        onEloResetConfirmed: vi.fn(),
      }),
    )

    expect(markup).toContain("Auto Move Hints")
    expect(markup).toContain("Your game customization")
    expect(markup).not.toContain("Settings &amp; Player Data")
    for (const area of ["coach", "pieces", "board"])
      expect(markup).toContain(
        `aria-haspopup="dialog" aria-label="Change ${area}"`,
      )
    expect(markup).not.toContain("board preview")
    expect(markup).toContain("Auto Piece Hints")
    expect(markup).toContain("No Auto Hints")
    expect(markup).toContain("Bronze if you win after using Move Hints.")
    expect(markup).toContain(
      "Silver if you win with Piece Hints but no Move Hints.",
    )
    expect(markup).toContain("Gold if you win without using any hints.")
    for (const medal of ["bronze", "silver", "gold"] as const)
      expect(markup).toContain(
        `src="${medalArtworkSource(medal)}" alt="" aria-hidden="true"`,
      )
    expect(markup).toContain(
      "Changing this setting never erases earlier hint use.",
    )
    expect(markup).toContain(
      "Hint changes become your default and apply to the current match.",
    )
    for (const tier of ["Gold", "Silver", "Bronze"]) {
      expect(markup).toContain(`Standard Chess · Untimed · ${tier} · 100 Elo`)
      expect(markup).toContain(`Chess960 · Untimed · ${tier} · 100 Elo`)
      expect(markup).toContain(`Reset Standard Chess · Untimed · ${tier} Elo`)
      expect(markup).toContain(`Reset Chess960 · Untimed · ${tier} Elo`)
    }
    expect(markup).toContain("Export Player Data")
    expect(markup).toContain("review a backup before replacing local data")
    expect(markup).toContain("Credits")
  })

  it("previews replacement data and defaults focus to cancellation", () => {
    const markup = renderToStaticMarkup(
      createElement(ProfileRecovery, {
        ...recoveryProps,
        state: { kind: "import-preview", backup },
      }),
    )

    expect(markup).toContain("Nothing has been replaced.")
    expect(markup).toContain("Cancel Import")
    expect(markup).toContain('autofocus=""')
    expect(markup).toContain("Replace Local Player Data")
    expect(markup).toContain("Standard Chess Elo")
    expect(markup).toContain("Standard Chess Story completion")
    expect(markup).toContain("Chess960 Story completion")
    expect(markup).toContain("Overall Story completion")
  })

  it("keeps retry and export visible after a failed verified write", () => {
    const markup = renderToStaticMarkup(
      createElement(ProfileRecovery, {
        ...recoveryProps,
        state: {
          kind: "persistence-failure",
          failure: { type: "PROFILE.STORAGE_VERIFICATION_FAILED" },
          canExportData: true,
          canExportUnreadable: true,
          retrying: false,
        },
      }),
    )

    expect(markup).toContain("Local save error")
    expect(markup).toContain("Retry save")
    expect(markup).toContain("Export Pending Player Data")
    expect(markup).toContain("Export Unreadable Data")
  })
})
