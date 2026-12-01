import { CANDIDATE_LOCALES } from "@mapachess/localization/locale"
import {
  COACH_COLLECTION_IDS,
  DEFAULT_COACH_COLLECTION,
} from "@mapachess/match-presentation/coach-portrait"
import {
  AUTO_HINT_MODES,
  autoHintModeFromLegacyEnabled,
} from "@mapachess/match/auto-hint-mode"
import parseChallengeSetup, {
  DEFAULT_CHALLENGE_SETUP,
  parseChallengePositionSetup,
} from "@mapachess/match/challenge-setup"
import reconstructDurableMatch from "@mapachess/match/durable-match-reconstruction"
import { conclusionMatchesRetainedBranch } from "@mapachess/match/match-conclusion"
import { MATCH_VARIANTS } from "@mapachess/match/match-variant"
import {
  DEFAULT_PLAYER_INPUT_BINDINGS,
  parsePlayerInputBindings,
  PLAYER_INPUT_ACTIONS,
} from "@mapachess/match/player-input"
import { TIME_CATEGORIES, timeCategory } from "@mapachess/match/time-control"
import { createInitialChallengeHistory } from "./challengeHistory.js"
import decodeChallengeHistory, {
  canonicalChallengeHistory,
} from "./challengeHistoryCodec.js"
import decodeChessAppearance, {
  DEFAULT_CHESS_APPEARANCE,
} from "./chessAppearanceSettings.js"
import {
  failData,
  PlayerDataDecodeProblem,
  requireBoolean,
  requireEnumValue,
  requireExactKeys,
  requireObject,
  requirePlayerElo,
  requireSafeRevision,
  type JsonObject,
  type PlayerDataDecodeIssue,
} from "./decodePrimitives.js"
import {
  canonicalActiveMatch,
  canonicalLegacyActiveMatch,
  decodeDurableMatch,
} from "./durableMatchCodec.js"
import {
  COMPLETED_MATCH_XP,
  completedMatchXpAward,
  GLOBAL_XP_QUANTUM,
  LEVEL_ACHIEVEMENTS,
  levelAchievementsCrossed,
  levelFromTotalXp,
  STRONGER_CALIBRATED_WIN_BONUS_XP,
  type LevelAchievementId,
} from "./globalXp.js"
import { MATCH_MEDALS } from "./matchMedal.js"
import {
  decodeLegacyEquipmentAppearance,
  decodeLegacyPlayerAppearance,
  decodePlayerAppearance,
  DEFAULT_PLAYER_APPEARANCE,
  legacyEquipmentAppearance,
  legacyPlayerAppearance,
  migrateLabeledWeapon,
} from "./playerAppearance.js"
import {
  acceptedRewardMatchesEnding,
  ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION,
  BEAR_ROSTER_PLAYER_DATA_SCHEMA_VERSION,
  CHALLENGE_SETUP_PLAYER_DATA_SCHEMA_VERSION,
  CHESS_APPEARANCE_PLAYER_DATA_SCHEMA_VERSION,
  COACH_COLLECTION_PLAYER_DATA_SCHEMA_VERSION,
  createInitialPlayerEloRatings,
  createInitialRatedMatchCounts,
  FIRST_ARRIVAL_PLAYER_DATA_SCHEMA_VERSION,
  GLOBAL_XP_PLAYER_DATA_SCHEMA_VERSION,
  HERO_EQUIPMENT_PLAYER_DATA_SCHEMA_VERSION,
  INDEPENDENT_CHALLENGE_PLAYER_DATA_SCHEMA_VERSION,
  INPUT_BINDINGS_PLAYER_DATA_SCHEMA_VERSION,
  LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION,
  LEGACY_MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
  LEGACY_PLAYER_ELO_RATING_IDS,
  MAPACHESS_PLAYER_DATA_SCHEMA,
  MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
  MOVE_REACTION_PLACEMENT_PLAYER_DATA_SCHEMA_VERSION,
  PLAYER_APPEARANCE_DATA_SCHEMA_VERSION,
  REVERSIBLE_RESULT_PLAYER_DATA_SCHEMA_VERSION,
  SQUIRREL_TIGER_PLAYER_DATA_SCHEMA_VERSION,
  STORY_PROGRESS_PLAYER_DATA_SCHEMA_VERSION,
  THREE_HINT_MODES_PLAYER_DATA_SCHEMA_VERSION,
  TIMED_CHESS_PLAYER_DATA_SCHEMA_VERSION,
  TWO_VARIANT_PLAYER_DATA_SCHEMA_VERSION,
  type AcceptedMatchReward,
  type LegacyPlayerEloRatings,
  type MapachessPlayerData,
  type MapachessPlayerDataV1,
  type MapachessPlayerDataV6,
  type MapachessPlayerDataV7,
} from "./playerData.js"
import {
  DEFAULT_MOVE_REACTION_PLACEMENT,
  MOVE_REACTION_PLACEMENTS,
} from "./presentationPreferences.js"
import {
  decodeCardRatingContext,
  decodeRatingValues,
  decodeSourceRatingValues,
  previousRatingId,
  retirePreviousRatingContribution,
  sourceRatingIds,
  type SourceRatingValues,
} from "./ratingBalancesCodec.js"
import { DEFAULT_CARD_RATING_CONTEXT, playerRatingId } from "./ratingContext.js"
import decodeResultContribution from "./resultContributionCodec.js"
import applyStoryMatchResult, {
  createInitialStoryProgress,
} from "./storyProgress.js"
import decodeStoryProgress, {
  canonicalStoryProgress,
  requireRecordedStoryResult,
  retainPreBearStoryAccess,
} from "./storyProgressCodec.js"

export type { PlayerDataDecodeIssue } from "./decodePrimitives.js"

export type PlayerDataDecodeResult =
  | Readonly<{ data: MapachessPlayerData; ok: true }>
  | Readonly<{ issue: PlayerDataDecodeIssue; ok: false }>

