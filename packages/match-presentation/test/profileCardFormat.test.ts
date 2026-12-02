import { describe, expect, it } from "vitest"
import { profileCardAnimationFrameCount } from "../src/profileCardFormat.js"

describe("personal artwork animation", () => {
  it("preserves a complete synchronized idle loop without changing pacing", () => {
    expect(profileCardAnimationFrameCount(6, 4)).toBe(12)
    expect(profileCardAnimationFrameCount(6, 1)).toBe(6)
    expect(profileCardAnimationFrameCount(6, 6)).toBe(6)
  })
})
