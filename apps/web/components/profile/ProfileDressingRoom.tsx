"use client"

import cx from "classix"
import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import type { PlayerAppearance } from "@mapachess/profile/player-appearance"
import type { MapachessPlayerData } from "@mapachess/profile/player-data"
import type { CardRatingContext } from "@mapachess/profile/rating-context"
import {
  focusInput,
  inputFocusTarget,
  isInputVisible,
} from "@/lib/input/webFocusNavigation"
import dressingRoomChoices, {
  type DressingCategory,
} from "../../lib/presentation/dressingRoomChoices"
import {
  cardFacts,
  INITIAL_CARD_CONTENT,
} from "../../lib/presentation/profileCardArtwork"
import { useMapachessCopy, useMapachessLocale } from "./MapachessLocaleProvider"
import PlayerAnimalChoices from "./PlayerAnimalChoices"
import ProfileAction from "./ProfileAction"
import ProfileAppearanceChoice from "./ProfileAppearanceChoice"
import ProfileCard, { ProfileArtwork } from "./ProfileCard"
import ProfileCardRatingChoices from "./ProfileCardRatingChoices"
import ProfileDressingCategories from "./ProfileDressingCategories"

export default function ProfileDressingRoom({
  active,
  heading,
  data,
  draft,
  ratingContext,
  onRatingContextChanged,
  dirty,
  busy,
  failed,
  onChange,
  onSave,
  onCancel,
  onShare,
  onRetry,
  editingCategory,
  onChooseCategory,
  onCloseCategories,
}: Readonly<{
  heading?: ReactNode
  active: boolean
  data: MapachessPlayerData
  draft: PlayerAppearance
  ratingContext: CardRatingContext
  onRatingContextChanged: (context: CardRatingContext) => void
  dirty: boolean
  busy: boolean
  failed: boolean
  onChange: (appearance: PlayerAppearance) => void
  onSave: () => void
  onCancel: () => void
  onShare: () => void
  onRetry: () => void
  editingCategory: boolean
  onChooseCategory: () => void
  onCloseCategories: () => void
}>) {
  const copy = useMapachessCopy()
  const locale = useMapachessLocale()
  const messages = copy.interface.profileDressingRoom
  const dressing = copy.profile.dressing
  const [category, setCategory] = useState<DressingCategory>("Clothes")
  const choices = dressingRoomChoices(category, draft, dressing)
  const choosingAnimal = category === "Animal"
  const hasColors = choices.colors.length > 0
  const categoryName = dressing.categories[category]
  const selectedCategory = useRef<HTMLButtonElement>(null)
  const categoryHeading = useRef<HTMLHeadingElement>(null)
  const choicePane = useRef<HTMLDivElement>(null)
  const choiceScrollTop = useRef(0)
  const revealedCategory = useRef<DressingCategory | null>(null)

  useLayoutEffect(() => {
    if (!active || !editingCategory) return
    categoryHeading.current?.focus({ preventScroll: true })
    if (selectedCategory.current && isInputVisible(selectedCategory.current))
      return
    const pane = choicePane.current
    if (!pane) return
    if (revealedCategory.current === category) {
      if (pane.scrollTop === 0) pane.scrollTop = choiceScrollTop.current
      return
    }
    revealedCategory.current = category
    const equipped = pane.querySelector<HTMLElement>(
      'button[aria-pressed="true"], input[type="radio"]:checked',
    )
    if (equipped)
      inputFocusTarget(equipped).scrollIntoView({
        block: "nearest",
        inline: "nearest",
      })
    choiceScrollTop.current = pane.scrollTop
  }, [editingCategory, active, category])

  useLayoutEffect(() => {
    if (
      !editingCategory &&
      revealedCategory.current &&
      selectedCategory.current
    )
      focusInput(selectedCategory.current)
  }, [editingCategory])

  return (
    <div className="grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto]">
      <div
        className={cx(
          editingCategory && "[&>header]:sr-only xl:[&>header]:not-sr-only",
        )}
      >
        {heading}
      </div>
      <div
        className={cx(
          "min-h-0 min-w-0 overscroll-contain px-1 pb-3 xl:grid xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:gap-8 xl:overflow-hidden",
          editingCategory
            ? "overflow-hidden max-xl:mx-auto max-xl:w-full max-xl:max-w-xl max-xl:pb-0"
            : "overflow-y-auto max-xl:scroll-py-2",
        )}
      >
        <div
          className={cx(
            "min-h-0 min-w-0 px-1 pb-3 xl:block xl:overflow-y-auto",
            editingCategory && "hidden",
          )}
        >
          <ProfileCard
            data={data}
            appearance={draft}
            ratingContext={ratingContext}
          />
          <ProfileCardRatingChoices
            ratingContext={ratingContext}
            onChange={onRatingContextChanged}
            disabled={busy}
          />
        </div>
        <div
          className={cx(
            "min-h-0 min-w-0 gap-3 xl:flex xl:h-full xl:flex-col",
            editingCategory &&
              "flex h-full flex-col max-xl:gap-1 max-xl:overflow-y-auto",
          )}
        >
          <div className={cx("xl:block", editingCategory && "hidden")}>
            <h2 className="my-3 font-bold xl:hidden">
              {messages.customizeAppearance}
            </h2>
            <ProfileDressingCategories
              category={category}
              draft={draft}
              busy={busy}
              active={active}
              selectedRef={selectedCategory}
              onSelect={(name) => {
                setCategory(name)
                onChooseCategory()
              }}
            />
          </div>
          <h2
            ref={categoryHeading}
            tabIndex={-1}
            className={cx(
              "order-1 shrink-0 font-bold outline-none max-xl:pl-1 max-xl:text-base max-xl:leading-tight max-xl:font-black xl:mb-2 xl:block xl:px-1",
              !editingCategory && "hidden",
            )}
          >
            {categoryName}
          </h2>
          <div
            key={category}
            className={cx(
              "order-3 min-w-0 flex-1 gap-1 xl:contents",
              choosingAnimal ? "flex-wrap" : "flex-col",
              editingCategory ? "flex" : "hidden",
            )}
          >
            <div
              className={cx(
                "flex min-h-30 gap-1 xl:contents",
                choosingAnimal ? "grow basis-52" : "shrink-0",
              )}
            >
              <div
                className={cx(
                  "from-profile-card-cyan to-profile-card-mint relative rounded-lg bg-linear-to-b xl:hidden",
                  hasColors ? "min-w-24 flex-1" : "w-full",
                )}
              >
                <ProfileArtwork
                  input={{
                    locale,
                    appearance: draft,
                    facts: cardFacts(data, ratingContext),
                    content: INITIAL_CARD_CONTENT,
                    format: "GIF",
                  }}
                  fitStage
                />
              </div>
              {hasColors ? (
                <div
                  role="group"
                  aria-label={dressing.choices(categoryName)}
                  className="flex w-2/3 max-w-56 min-w-1/2 flex-col justify-center gap-1 xl:order-2 xl:w-auto xl:max-w-none xl:min-w-0 xl:shrink-0 xl:flex-row xl:items-center xl:gap-2 xl:px-1 xl:pb-1"
                >
                  <span className="text-sm leading-tight font-bold xl:text-base">
                    {messages.color}
                  </span>
                  <div className="flex flex-wrap justify-center gap-1 xl:flex-1 xl:gap-2">
                    {choices.colors.map((choice) => (
                      <ProfileAppearanceChoice
                        key={choice.label}
                        choice={choice}
                        data={data}
                        disabled={busy}
                        onChange={onChange}
                        compact
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            <div
              ref={choicePane}
              onScroll={(event) => {
                if (active && editingCategory)
                  choiceScrollTop.current = event.currentTarget.scrollTop
              }}
              className={cx(
                "order-3 min-w-0 flex-1 scroll-py-1 overflow-y-auto overscroll-contain max-xl:contain-size xl:min-h-0 xl:px-1 xl:py-2",
                choosingAnimal
                  ? "max-xl:min-h-2/3 max-xl:basis-52"
                  : "min-h-26",
              )}
            >
              {choosingAnimal ? (
                <PlayerAnimalChoices
                  presentation="dialog"
                  active={active}
                  disabled={busy}
                  onSelected={(animal) => onChange({ ...draft, animal })}
                  selectedId={draft.animal}
                  storyProgress={data.storyProgress}
                />
              ) : (
                <div
                  role="group"
                  aria-label={dressing.selection(categoryName)}
                  className="flex grid-cols-[repeat(auto-fit,minmax(min(6rem,100%),1fr))] flex-wrap justify-center xl:grid xl:gap-3 xl:px-1 xl:pt-1"
                >
                  {choices.styles.map((choice) => (
                    <div
                      key={choice.label}
                      className="w-1/3 max-w-32 min-w-fit p-1 xl:contents"
                    >
                      <ProfileAppearanceChoice
                        choice={choice}
                        data={data}
                        disabled={busy}
                        onChange={onChange}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <footer
        className={cx(
          "grid min-w-0 gap-3 px-1 pt-3 pb-2",
          editingCategory &&
            "max-xl:mx-auto max-xl:w-full max-xl:max-w-xl max-xl:py-1.5",
        )}
      >
        {editingCategory ? (
          <ProfileAction
            size="compact"
            disabled={busy}
            onClick={onCloseCategories}
            className="bg-mapachito-violet shadow-mapachess-raised shadow-mapachito-raspberry text-balance max-xl:min-h-11 max-xl:px-2 max-xl:py-1 max-xl:text-sm max-xl:leading-none xl:hidden"
          >
            {messages.backToCategories}
          </ProfileAction>
        ) : null}
        {failed ? (
          <p role="alert">{messages.appearanceCouldNotBeSavedLocallyYour}</p>
        ) : null}
        <p role="status" className="sr-only">
          {dirty ? dressing.unsaved : dressing.saved}
        </p>
        <div
          className={cx(
            "flex flex-wrap items-stretch gap-1 *:min-w-min *:flex-1 xl:ml-auto xl:w-3/5",
            editingCategory &&
              "max-xl:gap-x-2 max-xl:gap-y-3 max-xl:*:min-h-11 max-xl:*:py-1 max-xl:*:leading-tight",
          )}
        >
          <ProfileAction
            size="compact"
            className="bg-mapachito-charcoal shadow-mapachess-raised shadow-mapachito-violet"
            onClick={onCancel}
            disabled={busy}
            aria-label={messages.cancelChanges}
          >
            {messages.cancel}
          </ProfileAction>
          <ProfileAction
            size="compact"
            className="bg-mapachito-blue shadow-mapachess-raised shadow-mapachito-deep-cyan"
            onClick={onShare}
            disabled={busy}
            aria-label={messages.shareProfileCard}
          >
            {messages.share}
          </ProfileAction>
          <ProfileAction
            size="compact"
            className="bg-mapachito-violet shadow-mapachess-raised shadow-mapachito-raspberry"
            onClick={failed ? onRetry : onSave}
            disabled={busy || (!dirty && !failed)}
            aria-label={failed ? messages.retrySave : messages.saveAppearance}
          >
            {failed
              ? messages.retrySave
              : busy
                ? dressing.saving
                : messages.save}
          </ProfileAction>
        </div>
      </footer>
    </div>
  )
}