export type PlayerDataSource = Readonly<{
  canonical: string
  schemaVersion:
    | typeof LEGACY_MAPACHESS_PLAYER_DATA_SCHEMA_VERSION
    | typeof THREE_HINT_MODES_PLAYER_DATA_SCHEMA_VERSION
    | typeof CHALLENGE_SETUP_PLAYER_DATA_SCHEMA_VERSION
    | typeof STORY_PROGRESS_PLAYER_DATA_SCHEMA_VERSION
    | typeof INDEPENDENT_CHALLENGE_PLAYER_DATA_SCHEMA_VERSION
    | typeof LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION
    | typeof TWO_VARIANT_PLAYER_DATA_SCHEMA_VERSION
    | typeof GLOBAL_XP_PLAYER_DATA_SCHEMA_VERSION
    | typeof REVERSIBLE_RESULT_PLAYER_DATA_SCHEMA_VERSION
    | typeof PLAYER_APPEARANCE_DATA_SCHEMA_VERSION
    | typeof HERO_EQUIPMENT_PLAYER_DATA_SCHEMA_VERSION
    | typeof CHESS_APPEARANCE_PLAYER_DATA_SCHEMA_VERSION
    | typeof COACH_COLLECTION_PLAYER_DATA_SCHEMA_VERSION
    | typeof INPUT_BINDINGS_PLAYER_DATA_SCHEMA_VERSION
    | typeof FIRST_ARRIVAL_PLAYER_DATA_SCHEMA_VERSION
    | typeof TIMED_CHESS_PLAYER_DATA_SCHEMA_VERSION
    | typeof MOVE_REACTION_PLACEMENT_PLAYER_DATA_SCHEMA_VERSION
    | typeof ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION
    | typeof SQUIRREL_TIGER_PLAYER_DATA_SCHEMA_VERSION
    | typeof BEAR_ROSTER_PLAYER_DATA_SCHEMA_VERSION
    | typeof MAPACHESS_PLAYER_DATA_SCHEMA_VERSION
}>

export type PlayerDataDecodeWithSourceResult =
  | Readonly<{
      data: MapachessPlayerData
      ok: true
      source: PlayerDataSource
    }>
  | Readonly<{ issue: PlayerDataDecodeIssue; ok: false }>

const decodeLegacyPlayerEloRatings = (
  received: unknown,
  path: string,
): LegacyPlayerEloRatings => {
  const object = requireObject(received, path)
  requireExactKeys(object, LEGACY_PLAYER_ELO_RATING_IDS, path)
  return Object.freeze({
    chess960Challenge: requirePlayerElo(
      object.chess960Challenge,
      `${path}.chess960Challenge`,
    ),
    chess960Story: requirePlayerElo(
      object.chess960Story,
      `${path}.chess960Story`,
    ),
    standardChallenge: requirePlayerElo(
      object.standardChallenge,
      `${path}.standardChallenge`,
    ),
    standardStory: requirePlayerElo(
      object.standardStory,
      `${path}.standardStory`,
    ),
  })
}

const decodeProcessedMatchResultIds = (
  received: unknown,
  path: string,
): readonly string[] => {
  if (!Array.isArray(received)) return failData(path)
  const ids = received.map((value: unknown, index: number) => {
    if (
      typeof value !== "string" ||
      value.length === 0 ||
      value.length > 256 ||
      value !== value.trim()
    )
      return failData(`${path}[${String(index)}]`)
    return value
  })
  if (new Set(ids).size !== ids.length) return failData(path)
  return Object.freeze(ids)
}

const decodeLevelAchievementIds = (
  received: unknown,
  path: string,
  totalXp: number,
  historical = false,
): readonly LevelAchievementId[] => {
  if (!Array.isArray(received)) return failData(path)
  const availableLevel = levelFromTotalXp(totalXp)
  const ids = received.map((value: unknown, index: number) => {
    const achievement = LEVEL_ACHIEVEMENTS.find(({ id }) => id === value)
    if (
      achievement === undefined ||
      (!historical && achievement.level > availableLevel)
    ) {
      return failData(`${path}[${String(index)}]`)
    }
    return achievement.id
  })
  if (
    new Set(ids).size !== ids.length ||
    ids.some(
      (id, index) =>
        index > 0 &&
        LEVEL_ACHIEVEMENTS.findIndex((entry) => entry.id === ids[index - 1]) >=
          LEVEL_ACHIEVEMENTS.findIndex((entry) => entry.id === id),
    )
  ) {
    return failData(path)
  }
  return Object.freeze(ids)
}

