import type { ComponentProps } from "react"
import SetupAnimalChoices from "@mapachess/application-ui/setup-animal-choices"
import webSetupElements from "@/components/gameplay/WebSetupElements"
import { useMapachessCopy } from "@/components/profile/MapachessLocaleProvider"

export default function PlayerAnimalChoices({
  presentation,
  active,
  disabled,
  onSelected,
  selectedId,
  storyProgress,
}: Omit<ComponentProps<typeof SetupAnimalChoices>, "copy" | "elements">) {
  return (
    <SetupAnimalChoices
      presentation={presentation}
      active={active}
      disabled={disabled}
      onSelected={onSelected}
      selectedId={selectedId}
      storyProgress={storyProgress}
      copy={useMapachessCopy()}
      elements={webSetupElements}
    />
  )
}
