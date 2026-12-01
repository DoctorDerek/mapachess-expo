import type { CharacterPose } from "@mapachess/application-ui/use-character-expression"
import loadCatalog from "@mapachess/localization/catalog"
import type { SpriteAnimationDefinition } from "@mapachess/match-presentation/presentation-asset-manifest"
import { profileCardCharacterLayout } from "@mapachess/match-presentation/profile-card-format"
import {
  characterStepPlacement,
  type CharacterBox,
  type ProfileCharacter,
} from "@mapachess/profile/character-expression"
import heroArtworkBounds from "@mapachess/profile/hero-artwork-bounds"
import { HERO_IDLE_GEOMETRY } from "@mapachess/profile/hero-catalog"
import { heroLayerPaths } from "@mapachess/profile/player-appearance"
import type { CardInput } from "@mapachess/profile/profile-card-model"
import { resolveArtSource } from "./characterArtPack"
import medalArtworkSource from "./medalArtwork"
import {
  PROFILE_CARD_HEIGHT,
  PROFILE_CARD_LAYOUT,
  PROFILE_CARD_WIDTH,
} from "./profileCardFormat"
import {
  PROFILE_CARD_FALLBACK_FONT,
  PROFILE_CARD_TYPOGRAPHY,
} from "./profileCardTypography"
import resolveWebOpponentPresentation from "./webOpponentPresentation"
import {
  LICENSED_PRESENTATION_ASSETS_ENABLED,
  presentationAssetSource,
} from "./webPresentationAssets"

export {
  cardFacts,
  INITIAL_CARD_CONTENT,
} from "@mapachess/profile/profile-card-model"
export type {
  CardContent,
  CardFacts,
  CardInput,
} from "@mapachess/profile/profile-card-model"
export type CardArtwork = Readonly<{
  palette: Readonly<{
    blue: string
    cyan: string
    mint: string
    yellow: string
    ink: string
    white: string
  }>
  hero: readonly HTMLImageElement[]
  medal: HTMLImageElement | null
  heroBounds: ReturnType<typeof heroArtworkBounds>
  animal: Readonly<{
    image: HTMLImageElement
    animation: SpriteAnimationDefinition<string>
  }> | null
}>
const images = new Map<string, Promise<HTMLImageElement>>()
export function loadImage(path: string): Promise<HTMLImageElement> {
  const cached = images.get(path)
  if (cached !== undefined) return cached
  const ready = resolveArtSource(path)
    .then(async (source) => {
      const image = new Image()
      image.src = source
      await image.decode()
      return image
    })
    .catch((error) => {
      if (images.get(path) === ready) images.delete(path)
      throw error
    })
  if (images.size >= 96) images.delete(images.keys().next().value ?? "")
  images.set(path, ready)
  return ready
}
export async function loadCardArtwork(
  { appearance, content, facts }: CardInput,
  fullCard = true,
): Promise<CardArtwork> {
  if (!LICENSED_PRESENTATION_ASSETS_ENABLED)
    throw new Error("Licensed profile artwork is unavailable in this build.")
  const presentation = resolveWebOpponentPresentation(appearance.animal)
  if (presentation.kind !== "sprite")
    throw new Error("Selected animal artwork is unavailable.")
  const animation = presentation.steps[0].animation
  const theme = getComputedStyle(document.documentElement)
  const palette = {
    blue: theme.getPropertyValue("--color-profile-card-blue").trim(),
    cyan: theme.getPropertyValue("--color-profile-card-cyan").trim(),
    mint: theme.getPropertyValue("--color-profile-card-mint").trim(),
    yellow: theme.getPropertyValue("--color-profile-card-yellow").trim(),
    ink: theme.getPropertyValue("--color-profile-card-ink").trim(),
    white: theme.getPropertyValue("--color-mapachito-white").trim(),
  }
  if (Object.values(palette).some((color) => color === ""))
    throw new Error("Profile card colors are unavailable.")
  const [hero, animal, medal] = await Promise.all([
    Promise.all(
      heroLayerPaths(appearance).map((path) =>
        loadImage(presentationAssetSource(path)),
      ),
    ),
    content.animal
      ? loadImage(animation.sourceId).then((image) => ({ image, animation }))
      : null,
    fullCard && (content.standard || content.chess960)
      ? loadImage(medalArtworkSource(facts.ratingContext.assistance))
      : null,
  ])
  return {
    palette,
    hero,
    medal,
    heroBounds: heroArtworkBounds(appearance, fullCard ? "share" : "portrait"),
    animal,
  }
}

