import { describe, expect, it } from "vitest"
import { createActor, waitFor } from "xstate"
import { STOCKFISH_OPPONENTS } from "@mapachess/match/stockfish-opponent"
import SerializedPlayerDataStore from "../src/durableStore.js"
import { HERO_CATALOG } from "../src/heroCatalog.js"
import {
  choosePlayerWeapon,
  decodePlayerAppearance,
  DEFAULT_PLAYER_APPEARANCE,
  eligiblePlayerAnimals,
  heroLayerPaths,
  samePlayerAppearance,
} from "../src/playerAppearance.js"
import createInitialMapachessPlayerData, {
  MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
} from "../src/playerData.js"
import { decodeMapachessPlayerDataWithSource } from "../src/playerDataCodec.js"
import {
  createMapachessPortableBackup,
  decodeMapachessPortableBackup,
} from "../src/portableBackup.js"
import profileMachine, {
  selectCurrentPlayerData,
} from "../src/profileMachine.js"
import { changePlayerAppearance } from "../src/profileMutations.js"
import { decodeStoredPlayerData } from "../src/storedPlayerData.js"
import { selectChallengeUnlockedOpponents } from "../src/storyProgress.js"
import {
  InMemoryDurableStoreAdapter,
  sha256,
  withoutFirstArrivalPreferences,
} from "./profileTestSupport.js"

