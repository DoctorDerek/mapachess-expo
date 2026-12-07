import { IDBFactory, IDBObjectStore } from "fake-indexeddb"
import { afterEach, expect, it, vi } from "vitest"
import createRetainedRelease from "@/lib/offline/createRetainedRelease"

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it("rolls back a failed replacement without clearing the last verified release or a sibling store", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory())
  const art = createRetainedRelease("art", "release", (value) => value)
  const program = createRetainedRelease("engine", "release", (value) => value)
  await art.write("board", "retained")
  await program.write("first", { loader: 1, binary: 2 })
  await expect(
    program.write("second", { loader: 3, binary: Symbol("uncloneable") }),
  ).rejects.toMatchObject({ name: "DataCloneError" })
  expect(await program.read("first")).toEqual({ loader: 1, binary: 2 })
  expect(await program.read("second")).toBeUndefined()
  expect(await art.read("board")).toBe("retained")
})

it("reports a transaction abort after the write request succeeds and keeps the previous pair", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory())
  const program = createRetainedRelease("engine", "release", (value) => value)
  await program.write("previous", [1, 2])
  const put = IDBObjectStore.prototype.put
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(function (
    this: IDBObjectStore,
    value,
    key,
  ) {
    const request = put.call(this, value, key)
    request.onsuccess = () => this.transaction.abort()
    return request
  })
  await expect(program.write("current", [3, 4])).rejects.toThrow(/interrupted/)
  expect(await program.read("current")).toBeUndefined()
  expect(await program.read("previous")).toEqual([1, 2])
})
