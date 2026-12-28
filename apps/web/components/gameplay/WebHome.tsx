import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type Ref,
} from "react"
import Home from "@mapachess/application-ui/home"
import type { DurableMatchRecord } from "@mapachess/match/durable-match-record"
import webHomeElements from "./WebHomeElements"

type Props = Omit<
  ComponentProps<typeof Home<Ref<HTMLButtonElement>>>,
  "elements" | "resumePresentation"
> & {
  match: DurableMatchRecord | null
}

export default function WebHome({
  match,
  state,
  commands,
  copy,
  locale,
  settingsFocusTarget,
}: Props) {
  const surface = useRef<HTMLDivElement>(null)
  const [first, setFirst] = useState(false)
  const matchId = match?.matchId
  const restoreFocus = useRef(false)
  useLayoutEffect(() => {
    const root = surface.current
    if (!matchId || !root) return
    const play = root.querySelector<HTMLElement>('[data-home-region="play"]')
    const profile = root.querySelector<HTMLElement>(
      '[data-home-region="profile"]',
    )
    const resume = root.querySelector<HTMLElement>("[data-saved-match]")
    if (!play || !profile || !resume) return
    if (restoreFocus.current) {
      resume.focus({ preventScroll: true })
      restoreFocus.current = false
    }
    const measure = () => {
      const profileBounds = profile.getBoundingClientRect()
      const stacked = profileBounds.bottom <= play.getBoundingClientRect().top
      // Moving Resume first swaps the two blocks. Their lower edge still tells us if both fit.
      const lowerEdge = first
        ? profileBounds.bottom
        : resume.getBoundingClientRect().bottom
      const next = stacked && lowerEdge + window.scrollY > window.innerHeight
      if (first !== next) {
        restoreFocus.current = document.activeElement === resume
        setFirst(next)
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    observer.observe(profile)
    observer.observe(resume)
    window.addEventListener("resize", measure)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [first, matchId, locale])
  return (
    <div ref={surface}>
      <Home
        state={state}
        commands={commands}
        copy={copy}
        locale={locale}
        settingsFocusTarget={settingsFocusTarget}
        elements={webHomeElements}
        resumePresentation={
          match
            ? {
                first,
                label:
                  match.conclusion === null
                    ? copy.interface.webGame.resumeMatch
                    : copy.interface.matchCelebration.reviewBoard,
                opponent: copy.animals.names[match.opponentId],
              }
            : undefined
        }
      />
    </div>
  )
}
