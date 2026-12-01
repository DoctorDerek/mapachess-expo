import { expect, it } from "vitest"
import loadCatalog from "@mapachess/localization/catalog"
import { legacyWeaponChoices } from "../src/dressingRoomChoices.js"
import createInitialMapachessPlayerData from "../src/playerData.js"
import {
  createMapachessPortableBackup,
  decodeMapachessPortableBackup,
} from "../src/portableBackup.js"
import {
  decodeStoredPlayerData,
  encodeStoredPlayerData,
} from "../src/storedPlayerData.js"
import { sha256 } from "./profileTestSupport.js"

it.each([
  [
    19,
    "weapon3",
    "91bdf4624a36efdf2685f94820e6e54a4c6df36b67ac364ba5fc0ae9bc28dda3",
    "weapon5",
    1,
    false,
  ],
  [
    19,
    "weapon5_c1",
    "0021f675018c7b2a4e8a0191b9f2772307220a370dab7cc8e2b166d9d65391fe",
    "weapon3",
    undefined,
    false,
  ],
  [
    19,
    "weapon5_c4",
    "3ba55a5c0a3ebe0fe520ca26a1513a2bec146e4cc19afafcf3bc17ff7af14a79",
    "weapon5",
    4,
    true,
  ],
  [
    20,
    "weapon3",
    "30694c78d6567c0aad8fc796c3b290937eef1f3dc73f1bafb413c88cf7baee71",
    "weapon3",
    undefined,
    true,
  ],
  [
    20,
    "weapon5_c4",
    "b3f29de3941ef5055a0362078114e16de847ef3c171816b8309f05d642071d65",
    "weapon5",
    4,
    true,
  ],
] as const)(
  "restores authenticated schema %i %s from both local storage and JSON",
  async (schemaVersion, savedWeapon, payloadHash, weapon, palette, pending) => {
    const base = createInitialMapachessPlayerData()
    const envelope = {
      formatVersion: 1,
      saveSchemaVersion: schemaVersion,
      payload: {
        ...base,
        schemaVersion,
        appearance: { ...base.appearance, weapon: savedWeapon },
      },
      integrity: { algorithm: "SHA-256", payloadHash },
    }
    const local = await decodeStoredPlayerData(
      JSON.stringify({ ...envelope, format: "mapachess-stored-player-data" }),
      sha256,
    )
    const backup = await decodeMapachessPortableBackup(
      JSON.stringify({
        ...envelope,
        format: "mapachess-portable-backup",
        applicationVersion: "0.1.0",
        gddRevision: "test",
      }),
      sha256,
    )
    if (!local.ok || !backup.ok)
      throw new Error("Released weapon fixture should authenticate")
    expect(backup.backup.payload).toEqual(local.data)
    const current = local.data.appearance
    expect(current.weapon).toBe(weapon)
    expect(current.weaponPalette).toBe(palette)
    expect(current.weaponChoicePending).toBe(pending || undefined)
    expect(
      await decodeStoredPlayerData(
        await encodeStoredPlayerData(local.data, sha256),
        sha256,
      ),
    ).toEqual(local)
    const choices = legacyWeaponChoices(
      current,
      loadCatalog("en").profile.dressing,
    )
    expect(choices).toHaveLength(pending ? 2 : 0)
    if (pending)
      expect(choices.map((choice) => choice.appearance.weapon)).toEqual(
        weapon === "weapon3" ? ["weapon5", "weapon3"] : ["weapon3", "weapon5"],
      )
    for (const appearance of [
      current,
      ...choices.map((choice) => choice.appearance),
    ]) {
      const data = { ...local.data, appearance }
      const exported = await createMapachessPortableBackup({
        playerData: data,
        sha256,
        applicationVersion: "test",
        gddRevision: "test",
      })
      const restored = await decodeMapachessPortableBackup(exported, sha256)
      expect(restored).toMatchObject({ ok: true, backup: { payload: data } })
      if (appearance !== current)
        expect(appearance.weaponChoicePending).toBeUndefined()
    }
  },
)
