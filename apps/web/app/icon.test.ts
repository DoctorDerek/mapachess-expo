import { expect, it } from "vitest"
import Icon, { contentType, size } from "./icon"

it("renders the declared 64-pixel PNG through the production icon renderer", async () => {
  const response = Icon()
  expect(response.headers.get("content-type")).toBe(contentType)
  const data = await response.arrayBuffer()
  expect([...new Uint8Array(data, 0, 8)]).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ])
  const info = new DataView(data)
  expect([info.getUint32(16), info.getUint32(20)]).toEqual([
    size.width,
    size.height,
  ])
})

it("ships the same square Mapachess mark for each standalone install icon", async () => {
  const { default: manifest } = await import("./manifest")
  const { GET, generateStaticParams } =
    await import("./install-icon/[size]/route")
  expect(manifest()).toMatchObject({
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    name: "Mapachess",
  })
  const routes = generateStaticParams()
  expect(routes.map((item) => item.size)).toEqual(["192", "512"])
  for (const item of routes) {
    const src = "/install-icon/" + item.size
    expect(manifest().icons).toContainEqual({
      src,
      sizes: item.size + "x" + item.size,
      type: "image/png",
    })
    const response = await GET(new Request("https://mapachess.test" + src), {
      params: Promise.resolve(item),
    })
    expect(response.headers.get("content-type")).toBe(contentType)
    const image = new DataView(await response.arrayBuffer())
    expect([image.getUint32(16), image.getUint32(20)]).toEqual([
      Number(item.size),
      Number(item.size),
    ])
  }
  const missing = await GET(
    new Request("https://mapachess.test/install-icon/17"),
    { params: Promise.resolve({ size: "17" }) },
  )
  expect(missing.status).toBe(404)
})