const decodeAcceptedMatchReward = (
  received: unknown,
  totalXp: number,
  processedMatchResultIds: readonly string[],
  reversible = false,
): AcceptedMatchReward | null => {
  if (received === null) return null
  const path = "$.lastAcceptedResultReward"
  const object = requireObject(received, path)
  requireExactKeys(
    object,
    [
      "matchId",
      "awardedXp",
      "totalXpBefore",
      "unlockedAchievementIds",
      "ratedElo",
      ...(reversible && object.contribution !== undefined
        ? ["contribution"]
        : []),
    ],
    path,
  )
  if (
    typeof object.matchId !== "string" ||
    !processedMatchResultIds.includes(object.matchId)
  ) {
    return failData(`${path}.matchId`)
  }
  const awardedXp = requireSafeRevision(object.awardedXp, `${path}.awardedXp`)
  const totalXpBefore = requireSafeRevision(
    object.totalXpBefore,
    `${path}.totalXpBefore`,
  )
  const contribution =
    reversible && object.contribution !== undefined
      ? decodeResultContribution(object.contribution, `${path}.contribution`)
      : undefined
  if (
    (awardedXp !== COMPLETED_MATCH_XP &&
      awardedXp !== COMPLETED_MATCH_XP + STRONGER_CALIBRATED_WIN_BONUS_XP) ||
    totalXpBefore % GLOBAL_XP_QUANTUM !== 0 ||
    totalXpBefore + (contribution?.applied === false ? 0 : awardedXp) !==
      totalXp
  ) {
    return failData(path)
  }
  const unlockedAchievementIds = decodeLevelAchievementIds(
    object.unlockedAchievementIds,
    `${path}.unlockedAchievementIds`,
    totalXpBefore + awardedXp,
  )
  const expectedUnlocks = levelAchievementsCrossed(
    totalXpBefore,
    totalXpBefore + awardedXp,
  )
  if (
    (!reversible && unlockedAchievementIds.length !== expectedUnlocks.length) ||
    unlockedAchievementIds.some((id) => !expectedUnlocks.includes(id))
  ) {
    return failData(`${path}.unlockedAchievementIds`)
  }
  let ratedElo: AcceptedMatchReward["ratedElo"] = null
  if (object.ratedElo !== null) {
    const rated = requireObject(object.ratedElo, `${path}.ratedElo`)
    requireExactKeys(
      rated,
      [
        "variant",
        "before",
        "after",
        ...(rated.timeCategory === undefined ? [] : ["timeCategory"]),
        ...(rated.assistance === undefined ? [] : ["assistance"]),
      ],
      `${path}.ratedElo`,
    )
    ratedElo = Object.freeze({
      ...(rated.assistance === undefined
        ? {}
        : {
            assistance: requireEnumValue(
              rated.assistance,
              MATCH_MEDALS,
              `${path}.ratedElo.assistance`,
            ),
          }),
      ...(rated.timeCategory === undefined
        ? {}
        : {
            timeCategory: requireEnumValue(
              rated.timeCategory,
              TIME_CATEGORIES,
              `${path}.ratedElo.timeCategory`,
            ),
          }),
      variant: requireEnumValue(
        rated.variant,
        MATCH_VARIANTS,
        `${path}.ratedElo.variant`,
      ),
      before: requirePlayerElo(rated.before, `${path}.ratedElo.before`),
      after: requirePlayerElo(rated.after, `${path}.ratedElo.after`),
    })
  }
  if (
    contribution !== undefined &&
    ((ratedElo === null) !== (contribution.ratedMatchCountBefore === null) ||
      (ratedElo !== null &&
        (ratedElo.variant !== contribution.variant ||
          ratedElo.assistance !== contribution.assistance ||
          (ratedElo.timeCategory ?? "untimed") !==
            (contribution.timeCategory ?? "untimed") ||
          contribution.eloState !== "active")))
  )
    return failData(`${path}.contribution`)
  return Object.freeze({
    ...(contribution === undefined ? {} : { contribution }),
    matchId: object.matchId,
    awardedXp,
    totalXpBefore,
    unlockedAchievementIds,
    ratedElo,
  })
}

const migrateFourRatings = (data: MapachessPlayerDataV6): MapachessPlayerData =>
  Object.freeze({
    ...data,
    settings: Object.freeze({
      ...data.settings,
      chessAppearance: DEFAULT_CHESS_APPEARANCE,
      coachCollection: DEFAULT_COACH_COLLECTION,
      moveReactionPlacement: DEFAULT_MOVE_REACTION_PLACEMENT,
      inputBindings: DEFAULT_PLAYER_INPUT_BINDINGS,
      locale: null,
      cardRatingContext: DEFAULT_CARD_RATING_CONTEXT,
    }),
    appearance: DEFAULT_PLAYER_APPEARANCE,
    introductionCompleted: true,
    legacyRatings: data.ratings,
    lastAcceptedResultReward: null,
    processedMatchResultIds: Object.freeze(
      data.activeMatch?.conclusion === null || data.activeMatch === null
        ? []
        : [data.activeMatch.matchId],
    ),
    ratedMatchCounts: createInitialRatedMatchCounts(),
    ratings: createInitialPlayerEloRatings(),
    schemaVersion: MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
    totalXp: 0,
    unlockedAchievementIds: Object.freeze([]),
  })

const canonicalLegacyPlayerData = (data: MapachessPlayerDataV1): string =>
  JSON.stringify([
    data.schema,
    data.schemaVersion,
    data.revision,
    data.firstRun.autoHintsChoiceCompleted,
    data.settings.autoHintsEnabled,
    LEGACY_PLAYER_ELO_RATING_IDS.map((ratingId) => data.ratings[ratingId]),
    data.activeMatch === null
      ? null
      : canonicalLegacyActiveMatch(data.activeMatch),
  ])

const canonicalModernPlayerData = (
  data: MapachessPlayerDataV6,
  sourceSchemaVersion:
    | typeof THREE_HINT_MODES_PLAYER_DATA_SCHEMA_VERSION
    | typeof CHALLENGE_SETUP_PLAYER_DATA_SCHEMA_VERSION
    | typeof STORY_PROGRESS_PLAYER_DATA_SCHEMA_VERSION
    | typeof INDEPENDENT_CHALLENGE_PLAYER_DATA_SCHEMA_VERSION
    | typeof LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION,
): string => {
  const fields: readonly unknown[] = [
    data.schema,
    sourceSchemaVersion,
    data.revision,
    data.settings.autoHintMode,
    LEGACY_PLAYER_ELO_RATING_IDS.map((ratingId) => data.ratings[ratingId]),
    data.activeMatch === null ? null : canonicalActiveMatch(data.activeMatch),
  ]
  return JSON.stringify(
    sourceSchemaVersion === THREE_HINT_MODES_PLAYER_DATA_SCHEMA_VERSION
      ? fields
      : [
          ...fields,
          [
            data.settings.challengeSetup.variant,
            data.settings.challengeSetup.playerColor,
            data.settings.challengeSetup.chess960PositionId,
            ...(sourceSchemaVersion >=
            INDEPENDENT_CHALLENGE_PLAYER_DATA_SCHEMA_VERSION
              ? [
                  data.settings.challengeSetup.opponentId,
                  data.settings.challengeSetup.difficultyTargetElo,
                ]
              : []),
          ],
          ...(sourceSchemaVersion >= STORY_PROGRESS_PLAYER_DATA_SCHEMA_VERSION
            ? [canonicalStoryProgress(data.storyProgress, true)]
            : []),
          ...(sourceSchemaVersion ===
          LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION
            ? [canonicalChallengeHistory(data.challengeHistory)]
            : []),
        ],
  )
}

const canonicalRatings = (
  values: SourceRatingValues,
  sourceSchemaVersion: number,
): readonly (number | undefined)[] =>
  sourceRatingIds(sourceSchemaVersion).map((id) => values[id])

