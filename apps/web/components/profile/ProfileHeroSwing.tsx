import { useLayoutEffect, useRef } from "react"
import type { CharacterPose } from "@mapachess/application-ui/use-character-expression"
import type { CharacterBox } from "@mapachess/profile/character-expression"

export default function ProfileHeroSwing({
  pose,
  placement,
  width,
  height,
  escapeCard,
}: Readonly<{
  pose: CharacterPose<HTMLImageElement>
  placement: CharacterBox
  width: number
  height: number
  escapeCard: boolean
}>) {
  const layer = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const element = layer.current
    if (
      !escapeCard ||
      !element?.showPopover ||
      !CSS.supports("top", "anchor(top)")
    )
      return
    element.popover = "manual"
    element.showPopover()
    return () => {
      element.hidePopover()
      element.removeAttribute("popover")
    }
  }, [escapeCard])
  const { step, frame, assets } = pose
  return (
    <span
      ref={layer}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 block overflow-visible border-0 bg-transparent p-0 [position-anchor:var(--hero-anchor)] backdrop:pointer-events-none [&:popover-open]:fixed [&:popover-open]:inset-auto [&:popover-open]:top-[anchor(top)] [&:popover-open]:left-[anchor(left)] [&:popover-open]:m-0 [&:popover-open]:h-[anchor-size(height)] [&:popover-open]:w-[anchor-size(width)]"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block size-full overflow-visible [image-rendering:pixelated]"
      >
        <svg
          x={placement.x}
          y={placement.y}
          width={placement.width}
          height={placement.height}
          viewBox={`${frame * step.frameWidth} 0 ${step.frameWidth} ${step.frameHeight}`}
          className="overflow-hidden"
        >
          {assets.map((image) => (
            <image
              key={image.src}
              href={image.src}
              width={image.naturalWidth}
              height={image.naturalHeight}
            />
          ))}
        </svg>
      </svg>
    </span>
  )
}
