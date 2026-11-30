// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import useAnimalPerformance from "@mapachess/application-ui/use-animal-performance"
import useCharacterExpression from "@mapachess/application-ui/use-character-expression"
import {
  characterStepPlacement,
  HERO_ACTION_SHEET,
  profileCharacterExpression,
  type ProfileCharacter,
} from "@mapachess/profile/character-expression"
import {
  DEFAULT_PLAYER_APPEARANCE,
  heroLayerPaths,
} from "@mapachess/profile/player-appearance"
import useCharacterInput from "@/lib/presentation/useCharacterInput"

const appearance = DEFAULT_PLAYER_APPEARANCE
function Figure({
  character = "hero",
  enabled = true,
  prepare,
}: {
  character?: ProfileCharacter
  enabled?: boolean
  prepare: (source: string) => Promise<string>
}) {
  const { pose, request } = useCharacterExpression(
    appearance,
    character,
    enabled,
    prepare,
  )
  const input = useCharacterInput(request)
  return (
    <button type="button" aria-label="Character" {...input}>
      {pose ? `${pose.frame}/${pose.assets.length}` : "rest"}
    </button>
  )
}
const point = {
  pointerType: "touch",
  pointerId: 1,
  isPrimary: true,
  button: 0,
  clientX: 10,
  clientY: 20,
}
const tap = (control: HTMLElement) => {
  fireEvent.pointerDown(control, point)
  fireEvent.pointerUp(control, point)
  fireEvent.click(control, { detail: 1 })
}
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe("live character expression", () => {
  it("waits for every equipped layer, finishes after exit and accepts a later completed tap", async () => {
    vi.useFakeTimers()
    const pending = Promise.withResolvers<string>()
    const prepare = vi
      .fn(async (source: string) => source)
      .mockImplementationOnce(() => pending.promise)
    render(<Figure prepare={prepare} />)
    const control = screen.getByRole("button", { name: "Character" })
    const layers = heroLayerPaths(appearance).length
    fireEvent.pointerEnter(control, { pointerType: "mouse" })
    expect(prepare).toHaveBeenCalledTimes(layers)
    expect(control.textContent).toBe("rest")
    fireEvent.pointerLeave(control, { pointerType: "mouse" })
    await act(async () => {
      pending.resolve("equipped layer")
    })
    expect(control.textContent).toBe(`0/${layers}`)
    await act(async () => tap(control))
    expect(prepare).toHaveBeenCalledTimes(layers)
    await act(async () => {
      vi.advanceTimersByTime(HERO_ACTION_SHEET.cadence)
    })
    expect(control.textContent).toBe(`1/${layers}`)
    await act(async () => {
      vi.runAllTimers()
    })
    expect(control.textContent).toBe("rest")
    fireEvent.pointerDown(control, point)
    fireEvent.pointerMove(control, { ...point, clientY: 60 })
    fireEvent.pointerUp(control, { ...point, clientY: 60 })
    fireEvent.click(control, { detail: 1 })
    fireEvent.pointerDown(control, point)
    fireEvent.pointerCancel(control, point)
    fireEvent.pointerUp(control, point)
    fireEvent.click(control, { detail: 1 })
    expect(prepare).toHaveBeenCalledTimes(layers)
    await act(async () => tap(control))
    expect(control.textContent).toBe(`6/${layers}`)
    await act(async () => {
      vi.runAllTimers()
    })
    await act(async () => {
      fireEvent.click(control, { detail: 0 })
    })
    expect(control.textContent).toBe(`12/${layers}`)
  })
  it("discards a stale decode, retries a failed layer and starts a new portrait at its first frame", async () => {
    vi.useFakeTimers()
    const pending = Promise.withResolvers<string>()
    const prepare = vi
      .fn(async (source: string) => source)
      .mockImplementationOnce(() => pending.promise)
    const view = render(<Figure prepare={prepare} />)
    const control = screen.getByRole("button", { name: "Character" })
    fireEvent.click(control)
    view.rerender(
      <Figure prepare={prepare} character="portrait" enabled={false} />,
    )
    await act(async () => {
      pending.resolve("obsolete")
    })
    expect(control.textContent).toBe("rest")
    const before = prepare.mock.calls.length
    fireEvent.click(control)
    expect(prepare).toHaveBeenCalledTimes(before)
    view.rerender(<Figure prepare={prepare} character="portrait" />)
    prepare.mockRejectedValueOnce(new Error("decode failed"))
    await act(async () => {
      fireEvent.click(control)
    })
    expect(control.textContent).toBe("rest")
    await act(async () => {
      fireEvent.click(control)
    })
    expect(control.textContent).toBe(`0/${heroLayerPaths(appearance).length}`)
    expect(prepare.mock.lastCall?.[0]).not.toContain("/attention/")
    await act(async () => {
      vi.runAllTimers()
    })
    expect(control.textContent).toBe("rest")
  })
  it("preserves a species' authored steps and lets a higher-priority battle reaction reclaim the fighter", () => {
    const animal = "dog-stockfish"
    const step = profileCharacterExpression(
      { ...appearance, animal },
      "animal",
      0,
    )[0]!
    const target = { x: 25, y: 40, width: 60, height: 60 }
    expect(characterStepPlacement(step, target, 30)).toEqual({
      x: 25 + step.offsetX * 2,
      y: 40 + step.offsetY * 2,
      width: step.source.width * 2,
      height: step.source.height * 2,
    })
    const hook = renderHook(
      ({ eligible }) => useAnimalPerformance(animal, eligible),
      { initialProps: { eligible: true } },
    )
    act(hook.result.current.request)
    expect(hook.result.current.steps.length).toBeGreaterThan(0)
    expect(hook.result.current.ordinal).toBe(0)
    const oldCompletion = hook.result.current.complete
    act(hook.result.current.complete)
    act(hook.result.current.request)
    expect(hook.result.current.ordinal).toBe(1)
    act(oldCompletion)
    expect(hook.result.current.ordinal).toBe(1)
    hook.rerender({ eligible: false })
    act(hook.result.current.request)
    expect(hook.result.current.steps).toEqual([])
    expect(hook.result.current.ordinal).toBeNull()
  })
})