type CanonicalPlayerData = Omit<
  MapachessPlayerData,
  "ratings" | "ratedMatchCounts"
> & { ratings: SourceRatingValues; ratedMatchCounts: SourceRatingValues }

const canonicalTwoVariantFields = (
  data: MapachessPlayerDataV7 | CanonicalPlayerData,
  sourceSchemaVersion: number = data.schemaVersion,
): readonly unknown[] => [
  data.schema,
  sourceSchemaVersion,
  data.revision,
  data.settings.autoHintMode,
  canonicalRatings(data.ratings, sourceSchemaVersion),
  data.activeMatch === null ? null : canonicalActiveMatch(data.activeMatch),
  [
    data.settings.challengeSetup.variant,
    data.settings.challengeSetup.playerColor,
    data.settings.challengeSetup.chess960PositionId,
    data.settings.challengeSetup.opponentId,
    data.settings.challengeSetup.difficultyTargetElo,
  ],
  canonicalStoryProgress(
    data.storyProgress,
    sourceSchemaVersion <= ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION,
  ),
  canonicalChallengeHistory(data.challengeHistory),
  LEGACY_PLAYER_ELO_RATING_IDS.map((ratingId) => data.legacyRatings[ratingId]),
  canonicalRatings(data.ratedMatchCounts, sourceSchemaVersion),
  data.processedMatchResultIds,
]

const canonicalTwoVariantPlayerData = (data: MapachessPlayerDataV7): string =>
  JSON.stringify(canonicalTwoVariantFields(data))

export const canonicalPlayerData = (
  data: CanonicalPlayerData,
  sourceSchemaVersion: number = data.schemaVersion,
): string =>
  JSON.stringify([
    ...canonicalTwoVariantFields(data, sourceSchemaVersion),
    data.totalXp,
    data.unlockedAchievementIds,
    data.lastAcceptedResultReward === null
      ? null
      : [
          data.lastAcceptedResultReward.matchId,
          data.lastAcceptedResultReward.awardedXp,
          data.lastAcceptedResultReward.totalXpBefore,
          data.lastAcceptedResultReward.unlockedAchievementIds,
          data.lastAcceptedResultReward.ratedElo === null
            ? null
            : [
                data.lastAcceptedResultReward.ratedElo.variant,
                data.lastAcceptedResultReward.ratedElo.before,
                data.lastAcceptedResultReward.ratedElo.after,
                ...(data.lastAcceptedResultReward.ratedElo.timeCategory ===
                undefined
                  ? []
                  : [data.lastAcceptedResultReward.ratedElo.timeCategory]),
                ...(data.lastAcceptedResultReward.ratedElo.assistance ===
                undefined
                  ? []
                  : [data.lastAcceptedResultReward.ratedElo.assistance]),
              ],
          ...(sourceSchemaVersion >=
            REVERSIBLE_RESULT_PLAYER_DATA_SCHEMA_VERSION &&
          data.lastAcceptedResultReward.contribution !== undefined
            ? [data.lastAcceptedResultReward.contribution]
            : []),
        ],
    ...(sourceSchemaVersion >= PLAYER_APPEARANCE_DATA_SCHEMA_VERSION
      ? [
          sourceSchemaVersion === PLAYER_APPEARANCE_DATA_SCHEMA_VERSION
            ? legacyPlayerAppearance(data.appearance)
            : sourceSchemaVersion <= BEAR_ROSTER_PLAYER_DATA_SCHEMA_VERSION
              ? legacyEquipmentAppearance(data.appearance)
              : data.appearance,
        ]
      : []),
    ...(sourceSchemaVersion >= CHESS_APPEARANCE_PLAYER_DATA_SCHEMA_VERSION
      ? [
          [
            data.settings.chessAppearance.boardId,
            data.settings.chessAppearance.pieceSetId,
          ],
        ]
      : []),
    ...(sourceSchemaVersion >= COACH_COLLECTION_PLAYER_DATA_SCHEMA_VERSION
      ? [data.settings.coachCollection]
      : []),
    ...(sourceSchemaVersion >= INPUT_BINDINGS_PLAYER_DATA_SCHEMA_VERSION
      ? [
          PLAYER_INPUT_ACTIONS.map((action) => [
            data.settings.inputBindings.controller[action],
            data.settings.inputBindings.keyboard[action],
          ]),
        ]
      : []),
    ...(sourceSchemaVersion >= FIRST_ARRIVAL_PLAYER_DATA_SCHEMA_VERSION
      ? [data.introductionCompleted, data.settings.locale]
      : []),
    ...(sourceSchemaVersion >=
    MOVE_REACTION_PLACEMENT_PLAYER_DATA_SCHEMA_VERSION
      ? [data.settings.moveReactionPlacement]
      : []),
    ...(sourceSchemaVersion >= ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION
      ? [
          data.settings.cardRatingContext.category,
          data.settings.cardRatingContext.assistance,
        ]
      : []),
  ])