describe("the saved personal appearance", () => {
  it("always permits raccoon without unlocking its opponent", () => {
    const data = createInitialMapachessPlayerData()
    expect(eligiblePlayerAnimals(data.storyProgress)).toEqual([
      "raccoon-stockfish",
    ])
    expect(
      selectChallengeUnlockedOpponents(data.storyProgress).map(({ id }) => id),
    ).toEqual(["chicken-stockfish"])
    const changed = changePlayerAppearance(data, {
      ...data.appearance,
      hair: "f9",
      hairColor: 10,
    })
    expect(changed.storyProgress).toBe(data.storyProgress)
    expect(changed.ratings).toBe(data.ratings)
    expect(changed.totalXp).toBe(data.totalXp)
    expect(changed.challengeHistory).toBe(data.challengeHistory)
    expect(changed.unlockedAchievementIds).toBe(data.unlockedAchievementIds)
    expect(changed.activeMatch).toBe(data.activeMatch)
    expect(changed.revision).toBe(data.revision + 1)
  })

  it.each([
    { animal: "chicken-stockfish" },
    { animal: "dragonfly-stockfish" },
    { skin: 7 },
    { face: 0 },
    { hair: "m15" },
    { hairColor: 11 },
    { cloth: "cloth18" },
    { clothColor: 9 },
    { weapon: "weapon6" },
    { weapon: "weapon5" },
    { weapon: "weapon1_c1" },
    { weapon: "weapon5_c5" },
    { weapon: null },
    { playerName: "unexpected" },
  ])("rejects unsupported or locked choices %j", (change) => {
    const data = createInitialMapachessPlayerData()
    expect(() =>
      decodePlayerAppearance(
        { ...data.appearance, ...change },
        data.storyProgress,
        "$.appearance",
      ),
    ).toThrow()
  })

  it.each(["standard", "chess960"] as const)(
    "uses historical %s Story victories without duplicating raccoon",
    (variant) => {
      const data = createInitialMapachessPlayerData()
      const storyProgress = {
        ...data.storyProgress,
        [variant]: STOCKFISH_OPPONENTS.map(({ id }) => ({
          opponentId: id,
          highestMedal: "bronze" as const,
        })),
      }
      expect(eligiblePlayerAnimals(storyProgress)).toEqual([
        "raccoon-stockfish",
        ...STOCKFISH_OPPONENTS.filter(
          ({ id }) => id !== "raccoon-stockfish",
        ).map(({ id }) => id),
      ])
      const changed = changePlayerAppearance(
        { ...data, storyProgress },
        { ...data.appearance, animal: "dragonfly-stockfish" },
      )
      expect(changed.appearance.animal).toBe("dragonfly-stockfish")
      expect(changed.storyProgress).toBe(storyProgress)
    },
  )

  it("preserves a legacy Chicken save and backup without permitting new unearned selections", async () => {
    const initial = createInitialMapachessPlayerData()
    const legacy = {
      ...initial,
      appearance: {
        ...initial.appearance,
        animal: "chicken-stockfish" as const,
      },
    }
    const decoded = decodeMapachessPlayerDataWithSource(legacy)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) throw new Error("Expected compatible saved appearance")
    expect(decoded.data).toEqual(legacy)
    const changed = changePlayerAppearance(decoded.data, {
      ...legacy.appearance,
      face: 5,
    })
    expect(changed.appearance.animal).toBe("chicken-stockfish")
    const backup = await createMapachessPortableBackup({
      playerData: changed,
      sha256,
      applicationVersion: "test",
      gddRevision: "5.0",
    })
    const restored = await decodeMapachessPortableBackup(backup, sha256)
    expect(restored.ok).toBe(true)
    if (!restored.ok) throw new Error("Expected valid legacy backup")
    expect(restored.backup.payload).toEqual(changed)
    const raccoon = changePlayerAppearance(changed, {
      ...changed.appearance,
      animal: "raccoon-stockfish",
    })
    expect(() => changePlayerAppearance(raccoon, legacy.appearance)).toThrow()
    expect(() => changePlayerAppearance(initial, legacy.appearance)).toThrow()
  })

  it("has six synchronized unarmed layers for every supported style/color", () => {
    const unarmed = { ...DEFAULT_PLAYER_APPEARANCE, weapon: "none" } as const
    for (const hair of HERO_CATALOG.hair)
      for (const hairColor of hair.colors) {
        const paths = heroLayerPaths({
          ...unarmed,
          hair: hair.id,
          hairColor,
        })
        expect(paths).toHaveLength(6)
        expect(paths[1]).toContain(`${hair.id}_c${hairColor}_bot.png`)
        expect(paths[5]).toContain(`${hair.id}_c${hairColor}_top.png`)
      }
    for (const cloth of HERO_CATALOG.cloth)
      for (const clothColor of cloth.colors) {
        const paths = heroLayerPaths({
          ...unarmed,
          cloth: cloth.id,
          clothColor,
        })
        expect(paths[3]).toContain(`${cloth.id}_c${clothColor}_bot.png`)
        expect(paths[4]).toContain(`${cloth.id}_c${clothColor}_top.png`)
      }
  })

  it("gives a schema9 profile its first Sword without changing its checksum input or progression", () => {
    const current = {
      ...createInitialMapachessPlayerData(),
      introductionCompleted: true,
    }
    const {
      appearance: _appearance,
      settings: {
        chessAppearance: _chessAppearance,
        inputBindings: _inputBindings,
        coachCollection: _coachCollection,
        ...settings
      },
      ...fields
    } = withoutFirstArrivalPreferences(current)
    const legacy = { ...fields, settings, schemaVersion: 9 }
    const decoded = decodeMapachessPlayerDataWithSource(legacy)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) throw new Error("Expected supported legacy profile")
    expect(decoded.data).toEqual(current)
    expect(decoded.data.appearance.weapon).toBe("weapon1")
    expect(decoded.source.schemaVersion).toBe(9)
    expect(decoded.source.canonical).not.toContain("skin")
  })

  it.each(["raccoon-stockfish", "chicken-stockfish"] as const)(
    "authenticates schema10 saves and backups before adding None for %s",
    async (animal) => {
      const current = {
        ...createInitialMapachessPlayerData(),
        introductionCompleted: true,
      }
      const previous = withoutFirstArrivalPreferences(current)
      const appearance = {
        skin: 1,
        face: 2,
        hair: "m4",
        hairColor: 2,
        cloth: "cloth13",
        clothColor: 3,
        animal,
      }
      const {
        chessAppearance: _chessAppearance,
        coachCollection: _coachCollection,
        inputBindings: _inputBindings,
        ...settings
      } = previous.settings
      const payload = { ...previous, settings, schemaVersion: 10, appearance }
      const canonical = `["mapachess-player-data",10,0,"auto-move-hints",[100,100],null,["standard","white",null,"chicken-stockfish",100],[[],[]],[[[],[]],[[],[]]],[100,100,100,100],[0,0],[],0,[],null,${JSON.stringify(appearance)}]`
      const integrity = {
        algorithm: "SHA-256",
        payloadHash: await sha256(canonical),
      }
      const stored = {
        format: "mapachess-stored-player-data",
        formatVersion: 1,
        saveSchemaVersion: 10,
        payload,
        integrity,
      }
      const expected = {
        ...current,
        appearance: { ...appearance, weapon: "none" },
      }
      expect(
        await decodeStoredPlayerData(JSON.stringify(stored), sha256),
      ).toEqual({ ok: true, data: expected })
      const backup = {
        ...stored,
        format: "mapachess-portable-backup",
        applicationVersion: "test",
        gddRevision: "5.0",
      }
      const restored = await decodeMapachessPortableBackup(
        JSON.stringify(backup),
        sha256,
      )
      expect(restored.ok).toBe(true)
      if (!restored.ok)
        throw new Error("Expected an authenticated schema10 backup")
      expect(restored.backup.payload).toEqual(expected)
      expect(restored.backup.saveSchemaVersion).toBe(
        MAPACHESS_PLAYER_DATA_SCHEMA_VERSION,
      )
      expect(restored.backup.integrity.payloadHash).not.toBe(
        integrity.payloadHash,
      )
      const tamperedPayload = {
        ...payload,
        appearance: { ...appearance, face: 3 },
      }
      expect(
        await decodeStoredPlayerData(
          JSON.stringify({ ...stored, payload: tamperedPayload }),
          sha256,
        ),
      ).toMatchObject({
        ok: false,
        issue: { type: "PROFILE.STORED_DATA_INTEGRITY_MISMATCH" },
      })
      expect(
        await decodeMapachessPortableBackup(
          JSON.stringify({ ...backup, payload: tamperedPayload }),
          sha256,
        ),
      ).toMatchObject({
        ok: false,
        issue: { type: "PROFILE.BACKUP_INTEGRITY_MISMATCH" },
      })
    },
  )

  it("validates all weapon palettes with back-to-front layers and None", () => {
    const data = createInitialMapachessPlayerData()
    const unarmed = heroLayerPaths({ ...data.appearance, weapon: "none" })
    for (const style of HERO_CATALOG.weapons) {
      for (const [index, weapon] of style.variants.entries()) {
        const appearance = choosePlayerWeapon(
          data.appearance,
          style.id,
          index + 1,
        )
        expect(
          decodePlayerAppearance(
            appearance,
            data.storyProgress,
            "$.appearance",
          ),
        ).toEqual(appearance)
        expect(samePlayerAppearance(data.appearance, appearance)).toBe(
          weapon === data.appearance.weapon,
        )
        const paths = heroLayerPaths(appearance)
        if (weapon === "none") expect(paths).toEqual(unarmed)
        else {
          expect(paths).toHaveLength(8)
          expect(paths[0]).toBe(
            `profile/hero/weapon/${style.id}/${style.id}_bot/${weapon}_bot.png`,
          )
          expect(paths.slice(1, -1)).toEqual(unarmed)
          expect(paths.at(-1)).toBe(
            `profile/hero/weapon/${style.id}/${style.id}_top/${weapon}_top.png`,
          )
        }
      }
    }
    const { weapon: _weapon, ...missingWeapon } = data.appearance
    expect(() =>
      decodePlayerAppearance(missingWeapon, data.storyProgress, "$.appearance"),
    ).toThrow()
  })

  it.each(["none", "weapon5"] as const)(
    "restores saved %s equipment from an authenticated portable backup",
    async (weapon) => {
      const current = createInitialMapachessPlayerData()
      const changed = changePlayerAppearance(current, {
        ...current.appearance,
        skin: 6,
        face: 7,
        cloth: "cloth17",
        clothColor: 8,
        weapon,
        ...(weapon === "weapon5" ? { weaponPalette: 4 } : {}),
      })
      const backup = await createMapachessPortableBackup({
        playerData: changed,
        sha256,
        applicationVersion: "test",
        gddRevision: "5.0",
      })
      const decoded = await decodeMapachessPortableBackup(backup, sha256)
      expect(decoded.ok).toBe(true)
      if (!decoded.ok) throw new Error("Expected valid portable backup")
      expect(decoded.backup.payload.appearance).toEqual(changed.appearance)
    },
  )

  it("accepts appearance only after its existing durable transaction finishes", async () => {
    const store = new SerializedPlayerDataStore(
      new InMemoryDurableStoreAdapter(),
      sha256,
    )
    const actor = createActor(profileMachine, {
      input: {
        store,
        decodePortableBackup: (rawBackup) =>
          decodeMapachessPortableBackup(rawBackup, sha256),
      },
    }).start()
    await waitFor(actor, (snapshot) => snapshot.matches("ready"))
    const appearance = {
      ...DEFAULT_PLAYER_APPEARANCE,
      weapon: "weapon4" as const,
    }
    actor.send({ type: "PROFILE.APPEARANCE_SAVE_REQUESTED", appearance })
    expect(selectCurrentPlayerData(actor.getSnapshot())?.appearance).toEqual(
      DEFAULT_PLAYER_APPEARANCE,
    )
    await waitFor(actor, (snapshot) => snapshot.matches("ready"))
    expect(selectCurrentPlayerData(actor.getSnapshot())?.appearance).toEqual(
      appearance,
    )
    expect((await store.load()).current).toMatchObject({
      type: "valid",
      data: { appearance },
    })
    actor.stop()
  })
})
