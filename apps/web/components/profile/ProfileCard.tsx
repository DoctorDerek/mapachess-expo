"use client"

import cx from "classix"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import type {
  ProfileCardElements,
  ProfileCardGroupProps,
  ProfileCardTextProps,
} from "@mapachess/application-ui/home-elements"
import SharedProfileCard from "@mapachess/application-ui/profile-card"
import useCharacterExpression from "@mapachess/application-ui/use-character-expression"
import {
  profileCharacterTargets,
  type CharacterBox,
} from "@mapachess/profile/character-expression"
import type { PlayerAppearance } from "@mapachess/profile/player-appearance"
import type { MapachessPlayerData } from "@mapachess/profile/player-data"
import type { CardRatingContext } from "@mapachess/profile/rating-context"
import MedalSymbol from "@/components/presentation/MedalSymbol"
import { prepareCharacterArtPack } from "@/lib/presentation/characterArtPack"
import {
  drawCardCharacters,
  drawProfileCard,
  loadCardArtwork,
  loadImage,
  type CardInput,
} from "@/lib/presentation/profileCardArtwork"
import {
  CARD_IDLE_FRAME_MILLISECONDS,
  PROFILE_ARTWORK_HEIGHT,
  PROFILE_ARTWORK_WIDTH,
  PROFILE_CARD_HEIGHT,
  PROFILE_CARD_WIDTH,
} from "@/lib/presentation/profileCardFormat"
import loadProfileCardFont from "@/lib/presentation/profileCardTypography"
import useCharacterInput from "@/lib/presentation/useCharacterInput"
import { useMapachessCopy, useMapachessLocale } from "./MapachessLocaleProvider"

function CharacterTarget({
  bounds,
  label,
  request,
}: {
  bounds: CharacterBox
  label: string
  request: () => void
}) {
  const handlers = useCharacterInput(request)
  return (
    <foreignObject {...bounds}>
      <button
        type="button"
        aria-label={label}
        {...handlers}
        className="pointer-events-auto block size-full cursor-pointer touch-pan-y focus-visible:outline-2 focus-visible:-outline-offset-2 motion-reduce:hover:outline-2 motion-reduce:hover:-outline-offset-2 motion-reduce:active:bg-white/25"
      />
    </foreignObject>
  )
}
export function ProfileArtwork({
  input,
  exportPreview = false,
  fitStage = false,
  allowRetry = true,
  ownerRequest,
}: Readonly<{
  input: CardInput
  exportPreview?: boolean
  fitStage?: boolean
  allowRetry?: boolean
  ownerRequest?: number
}>) {
  const copy = useMapachessCopy()
  const messages = copy.interface.profileCard
  const [canMove, setCanMove] = useState(false)
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)")
    const refresh = () => setCanMove(!media.matches && !document.hidden)
    refresh()
    document.addEventListener("visibilitychange", refresh)
    media.addEventListener("change", refresh)
    return () => {
      document.removeEventListener("visibilitychange", refresh)
      media.removeEventListener("change", refresh)
    }
  }, [])
  const hero = useCharacterExpression(
    input.appearance,
    "hero",
    canMove,
    loadImage,
  )
  const animal = useCharacterExpression(
    input.appearance,
    "animal",
    canMove && input.content.animal,
    loadImage,
  )
  const poses = useRef({ hero: hero.pose, animal: animal.pose })
  const redraw = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    poses.current = { hero: hero.pose, animal: animal.pose }
    redraw.current?.()
  }, [hero.pose, animal.pose])
  const lastOwner = useRef(ownerRequest)
  useEffect(() => {
    if (ownerRequest !== lastOwner.current) {
      lastOwner.current = ownerRequest
      hero.request()
    }
  }, [ownerRequest, hero.request])
  const layout = profileCharacterTargets(input, exportPreview)

  const canvas = useRef<HTMLCanvasElement>(null)
  const [failure, setFailure] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const element = canvas.current
    if (element === null) return
    const context = element.getContext("2d")
    if (context === null) {
      setFailure(true)
      return
    }
    const motion = matchMedia("(prefers-reduced-motion: reduce)")
    let cancelled = false
    let handle: number | undefined
    let last = -1
    let cleanup: (() => void) | undefined
    setFailure(false)
    void Promise.all([
      loadCardArtwork(input, exportPreview),
      exportPreview ? loadProfileCardFont() : undefined,
    ])
      .then(([artwork, fontFamily]) => {
        if (cancelled) return
        const tick = (time: number): void => {
          handle = undefined
          if (cancelled) return
          try {
            const frame =
              input.format === "GIF" && !motion.matches
                ? Math.floor(time / CARD_IDLE_FRAME_MILLISECONDS)
                : 0
            if (frame !== last) {
              last = frame
              context.clearRect(0, 0, element.width, element.height)
              if (exportPreview)
                drawProfileCard(
                  context,
                  artwork,
                  input,
                  frame,
                  fontFamily,
                  poses.current,
                )
              else
                drawCardCharacters(
                  context,
                  artwork,
                  frame,
                  element.width,
                  element.height,
                  poses.current,
                )
            }
            if (input.format === "GIF" && !motion.matches && !document.hidden)
              handle = requestAnimationFrame(tick)
          } catch {
            cleanup?.()
            setFailure(true)
          }
        }
        const resume = (): void => {
          if (handle !== undefined) cancelAnimationFrame(handle)
          handle = undefined
          if (!document.hidden) tick(performance.now())
        }
        if (input.format === "GIF") {
          document.addEventListener("visibilitychange", resume)
          motion.addEventListener("change", resume)
          cleanup = () => {
            document.removeEventListener("visibilitychange", resume)
            motion.removeEventListener("change", resume)
          }
        }
        redraw.current = () => {
          last = -1
          resume()
        }
        tick(performance.now())
        void prepareCharacterArtPack().catch(() => undefined)
      })
      .catch(() => {
        if (!cancelled) setFailure(true)
      })
    return () => {
      cancelled = true
      redraw.current = null
      if (handle !== undefined) cancelAnimationFrame(handle)
      cleanup?.()
    }
  }, [input, exportPreview, retry])
  return (
    <>
      <span
        className={
          fitStage ? "absolute inset-0 block" : "relative block w-full"
        }
      >
        <canvas
          ref={canvas}
          width={exportPreview ? PROFILE_CARD_WIDTH : PROFILE_ARTWORK_WIDTH}
          height={exportPreview ? PROFILE_CARD_HEIGHT : PROFILE_ARTWORK_HEIGHT}
          aria-hidden="true"
          className={cx(
            "pointer-events-none block",
            !exportPreview && "[image-rendering:pixelated]",
            fitStage
              ? "absolute inset-0 h-full w-full object-contain"
              : "h-auto w-full",
          )}
        />
        {ownerRequest === undefined && !failure && (
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="pointer-events-none absolute inset-0 size-full"
          >
            <CharacterTarget
              label="Heroes99"
              bounds={layout.hero}
              request={hero.request}
            />
            {layout.animal && (
              <CharacterTarget
                label={copy.animals.opponent(input.appearance.animal)}
                bounds={layout.animal}
                request={animal.request}
              />
            )}
          </svg>
        )}
      </span>
      {failure ? (
        <span role="alert" className="block p-3 text-base">
          <span className="block">{messages.profileArtworkCouldNotLoad}</span>
          {allowRetry ? (
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="mt-2 underline"
            >
              {messages.retryArtwork}
            </button>
          ) : null}
        </span>
      ) : null}
    </>
  )
}