type LivePoses = Partial<
  Record<ProfileCharacter, CharacterPose<HTMLImageElement> | null>
>
function drawExpression(
  context: CanvasRenderingContext2D,
  pose: CharacterPose<HTMLImageElement>,
  target: CharacterBox,
  idleWidth: number,
) {
  const { step, assets, frame } = pose
  const b = step.source
  const dest = characterStepPlacement(step, target, idleWidth)
  for (const image of assets)
    context.drawImage(
      image,
      frame * step.frameWidth + b.x,
      b.y,
      b.width,
      b.height,
      dest.x,
      dest.y,
      dest.width,
      dest.height,
    )
}
export function drawCardCharacters(
  context: CanvasRenderingContext2D,
  artwork: CardArtwork,
  frame: number,
  width: number,
  height: number,
  poses?: LivePoses,
): void {
  context.imageSmoothingEnabled = false
  const bounds = artwork.heroBounds
  const layout = profileCardCharacterLayout({
    width,
    height,
    heroBounds: bounds,
    animalBounds:
      artwork.animal === null
        ? null
        : {
            width: artwork.animal.animation.geometry.visibleWidth,
            height: artwork.animal.animation.geometry.visibleHeight,
          },
  })
  context.fillStyle = artwork.palette.blue
  context.globalAlpha = 0.28
  context.beginPath()
  context.ellipse(
    layout.ground.x,
    layout.ground.y,
    layout.ground.radiusX,
    layout.ground.radiusY,
    0,
    0,
    Math.PI * 2,
  )
  context.fill()
  context.globalAlpha = 1
  if (poses?.hero)
    drawExpression(context, poses.hero, layout.hero, bounds.width)
  else
    for (const image of artwork.hero)
      context.drawImage(
        image,
        (frame % HERO_IDLE_GEOMETRY.frameCount) * HERO_IDLE_GEOMETRY.width +
          bounds.x,
        bounds.y,
        bounds.width,
        bounds.height,
        layout.hero.x,
        layout.hero.y,
        layout.hero.width,
        layout.hero.height,
      )
  if (artwork.animal !== null && layout.animal !== null) {
    const { image, animation } = artwork.animal
    const g = animation.geometry
    if (poses?.animal)
      drawExpression(context, poses.animal, layout.animal, g.visibleWidth)
    else
      context.drawImage(
        image,
        (frame % animation.frameCount) * g.frameWidth + g.visibleX,
        g.visibleY,
        g.visibleWidth,
        g.visibleHeight,
        layout.animal.x,
        layout.animal.y,
        layout.animal.width,
        layout.animal.height,
      )
  }
}

