import { installIconSizes } from "@/lib/offline/installedGame"
import renderMapachessIcon from "@/lib/offline/renderMapachessIcon"

export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams() {
  return installIconSizes.map((edge) => ({ size: String(edge) }))
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const { size } = await params
  const edge = installIconSizes.find((value) => String(value) === size)
  return edge ? renderMapachessIcon(edge) : new Response(null, { status: 404 })
}