const decodeLegacyPlayerData = (
  object: JsonObject,
): Readonly<{ data: MapachessPlayerData; source: PlayerDataSource }> => {
  requireExactKeys(
    object,
    [
      "activeMatch",
      "firstRun",
      "ratings",
      "revision",
      "schema",
      "schemaVersion",
      "settings",
    ],
    "$",
  )
  const firstRun = requireObject(object.firstRun, "$.firstRun")
  requireExactKeys(firstRun, ["autoHintsChoiceCompleted"], "$.firstRun")
  const settings = requireObject(object.settings, "$.settings")
  requireExactKeys(settings, ["autoHintsEnabled"], "$.settings")
  const activeMatch =
    object.activeMatch === null
      ? null
      : decodeDurableMatch(object.activeMatch, "$.activeMatch")
  const legacyData: MapachessPlayerDataV1 = Object.freeze({
    activeMatch,
    firstRun: Object.freeze({
      autoHintsChoiceCompleted: requireBoolean(
        firstRun.autoHintsChoiceCompleted,
        "$.firstRun.autoHintsChoiceCompleted",
      ),
    }),
    ratings: decodeLegacyPlayerEloRatings(object.ratings, "$.ratings"),
    revision: requireSafeRevision(object.revision, "$.revision"),
    schema: MAPACHESS_PLAYER_DATA_SCHEMA,
    schemaVersion: LEGACY_MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
    settings: Object.freeze({
      autoHintsEnabled: requireBoolean(
        settings.autoHintsEnabled,
        "$.settings.autoHintsEnabled",
      ),
    }),
  })

  return Object.freeze({
    data: migrateFourRatings(
      Object.freeze({
        activeMatch,
        challengeHistory: createInitialChallengeHistory(),
        ratings: legacyData.ratings,
        revision: legacyData.revision,
        schema: MAPACHESS_PLAYER_DATA_SCHEMA,
        schemaVersion: LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION,
        storyProgress: applyStoryMatchResult(
          createInitialStoryProgress(),
          activeMatch,
        ),
        settings: Object.freeze({
          challengeSetup: DEFAULT_CHALLENGE_SETUP,
          autoHintMode: autoHintModeFromLegacyEnabled(
            legacyData.settings.autoHintsEnabled,
          ),
        }),
      }),
    ),
    source: Object.freeze({
      canonical: canonicalLegacyPlayerData(legacyData),
      schemaVersion: LEGACY_MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
    }),
  })
}

const decodeModernPlayerData = (
  object: JsonObject,
  sourceSchemaVersion:
    | typeof THREE_HINT_MODES_PLAYER_DATA_SCHEMA_VERSION
    | typeof CHALLENGE_SETUP_PLAYER_DATA_SCHEMA_VERSION
    | typeof STORY_PROGRESS_PLAYER_DATA_SCHEMA_VERSION
    | typeof INDEPENDENT_CHALLENGE_PLAYER_DATA_SCHEMA_VERSION
    | typeof LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION,
): Readonly<{ data: MapachessPlayerData; source: PlayerDataSource }> => {
  requireExactKeys(
    object,
    [
      "activeMatch",
      "ratings",
      "revision",
      "schema",
      "schemaVersion",
      "settings",
      ...(sourceSchemaVersion >= STORY_PROGRESS_PLAYER_DATA_SCHEMA_VERSION
        ? ["storyProgress"]
        : []),
      ...(sourceSchemaVersion === LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION
        ? ["challengeHistory"]
        : []),
    ],
    "$",
  )
  const settings = requireObject(object.settings, "$.settings")
  requireExactKeys(
    settings,
    sourceSchemaVersion === THREE_HINT_MODES_PLAYER_DATA_SCHEMA_VERSION
      ? ["autoHintMode"]
      : ["autoHintMode", "challengeSetup"],
    "$.settings",
  )
  const challengeSetup =
    sourceSchemaVersion === THREE_HINT_MODES_PLAYER_DATA_SCHEMA_VERSION
      ? { ok: true as const, setup: DEFAULT_CHALLENGE_SETUP }
      : sourceSchemaVersion >= INDEPENDENT_CHALLENGE_PLAYER_DATA_SCHEMA_VERSION
        ? parseChallengeSetup(settings.challengeSetup)
        : parseChallengePositionSetup(settings.challengeSetup)
  if (!challengeSetup.ok) return failData("$.settings.challengeSetup")
  const activeMatch =
    object.activeMatch === null
      ? null
      : decodeDurableMatch(object.activeMatch, "$.activeMatch")
  const storyProgress =
    sourceSchemaVersion >= STORY_PROGRESS_PLAYER_DATA_SCHEMA_VERSION
      ? decodeStoryProgress(object.storyProgress, "$.storyProgress", true)
      : applyStoryMatchResult(createInitialStoryProgress(), activeMatch)
  requireRecordedStoryResult(storyProgress, activeMatch)
  const data: MapachessPlayerDataV6 = Object.freeze({
    activeMatch,
    challengeHistory:
      sourceSchemaVersion === LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION
        ? decodeChallengeHistory(object.challengeHistory, "$.challengeHistory")
        : createInitialChallengeHistory(),
    ratings: decodeLegacyPlayerEloRatings(object.ratings, "$.ratings"),
    revision: requireSafeRevision(object.revision, "$.revision"),
    schema: MAPACHESS_PLAYER_DATA_SCHEMA,
    schemaVersion: LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION,
    storyProgress,
    settings: Object.freeze({
      challengeSetup: Object.freeze({
        ...DEFAULT_CHALLENGE_SETUP,
        ...challengeSetup.setup,
      }),
      autoHintMode: requireEnumValue(
        settings.autoHintMode,
        AUTO_HINT_MODES,
        "$.settings.autoHintMode",
      ),
    }),
  })

  return Object.freeze({
    data: migrateFourRatings(data),
    source: Object.freeze({
      canonical: canonicalModernPlayerData(data, sourceSchemaVersion),
      schemaVersion: sourceSchemaVersion,
    }),
  })
}

