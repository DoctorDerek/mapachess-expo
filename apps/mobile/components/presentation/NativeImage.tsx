import { Image, View, type ImageProps } from "react-native"
import { SvgXml } from "react-native-svg"
import assets from "@/lib/presentation/nativeAssetManifest"

export default function NativeImage({
  sourceId,
  onError,
  className,
  accessible,
  accessibilityLabel,
}: Pick<ImageProps, "className" | "accessible" | "accessibilityLabel"> &
  Readonly<{ sourceId: string; onError?: () => void }>) {
  const vector = assets.svg[sourceId]
  if (vector !== undefined)
    return (
      <View
        className={className}
        accessible={accessible}
        accessibilityLabel={accessibilityLabel}
      >
        <SvgXml xml={vector} width="100%" height="100%" onError={onError} />
      </View>
    )
  const source = assets.images[sourceId]
  return source === undefined ? null : (
    <Image
      className={className}
      accessible={accessible}
      accessibilityLabel={accessibilityLabel}
      source={source}
      resizeMode="contain"
      onError={onError}
    />
  )
}
