import { useCallback, useRef, type ReactNode, type RefObject } from "react"
import { Modal, ScrollView, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { withUniwind } from "uniwind"
import { InputReveal, NativeInputSurface } from "../input/NativeInputProvider"
import NativeText from "./NativeText"

const SafeArea = withUniwind(SafeAreaView)

export function NativeScrollPane({
  children,
  contentClassName = "gap-4 p-4",
  initialChoice,
}: Readonly<{
  children: ReactNode
  contentClassName?: string
  initialChoice?: Readonly<{
    target: RefObject<View | null>
    offset: RefObject<number | null>
  }>
}>) {
  const scroll = useRef<ScrollView>(null)
  const viewport = useRef<View>(null)
  const offset = useRef(0)
  const reveal = useCallback((target: RefObject<View | null>) => {
    viewport.current?.measureInWindow((_x, top, _width, height) =>
      target.current?.measureInWindow((_left, y, _w, h) => {
        if (y < top || y + h > top + height)
          scroll.current?.scrollTo({
            y: Math.max(0, offset.current + y - top - height / 2 + h / 2),
            animated: false,
          })
      }),
    )
  }, [])
  const positioned = useRef(false)
  const positionChoice = () => {
    if (!initialChoice || positioned.current) return
    const pane = viewport.current?.getBoundingClientRect()
    const item = initialChoice.target.current?.getBoundingClientRect()
    if (!pane?.height || !item?.height || !scroll.current) return
    const y =
      initialChoice.offset.current ??
      Math.max(0, Math.min(item.top - pane.top, item.bottom - pane.bottom))
    positioned.current = true
    initialChoice.offset.current = y
    if (y > 0) scroll.current.scrollTo({ y, animated: false })
  }
  return (
    <InputReveal value={reveal}>
      <View
        ref={viewport}
        className="min-h-0 flex-1"
        onLayout={initialChoice && positionChoice}
      >
        <ScrollView
          ref={scroll}
          onContentSizeChange={initialChoice && positionChoice}
          removeClippedSubviews={initialChoice ? false : undefined}
          onScrollBeginDrag={
            initialChoice &&
            ((event) => {
              positioned.current = true
              initialChoice.offset.current = event.nativeEvent.contentOffset.y
            })
          }
          onScroll={(event) => {
            offset.current = event.nativeEvent.contentOffset.y
            if (initialChoice && positioned.current)
              initialChoice.offset.current = offset.current
          }}
          scrollEventThrottle={16}
          className="min-h-0 flex-1"
          contentContainerClassName={contentClassName}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </View>
    </InputReveal>
  )
}

export function NativeScrollActions({
  children,
  actions,
}: Readonly<{ children: ReactNode; actions: ReactNode }>) {
  return (
    <View className="min-h-0 flex-1">
      <NativeScrollPane>{children}</NativeScrollPane>
      <View className="shrink-0 gap-2 px-4 pt-3 pb-4">{actions}</View>
    </View>
  )
}

export function NativePanelSurface({
  children,
  onBack,
}: Readonly<{
  children: ReactNode
  onBack: () => void
}>) {
  return (
    <Modal
      visible
      animationType="none"
      onRequestClose={onBack}
      presentationStyle="fullScreen"
    >
      <SafeArea
        accessibilityViewIsModal
        className="bg-mapachito-charcoal flex-1"
        edges={["top", "bottom", "left", "right"]}
      >
        <NativeInputSurface
          modal
          onAction={(action) => {
            if (action !== "cancel" && action !== "menu") return false
            onBack()
            return true
          }}
        >
          {children}
        </NativeInputSurface>
      </SafeArea>
    </Modal>
  )
}

export default function NativePanel({
  title,
  children,
  actions,
  onBack,
}: Readonly<{
  title: string
  children: ReactNode
  actions: ReactNode
  onBack: () => void
}>) {
  return (
    <NativePanelSurface onBack={onBack}>
      <NativeScrollActions actions={actions}>
        <NativeText accessibilityRole="header" className="font-native text-2xl">
          {title}
        </NativeText>
        {children}
      </NativeScrollActions>
    </NativePanelSurface>
  )
}