const decodeCurrentPlayerData = (
  object: JsonObject,
  sourceSchemaVersion:
    | typeof TWO_VARIANT_PLAYER_DATA_SCHEMA_VERSION
    | typeof GLOBAL_XP_PLAYER_DATA_SCHEMA_VERSION
    | typeof REVERSIBLE_RESULT_PLAYER_DATA_SCHEMA_VERSION
    | typeof PLAYER_APPEARANCE_DATA_SCHEMA_VERSION
    | typeof HERO_EQUIPMENT_PLAYER_DATA_SCHEMA_VERSION
    | typeof CHESS_APPEARANCE_PLAYER_DATA_SCHEMA_VERSION
    | typeof COACH_COLLECTION_PLAYER_DATA_SCHEMA_VERSION
    | typeof INPUT_BINDINGS_PLAYER_DATA_SCHEMA_VERSION
    | typeof FIRST_ARRIVAL_PLAYER_DATA_SCHEMA_VERSION
    | typeof TIMED_CHESS_PLAYER_DATA_SCHEMA_VERSION
    | typeof MOVE_REACTION_PLACEMENT_PLAYER_DATA_SCHEMA_VERSION
    | typeof ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION
    | typeof SQUIRREL_TIGER_PLAYER_DATA_SCHEMA_VERSION
    | typeof BEAR_ROSTER_PLAYER_DATA_SCHEMA_VERSION
    | typeof MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
): Readonly<{ data: MapachessPlayerData; source: PlayerDataSource }> => {
  requireExactKeys(
    object,
    [
      "activeMatch",
      "challengeHistory",
      "legacyRatings",
      "processedMatchResultIds",
      "ratedMatchCounts",
      "ratings",
      "revision",
      "schema",
      "schemaVersion",
      "settings",
      "storyProgress",
      ...(sourceSchemaVersion >= FIRST_ARRIVAL_PLAYER_DATA_SCHEMA_VERSION
        ? ["introductionCompleted"]
        : []),
      ...(sourceSchemaVersion >= PLAYER_APPEARANCE_DATA_SCHEMA_VERSION
        ? ["appearance"]
        : []),
      ...(sourceSchemaVersion >= GLOBAL_XP_PLAYER_DATA_SCHEMA_VERSION
        ? ["totalXp", "unlockedAchievementIds", "lastAcceptedResultReward"]
        : []),
    ],
    "$",
  )
  const settings = requireObject(object.settings, "$.settings")
  requireExactKeys(
    settings,
    [
      "autoHintMode",
      "challengeSetup",
      ...(sourceSchemaVersion >= CHESS_APPEARANCE_PLAYER_DATA_SCHEMA_VERSION
        ? ["chessAppearance"]
        : []),
      ...(sourceSchemaVersion >= COACH_COLLECTION_PLAYER_DATA_SCHEMA_VERSION
        ? ["coachCollection"]
        : []),
      ...(sourceSchemaVersion >= INPUT_BINDINGS_PLAYER_DATA_SCHEMA_VERSION
        ? ["inputBindings"]
        : []),
      ...(sourceSchemaVersion >= FIRST_ARRIVAL_PLAYER_DATA_SCHEMA_VERSION
        ? ["locale"]
        : []),
      ...(sourceSchemaVersion >=
      MOVE_REACTION_PLACEMENT_PLAYER_DATA_SCHEMA_VERSION
        ? ["moveReactionPlacement"]
        : []),
      ...(sourceSchemaVersion >= ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION
        ? ["cardRatingContext"]
        : []),
    ],
    "$.settings",
  )
  const challengeSetup = parseChallengeSetup(settings.challengeSetup)
  if (!challengeSetup.ok) return failData("$.settings.challengeSetup")
  const activeMatch =
    object.activeMatch === null
      ? null
      : decodeDurableMatch(object.activeMatch, "$.activeMatch")
  const storyProgress = decodeStoryProgress(
    object.storyProgress,
    "$.storyProgress",
    sourceSchemaVersion <= ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION,
    sourceSchemaVersion === SQUIRREL_TIGER_PLAYER_DATA_SCHEMA_VERSION,
  )
  requireRecordedStoryResult(storyProgress, activeMatch)
  const processedMatchResultIds = decodeProcessedMatchResultIds(
    object.processedMatchResultIds,
    "$.processedMatchResultIds",
  )
  if (
    activeMatch?.conclusion !== null &&
    activeMatch !== null &&
    !processedMatchResultIds.includes(activeMatch.matchId)
  ) {
    return failData("$.processedMatchResultIds")
  }
  const totalXp =
    sourceSchemaVersion >= GLOBAL_XP_PLAYER_DATA_SCHEMA_VERSION
      ? requireSafeRevision(object.totalXp, "$.totalXp")
      : 0
  if (totalXp % GLOBAL_XP_QUANTUM !== 0) {
    return failData("$.totalXp")
  }
  const unlockedAchievementIds =
    sourceSchemaVersion >= GLOBAL_XP_PLAYER_DATA_SCHEMA_VERSION
      ? decodeLevelAchievementIds(
          object.unlockedAchievementIds,
          "$.unlockedAchievementIds",
          totalXp,
          sourceSchemaVersion >= REVERSIBLE_RESULT_PLAYER_DATA_SCHEMA_VERSION,
        )
      : Object.freeze([])
  const lastAcceptedResultReward =
    sourceSchemaVersion >= GLOBAL_XP_PLAYER_DATA_SCHEMA_VERSION
      ? decodeAcceptedMatchReward(
          object.lastAcceptedResultReward,
          totalXp,
          processedMatchResultIds,
          sourceSchemaVersion >= REVERSIBLE_RESULT_PLAYER_DATA_SCHEMA_VERSION,
        )
      : null
  const sourceRatings = decodeSourceRatingValues(
    object.ratings,
    "$.ratings",
    sourceSchemaVersion,
  )
  const sourceCounts = decodeSourceRatingValues(
    object.ratedMatchCounts,
    "$.ratedMatchCounts",
    sourceSchemaVersion,
    true,
  )
  const assistanceRatings =
    sourceSchemaVersion >= ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION
  const data: MapachessPlayerData = Object.freeze({
    activeMatch,
    introductionCompleted:
      sourceSchemaVersion >= FIRST_ARRIVAL_PLAYER_DATA_SCHEMA_VERSION
        ? requireBoolean(
            object.introductionCompleted,
            "$.introductionCompleted",
          )
        : true,
    appearance:
      sourceSchemaVersion === PLAYER_APPEARANCE_DATA_SCHEMA_VERSION
        ? decodeLegacyPlayerAppearance(
            object.appearance,
            storyProgress,
            "$.appearance",
          )
        : sourceSchemaVersion > BEAR_ROSTER_PLAYER_DATA_SCHEMA_VERSION
          ? decodePlayerAppearance(
              object.appearance,
              storyProgress,
              "$.appearance",
              "preserve",
            )
          : sourceSchemaVersion >= HERO_EQUIPMENT_PLAYER_DATA_SCHEMA_VERSION
            ? decodeLegacyEquipmentAppearance(
                object.appearance,
                storyProgress,
                "$.appearance",
              )
            : DEFAULT_PLAYER_APPEARANCE,
    challengeHistory: decodeChallengeHistory(
      object.challengeHistory,
      "$.challengeHistory",
      sourceSchemaVersion >= REVERSIBLE_RESULT_PLAYER_DATA_SCHEMA_VERSION,
    ),
    legacyRatings: decodeLegacyPlayerEloRatings(
      object.legacyRatings,
      "$.legacyRatings",
    ),
    lastAcceptedResultReward,
    processedMatchResultIds,
    ratedMatchCounts: assistanceRatings
      ? decodeRatingValues(object.ratedMatchCounts, "$.ratedMatchCounts", true)
      : createInitialRatedMatchCounts(),
    ratings: assistanceRatings
      ? decodeRatingValues(object.ratings, "$.ratings")
      : createInitialPlayerEloRatings(),
    revision: requireSafeRevision(object.revision, "$.revision"),
    schema: MAPACHESS_PLAYER_DATA_SCHEMA,
    schemaVersion: MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
    settings: Object.freeze({
      cardRatingContext: assistanceRatings
        ? decodeCardRatingContext(settings.cardRatingContext)
        : DEFAULT_CARD_RATING_CONTEXT,
      autoHintMode: requireEnumValue(
        settings.autoHintMode,
        AUTO_HINT_MODES,
        "$.settings.autoHintMode",
      ),
      challengeSetup: challengeSetup.setup,
      chessAppearance:
        sourceSchemaVersion >= CHESS_APPEARANCE_PLAYER_DATA_SCHEMA_VERSION
          ? decodeChessAppearance(settings.chessAppearance)
          : DEFAULT_CHESS_APPEARANCE,
      coachCollection:
        sourceSchemaVersion >= COACH_COLLECTION_PLAYER_DATA_SCHEMA_VERSION
          ? requireEnumValue(
              settings.coachCollection,
              COACH_COLLECTION_IDS,
              "$.settings.coachCollection",
            )
          : DEFAULT_COACH_COLLECTION,
      moveReactionPlacement:
        sourceSchemaVersion >=
        MOVE_REACTION_PLACEMENT_PLAYER_DATA_SCHEMA_VERSION
          ? requireEnumValue(
              settings.moveReactionPlacement,
              MOVE_REACTION_PLACEMENTS,
              "$.settings.moveReactionPlacement",
            )
          : DEFAULT_MOVE_REACTION_PLACEMENT,
      inputBindings:
        sourceSchemaVersion >= INPUT_BINDINGS_PLAYER_DATA_SCHEMA_VERSION
          ? (parsePlayerInputBindings(settings.inputBindings) ??
            failData("$.settings.inputBindings"))
          : DEFAULT_PLAYER_INPUT_BINDINGS,
      locale:
        sourceSchemaVersion >= FIRST_ARRIVAL_PLAYER_DATA_SCHEMA_VERSION &&
        settings.locale !== null
          ? requireEnumValue(
              settings.locale,
              CANDIDATE_LOCALES,
              "$.settings.locale",
            )
          : null,
    }),
    storyProgress,
    totalXp,
    unlockedAchievementIds,
  })
  const contribution = lastAcceptedResultReward?.contribution
  if (
    (!assistanceRatings &&
      (contribution?.assistance !== undefined ||
        lastAcceptedResultReward?.ratedElo?.assistance !== undefined)) ||
    (assistanceRatings &&
      ((lastAcceptedResultReward?.ratedElo != null &&
        lastAcceptedResultReward.ratedElo.assistance === undefined) ||
        (contribution !== undefined &&
          contribution.assistance === undefined &&
          contribution.eloState === "active")))
  )
    return failData("$.lastAcceptedResultReward")
  if (
    sourceSchemaVersion < TIMED_CHESS_PLAYER_DATA_SCHEMA_VERSION &&
    (activeMatch?.timeControl.type === "fischer" ||
      lastAcceptedResultReward?.ratedElo?.timeCategory !== undefined ||
      contribution?.timeCategory !== undefined)
  )
    return failData("$.schemaVersion")
  if (contribution !== undefined && lastAcceptedResultReward !== null) {
    if (
      lastAcceptedResultReward.unlockedAchievementIds.some(
        (id) => !unlockedAchievementIds.includes(id),
      ) ||
      (contribution.eloState === "rebase" && contribution.applied)
    )
      return failData("$.lastAcceptedResultReward")
    if (activeMatch?.matchId === lastAcceptedResultReward.matchId) {
      const endingMatch = {
        ...activeMatch,
        ...contribution.ending,
        retainedConclusion: null,
      }
      const endingTimeline = reconstructDurableMatch(endingMatch)
      if (
        !endingTimeline.ok ||
        !conclusionMatchesRetainedBranch(
          endingMatch.conclusion,
          endingTimeline.timeline,
        ) ||
        (endingMatch.conclusion.type === "resignation" &&
          endingMatch.conclusion.winner === endingMatch.playerColor) ||
        ((endingMatch.conclusion.type === "timeout" ||
          endingMatch.conclusion.type === "timeout-insufficient-material") &&
          endingMatch.timeControl.type !== "fischer")
      )
        return failData("$.lastAcceptedResultReward.contribution.ending")
      const outcome =
        endingMatch.mode === "challenge" &&
        endingMatch.conclusion !== null &&
        "winner" in endingMatch.conclusion
          ? endingMatch.conclusion.winner === endingMatch.playerColor
            ? "win"
            : "loss"
          : null
      if (
        contribution.variant !== activeMatch.startingPosition.variant ||
        (contribution.timeCategory ?? "untimed") !==
          timeCategory(activeMatch.timeControl) ||
        contribution.opponentId !== activeMatch.opponentId ||
        contribution.challengeOutcome !== outcome ||
        (contribution.assistance === "bronze" && !activeMatch.moveHintsUsed) ||
        (contribution.assistance === "silver" && !activeMatch.pieceHintsUsed) ||
        completedMatchXpAward(endingMatch, contribution.assistance) !==
          lastAcceptedResultReward.awardedXp ||
        (contribution.applied
          ? !acceptedRewardMatchesEnding(lastAcceptedResultReward, activeMatch)
          : activeMatch.conclusion !== null)
      )
        return failData("$.lastAcceptedResultReward.contribution")
      const rated = lastAcceptedResultReward.ratedElo
      const ratingId =
        assistanceRatings && contribution.assistance !== undefined
          ? playerRatingId(
              contribution.variant,
              contribution.timeCategory ?? "untimed",
              contribution.assistance,
            )
          : previousRatingId(contribution.variant, contribution.timeCategory)
      if (
        rated !== null &&
        (sourceRatings[ratingId] !==
          (contribution.applied ? rated.after : rated.before) ||
          sourceCounts[ratingId] !==
            (contribution.ratedMatchCountBefore ?? 0) +
              Number(contribution.applied))
      )
        return failData("$.lastAcceptedResultReward.ratedElo")
      if (contribution.challengeOutcome !== null && contribution.applied) {
        const animal = data.challengeHistory[contribution.variant].animals.find(
          (entry) => entry.opponentId === contribution.opponentId,
        )
        if (
          animal === undefined ||
          (contribution.challengeOutcome === "win"
            ? animal.lifetimeWins
            : animal.lifetimeLosses) < 1
        )
          return failData("$.challengeHistory")
      }
    }
  }
  return Object.freeze({
    data: Object.freeze({
      ...data,
      ...(sourceSchemaVersion >= HERO_EQUIPMENT_PLAYER_DATA_SCHEMA_VERSION &&
      sourceSchemaVersion <= BEAR_ROSTER_PLAYER_DATA_SCHEMA_VERSION
        ? {
            appearance: migrateLabeledWeapon(
              data.appearance,
              sourceSchemaVersion === BEAR_ROSTER_PLAYER_DATA_SCHEMA_VERSION,
            ),
          }
        : {}),
      ...(sourceSchemaVersion === SQUIRREL_TIGER_PLAYER_DATA_SCHEMA_VERSION
        ? { storyProgress: retainPreBearStoryAccess(storyProgress) }
        : {}),
      ...(!assistanceRatings
        ? { lastAcceptedResultReward: retirePreviousRatingContribution(data) }
        : {}),
    }),
    source: Object.freeze({
      canonical:
        sourceSchemaVersion >= GLOBAL_XP_PLAYER_DATA_SCHEMA_VERSION
          ? canonicalPlayerData(
              {
                ...data,
                ratings: sourceRatings,
                ratedMatchCounts: sourceCounts,
              },
              sourceSchemaVersion,
            )
          : canonicalTwoVariantPlayerData({
              ...data,
              ratings: {
                standard: sourceRatings.standard!,
                chess960: sourceRatings.chess960!,
              },
              ratedMatchCounts: {
                standard: sourceCounts.standard!,
                chess960: sourceCounts.chess960!,
              },
              schemaVersion: TWO_VARIANT_PLAYER_DATA_SCHEMA_VERSION,
            }),
      schemaVersion: sourceSchemaVersion,
    }),
  })
}

