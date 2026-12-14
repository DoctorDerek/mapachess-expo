import { createHash, randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import { createSerwistRoute } from "@serwist/turbopack"
import { CHARACTER_PACK_ROOT } from "@/assets/characterArtPaths"
import { CHESS_APPEARANCE_PACK_ROOT } from "@/assets/chessAppearancePaths"
import { installIconPath, installIconSizes } from "@/lib/offline/installedGame"
import { finalizedAfterPrerender } from "@/lib/offline/partitionOfflineAssets"

const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? randomUUID()
const route = createSerwistRoute({
  swSrc: "app/sw.ts",
  useNativeEsbuild: true,
  esbuildOptions: { sourcemap: false },
  globPatterns: [
    ".next/static/**/*.{js,css,woff2,png,svg,webp}",
    "public/generated/first-arrival/*.{png,riv,wasm}",
    "public/generated/presentation-assets/coach/**/*.{png,svg,webp}",
    `public${CHARACTER_PACK_ROOT}/*.pack`,
    `public${CHESS_APPEARANCE_PACK_ROOT}/*.pack`,
    "public/input-prompts/**/*.{png,svg}",
  ],
  manifestTransforms: [
    async (entries) => ({
      manifest: await Promise.all(
        entries.map(async (entry) =>
          finalizedAfterPrerender(entry.url)
            ? entry
            : {
                ...entry,
                integrity:
                  "sha256-" +
                  createHash("sha256")
                    .update(await readFile(entry.url))
                    .digest("base64"),
              },
        ),
      ),
      warnings: [],
    }),
  ],
  additionalPrecacheEntries: [
    "/",
    "/icon",
    "/manifest.webmanifest",
    ...installIconSizes.map(installIconPath),
  ].map((url) => ({ url, revision })),
})
export const dynamic = "force-static"
export const revalidate = false
export const GET = (request: Request) => {
  if (!process.env.MAPACHESS_CHESS_APPEARANCE)
    throw new Error(
      "Prepare the chess appearance pack before building the offline worker.",
    )
  return route.GET(request, { params: Promise.resolve({ path: "sw.js" }) })
}
