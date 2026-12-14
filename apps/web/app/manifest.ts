import type { MetadataRoute } from "next"
import { installIconPath, installIconSizes } from "@/lib/offline/installedGame"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Mapachess",
    short_name: "Mapachess",
    display: "standalone",
    scope: "/",
    start_url: "/",
    icons: installIconSizes.map((edge) => ({
      src: installIconPath(edge),
      sizes: `${edge}x${edge}`,
      type: "image/png",
    })),
  }
}