export const decodeMapachessPlayerDataWithSource = (
  received: unknown,
): PlayerDataDecodeWithSourceResult => {
  try {
    const object = requireObject(received, "$")
    if (object.schema !== MAPACHESS_PLAYER_DATA_SCHEMA) failData("$.schema")
    if (
      typeof object.schemaVersion === "number" &&
      object.schemaVersion > MAPACHESS_PLAYER_DATA_SCHEMA_VERSION
    ) {
      throw new PlayerDataDecodeProblem({
        receivedVersion: object.schemaVersion,
        type: "PROFILE.SCHEMA_VERSION_UNSUPPORTED",
      })
    }

    if (
      typeof object.schemaVersion === "number" &&
      object.schemaVersion < ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION &&
      object.activeMatch !== null &&
      object.activeMatch !== undefined
    ) {
      const activeMatch = requireObject(object.activeMatch, "$.activeMatch")
      if ("playerElosAtStart" in activeMatch)
        failData("$.activeMatch.playerElosAtStart")
    }

    const decoded =
      object.schemaVersion === LEGACY_MAPACHESS_PLAYER_DATA_SCHEMA_VERSION
        ? decodeLegacyPlayerData(object)
        : object.schemaVersion ===
              THREE_HINT_MODES_PLAYER_DATA_SCHEMA_VERSION ||
            object.schemaVersion ===
              CHALLENGE_SETUP_PLAYER_DATA_SCHEMA_VERSION ||
            object.schemaVersion ===
              STORY_PROGRESS_PLAYER_DATA_SCHEMA_VERSION ||
            object.schemaVersion ===
              INDEPENDENT_CHALLENGE_PLAYER_DATA_SCHEMA_VERSION ||
            object.schemaVersion ===
              LEGACY_FOUR_RATINGS_PLAYER_DATA_SCHEMA_VERSION
          ? decodeModernPlayerData(object, object.schemaVersion)
          : object.schemaVersion === TWO_VARIANT_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion === GLOBAL_XP_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion ===
                REVERSIBLE_RESULT_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion === PLAYER_APPEARANCE_DATA_SCHEMA_VERSION ||
              object.schemaVersion ===
                HERO_EQUIPMENT_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion === MAPACHESS_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion === BEAR_ROSTER_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion ===
                SQUIRREL_TIGER_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion ===
                ASSISTANCE_RATINGS_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion === TIMED_CHESS_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion ===
                MOVE_REACTION_PLACEMENT_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion ===
                FIRST_ARRIVAL_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion ===
                INPUT_BINDINGS_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion ===
                COACH_COLLECTION_PLAYER_DATA_SCHEMA_VERSION ||
              object.schemaVersion ===
                CHESS_APPEARANCE_PLAYER_DATA_SCHEMA_VERSION
            ? decodeCurrentPlayerData(object, object.schemaVersion)
            : failData("$.schemaVersion")
    return { ...decoded, ok: true }
  } catch (error) {
    if (error instanceof PlayerDataDecodeProblem) {
      return { issue: error.issue, ok: false }
    }
    throw error
  }
}

export const decodeMapachessPlayerData = (
  received: unknown,
): PlayerDataDecodeResult => {
  const result = decodeMapachessPlayerDataWithSource(received)
  return result.ok ? { data: result.data, ok: true } : result
}
