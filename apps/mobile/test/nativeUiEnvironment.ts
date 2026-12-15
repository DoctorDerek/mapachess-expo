import { jest } from "@jest/globals"
import type { ReactNode } from "react"

jest.mock("react-native-reanimated", () => {
  const animation = jest.requireActual<
    typeof import("react-native-reanimated")
  >("react-native-reanimated/mock")
  const { useState } = jest.requireActual<typeof import("react")>("react")
  const createMockValue = animation.useSharedValue
  return {
    ...animation,
    useSharedValue: function useStableSharedValue<Value>(initial: Value) {
      const [value] = useState(() => createMockValue(initial))
      return value
    },
  }
})
jest.mock("react-native-worklets", () =>
  jest.requireActual<typeof import("react-native-worklets")>(
    "react-native-worklets/src/mock",
  ),
)

jest.mock("expo-localization", () => ({
  useLocales: () => [{ languageTag: "en-US" }],
}))
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digestStringAsync: jest.fn(async (_algorithm: string, value: string) => {
    const { createHash } =
      jest.requireActual<typeof import("node:crypto")>("node:crypto")
    return createHash("sha256").update(value).digest("hex")
  }),
  digest: jest.fn(),
  getRandomValues: jest.fn(),
}))
