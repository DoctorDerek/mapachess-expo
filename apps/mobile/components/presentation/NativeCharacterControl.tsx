import cx from "classix"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native"
import { useNativeInputControl } from "@/components/input/NativeInputProvider"

export default function NativeCharacterControl({
  label,
  request,
  children,
  className,
  style,
  enabled = true,
  reducedMotion = false,
}: Readonly<{
  label: string
  request: () => void
  children?: ReactNode
  className?: string
  style?: StyleProp<ViewStyle>
  enabled?: boolean
  reducedMotion?: boolean
}>) {
  const ref = useRef<View>(null)
  const focused = useNativeInputControl(ref, request, enabled)
  const [hovered, setHovered] = useState(false)
  const wasFocused = useRef(false)
  useEffect(() => {
    if (focused && !wasFocused.current && enabled) request()
    wasFocused.current = focused
  }, [focused, enabled, request])
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!enabled}
      onPress={request}
      onFocus={request}
      onHoverIn={() => {
        setHovered(true)
        request()
      }}
      onHoverOut={() => setHovered(false)}
      className={cx(
        className,
        "active:bg-white/20",
        (focused || (reducedMotion && hovered)) &&
          "outline-mapachito-orange outline-2",
      )}
      style={style}
    >
      {children}
    </Pressable>
  )
}