export function drawProfileCard(
  context: CanvasRenderingContext2D,
  artwork: CardArtwork,
  input: CardInput,
  frame: number,
  fontFamily = PROFILE_CARD_FALLBACK_FONT,
  poses?: LivePoses,
): void {
  const width = PROFILE_CARD_WIDTH
  const height = PROFILE_CARD_HEIGHT
  const { palette } = artwork
  const typography = PROFILE_CARD_TYPOGRAPHY
  const layout = PROFILE_CARD_LAYOUT
  const { content, facts } = input
  const catalog = loadCatalog(input.locale ?? "en")
  const copy = catalog.profile
  const ratingContext = facts.ratingContext
  const hasFacts = content.level || content.standard || content.chess960
  const factsWidth = hasFacts ? layout.factsWidth : 0
  const invitationHeight = layout.invitationHeight
  const pictureHeight = height - invitationHeight
  context.fillStyle = palette.cyan
  context.fillRect(0, 0, width, height)
  context.fillStyle = palette.mint
  context.beginPath()
  context.ellipse(
    width * 0.71,
    pictureHeight * 0.73,
    width * 0.4,
    pictureHeight * 0.69,
    0,
    Math.PI,
    Math.PI * 2,
  )
  context.lineTo(width, pictureHeight)
  context.lineTo(factsWidth, pictureHeight)
  context.fill()
  context.fillStyle = palette.blue
  context.fillRect(
    factsWidth,
    pictureHeight * 0.91,
    width - factsWidth,
    pictureHeight * 0.09,
  )
  context.save()
  context.translate(factsWidth, 0)
  drawCardCharacters(
    context,
    artwork,
    frame,
    width - factsWidth,
    pictureHeight,
    poses,
  )
  context.restore()
  if (hasFacts) {
    context.fillStyle = palette.yellow
    context.fillRect(0, 0, factsWidth, pictureHeight)
    const items = [
      ...(content.level
        ? [{ kind: "level", value: facts.level, label: copy.level }]
        : []),
      ...(content.standard
        ? [
            {
              value: facts.standard,
              kind: "rating",
              label: copy.ratingLabel.standard,
            },
          ]
        : []),
      ...(content.chess960
        ? [
            {
              value: facts.chess960,
              kind: "rating",
              label: copy.ratingLabel.chess960,
            },
          ]
        : []),
    ]
    context.fillStyle = palette.ink
    context.textAlign = "left"
    context.textBaseline = "middle"
    const left = layout.factsInset
    const available = factsWidth - left * 2
    context.font = `${typography.label.weight} ${typography.label.size}px ${fontFamily}`
    const widestLabel = Math.max(
      ...items.map(({ label }) => context.measureText(label).width),
    )
    const labelFontSize =
      typography.label.size * Math.min(1, available / widestLabel)
    items.forEach(({ value, label, kind }, index) => {
      const center = (pictureHeight * (index + 0.5)) / items.length
      context.font = `${typography.label.weight} ${labelFontSize}px ${fontFamily}`
      if (kind === "level") {
        context.fillText(label, left, center)
        const labelWidth =
          context.measureText(label).width + layout.levelLabelGap
        context.font = `${typography.value.weight} ${typography.value.size}px ${fontFamily}`
        context.fillText(
          String(value),
          left + labelWidth,
          center,
          available - labelWidth,
        )
        return
      }
      context.fillText(label, left, center + layout.ratingLabelOffset)
      context.font = `${typography.category.weight} ${typography.category.size}px ${fontFamily}`
      const medalWidth =
        artwork.medal === null ? 0 : layout.medalSize + layout.medalGap
      if (artwork.medal !== null) {
        context.save()
        context.imageSmoothingEnabled = true
        context.drawImage(
          artwork.medal,
          left,
          center + layout.categoryOffset - layout.medalSize / 2,
          layout.medalSize,
          layout.medalSize,
        )
        context.restore()
      }
      context.fillText(
        copy.cardRatingContext(
          catalog.gameplay.clock.category[ratingContext.category],
          catalog.shared.story.medals[ratingContext.assistance],
        ),
        left + medalWidth,
        center + layout.categoryOffset,
        available - medalWidth,
      )
      context.font = `${typography.value.weight} ${typography.value.size}px ${fontFamily}`
      context.fillText(
        String(value),
        left,
        center + layout.ratingValueOffset,
        available,
      )
    })
  }
  context.fillStyle = palette.ink
  context.fillRect(0, pictureHeight, width, invitationHeight)
  context.fillStyle = palette.white
  context.textAlign = "center"
  context.textBaseline = "middle"
  context.font = `${typography.invitation.weight} ${typography.invitation.size}px ${fontFamily}`
  context.fillText(
    copy.playFree,
    width / 2,
    pictureHeight + invitationHeight / 2,
  )
}
