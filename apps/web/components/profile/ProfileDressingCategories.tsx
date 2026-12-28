import cx from "classix"
import { useReducedMotion } from "motion/react"
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from "react"
import useCharacterExpression from "@mapachess/application-ui/use-character-expression"
import stockfishOpponent from "@mapachess/match/stockfish-opponent"
import { HERO_ACTION_SHEET } from "@mapachess/profile/character-expression"
import { HERO_IDLE_GEOMETRY } from "@mapachess/profile/hero-catalog"
import {
  heroLayerPaths,
  type PlayerAppearance,
} from "@mapachess/profile/player-appearance"
import ChallengeAnimalPortrait from "@/components/gameplay/ChallengeAnimalPortrait"
import { preparedArtSource } from "@/lib/presentation/characterArtPack"
import {
  DRESSING_CATEGORIES,
  type DressingCategory,
} from "@/lib/presentation/dressingRoomChoices"
import { loadImage } from "@/lib/presentation/profileCardArtwork"
import useCharacterArtPack from "@/lib/presentation/useCharacterArtPack"
import useCharacterInput from "@/lib/presentation/useCharacterInput"
import { presentationAssetSource } from "@/lib/presentation/webPresentationAssets"
import { useMapachessCopy } from "./MapachessLocaleProvider"
import ProfileAction from "./ProfileAction"

function CategoryArtwork({
  category,
  draft,
  active,
  request,
}: Readonly<{
  request: number
  category: DressingCategory
  draft: PlayerAppearance
  active: boolean
}>) {
  const head = category === "Hair" || category === "Face"
  const reduced = useReducedMotion() === true
  const expression = useCharacterExpression(
    draft,
    head ? "portrait" : "hero",
    active && !reduced && category !== "Weapons" && category !== "Animal",
    loadImage,
  )
  const previous = useRef(request)
  useEffect(() => {
    if (previous.current !== request) {
      previous.current = request
      expression.request()
    }
  }, [request, expression.request])
  if (category === "Animal")
    return (
      <ChallengeAnimalPortrait
        key={draft.animal}
        opponent={stockfishOpponent(draft.animal)}
        active={active}
        request={request}
      />
    )
  const layers = heroLayerPaths(
    category === "Weapons" && draft.weapon === "none"
      ? { ...draft, weapon: "weapon1" }
      : draft,
  ).filter((path) => {
    switch (category) {
      case "Clothes":
        return true
      case "Weapons":
        return path.includes("/weapon/")
      case "Skin":
        return path.includes("/skin/")
      case "Face":
        return path.includes("/skin/") || path.includes("/face/")
      case "Hair":
        return (
          path.includes("/skin/") ||
          path.includes("/face/") ||
          path.includes("/hair/")
        )
    }
  })
  const pose = expression.pose
  return (
    <svg
      viewBox={
        head
          ? "9 0 25 17"
          : `0 0 ${HERO_IDLE_GEOMETRY.width} ${HERO_IDLE_GEOMETRY.height}`
      }
      className="size-full overflow-hidden [image-rendering:pixelated]"
    >
      {layers.map((path) => {
        const index = heroLayerPaths(draft).indexOf(path)
        const image = pose?.assets[index]
        return (
          <image
            key={path}
            href={
              image?.src ?? preparedArtSource(presentationAssetSource(path))
            }
            x={
              pose && image
                ? -pose.frame * pose.step.frameWidth +
                  (head ? 0 : -HERO_ACTION_SHEET.idleX)
                : 0
            }
            y={pose && image && !head ? -HERO_ACTION_SHEET.idleY : 0}
            width={
              image && pose
                ? pose.step.frameWidth * pose.step.sheetFrames
                : HERO_IDLE_GEOMETRY.width * HERO_IDLE_GEOMETRY.frameCount
            }
            height={
              image && pose ? pose.step.frameHeight : HERO_IDLE_GEOMETRY.height
            }
          />
        )
      })}
    </svg>
  )
}

function CategoryAction({
  children,
  onClick,
  disabled,
  ref,
  "aria-pressed": pressed,
  className,
}: Pick<
  ComponentProps<typeof ProfileAction>,
  "onClick" | "disabled" | "ref" | "aria-pressed" | "className"
> & {
  children: (request: number) => ReactNode
}) {
  const [request, setRequest] = useState(0)
  const input = useCharacterInput(() => {
    if (!disabled) setRequest((n) => n + 1)
  })
  return (
    <ProfileAction
      size="compact"
      disabled={disabled}
      ref={ref}
      aria-pressed={pressed}
      className={className}
      {...input}
      onClick={(event) => {
        if (input.onClick(event)) onClick?.(event)
      }}
    >
      {children(request)}
    </ProfileAction>
  )
}
export default function ProfileDressingCategories({
  category,
  draft,
  busy,
  active,
  selectedRef,
  onSelect,
}: Readonly<{
  category: DressingCategory
  draft: PlayerAppearance
  busy: boolean
  active: boolean
  selectedRef: Ref<HTMLButtonElement>
  onSelect: (category: DressingCategory) => void
}>) {
  const copy = useMapachessCopy()
  useCharacterArtPack(active)
  return (
    <div
      role="group"
      aria-label={copy.interface.profileDressingRoom.appearanceCategories}
      className="flex flex-wrap gap-3 p-1 pb-2"
    >
      {DRESSING_CATEGORIES.map((name) => (
        <CategoryAction
          key={name}
          disabled={busy}
          ref={category === name ? selectedRef : undefined}
          aria-pressed={category === name}
          onClick={() => onSelect(name)}
          className={cx(
            "shadow-mapachess-raised flex grow basis-36 flex-wrap items-center justify-center gap-2 px-2! xl:basis-[6em]",
            name === "Animal" ? "min-w-min xl:min-w-0" : "min-w-0",
            category === name
              ? "bg-mapachito-blue shadow-mapachito-deep-cyan"
              : "bg-mapachito-violet shadow-mapachito-raspberry",
          )}
        >
          {(request) => (
            <>
              <span
                aria-hidden="true"
                className={cx(
                  "pointer-events-none relative block shrink-0 overflow-clip xl:hidden",
                  name !== "Animal" && "size-12",
                )}
              >
                <CategoryArtwork
                  category={name}
                  draft={draft}
                  active={active}
                  request={request}
                />
              </span>
              <span className="max-w-full min-w-0 wrap-anywhere">
                {copy.profile.dressing.categories[name]}
              </span>
            </>
          )}
        </CategoryAction>
      ))}
    </div>
  )
}