export default function ProfileCard({
  data,
  appearance = data.appearance,
  ratingContext = data.settings.cardRatingContext,
}: Readonly<{
  data: MapachessPlayerData
  appearance?: PlayerAppearance
  ratingContext?: CardRatingContext
}>) {
  const copy = useMapachessCopy()
  const locale = useMapachessLocale()
  return (
    <SharedProfileCard
      data={data}
      appearance={appearance}
      ratingContext={ratingContext}
      copy={copy}
      locale={locale}
      elements={webProfileCardElements}
    />
  )
}

function CardGroup({
  region,
  description,
  className,
  children,
  rating,
}: ProfileCardGroupProps) {
  const classes = cx(
    className,
    region === "card" && "[container-type:inline-size]",
    region === "body" && "min-h-[max(15rem,56cqw)]",
    region === "facts" && "p-[max(0.75rem,3cqw)]",
    region === "label" && rating && "basis-[11ch]",
    region === "artwork" &&
      "from-profile-card-mint bg-radial-[ellipse_at_50%_70%] from-66% to-transparent to-66%",
  )
  if (region === "card")
    return (
      <section aria-label={description} className={classes}>
        {children}
      </section>
    )
  if (region === "facts") return <dl className={classes}>{children}</dl>
  if (region === "label") return <dt className={classes}>{children}</dt>
  if (region === "context") return <span className={classes}>{children}</span>
  return <div className={classes}>{children}</div>
}

function CardText({ children, className, kind }: ProfileCardTextProps) {
  const classes = cx(
    className,
    kind === "label" && "text-[max(1rem,3.6cqw)]",
    kind === "value" && "text-[max(1rem,9cqw)]",
  )
  return kind === "value" ? (
    <dd className={classes}>{children}</dd>
  ) : (
    <span className={classes}>{children}</span>
  )
}

function CardArtwork({ input }: Readonly<{ input: CardInput }>) {
  return <ProfileArtwork input={input} fitStage />
}

export const webProfileCardElements: ProfileCardElements = {
  Group: CardGroup,
  Text: CardText,
  Artwork: CardArtwork,
  Medal: MedalSymbol,
}
