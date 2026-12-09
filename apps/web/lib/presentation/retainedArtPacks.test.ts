import { IDBFactory } from "fake-indexeddb"
import { afterEach, expect, it, vi } from "vitest"
import {
  retainedCharacterArt,
  retainedChessAppearance,
} from "@/lib/presentation/retainedArtPacks"

afterEach(() => vi.unstubAllGlobals())

it("replaces and removes chess releases without evicting the retained character pack", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory())
  const first = new Uint8Array([1, 2, 3]).buffer
  const next = new Uint8Array([4, 5]).buffer
  await retainedCharacterArt.write("character.pack", first)
  await retainedChessAppearance.write("first.pack", first)
  expect(await retainedChessAppearance.read("first.pack")).toEqual(first)
  await retainedChessAppearance.write("next.pack", next)
  expect(await retainedChessAppearance.read("first.pack")).toBeUndefined()
  await retainedChessAppearance.remove("first.pack")
  expect(await retainedChessAppearance.read("next.pack")).toEqual(next)
  await retainedChessAppearance.remove("next.pack")
  expect(await retainedChessAppearance.read("next.pack")).toBeUndefined()
  expect(await retainedCharacterArt.read("character.pack")).toEqual(first)
})
