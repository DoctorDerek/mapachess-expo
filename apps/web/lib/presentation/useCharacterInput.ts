import {
  useRef,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
} from "react"

export default function useCharacterInput(request: () => void) {
  const press = useRef<{ id: number; x: number; y: number } | null>(null)
  const accepted = useRef(false)
  const hover = useRef(false)
  const focus = useRef(false)
  const moved = (event: PointerEvent<HTMLElement>) =>
    !press.current ||
    Math.hypot(
      event.clientX - press.current.x,
      event.clientY - press.current.y,
    ) > 8
  return {
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType !== "touch") {
        if (!hover.current && !focus.current) request()
        hover.current = true
      }
    },
    onPointerLeave: () => {
      hover.current = false
      press.current = null
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      if (
        !focus.current &&
        !hover.current &&
        !press.current &&
        event.target.matches(":focus-visible")
      )
        request()
      focus.current = true
    },
    onBlur: () => {
      focus.current = false
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      accepted.current = false
      press.current =
        event.button === 0 && event.isPrimary !== false
          ? { id: event.pointerId, x: event.clientX, y: event.clientY }
          : null
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (press.current?.id === event.pointerId && moved(event))
        press.current = null
    },
    onPointerCancel: () => {
      press.current = null
      accepted.current = false
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      accepted.current = press.current?.id === event.pointerId && !moved(event)
      press.current = null
    },
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (event.detail === 0 || accepted.current) {
        accepted.current = false
        request()
        return true
      }
      event.preventDefault()
      return false
    },
  }
}
