import MapachessShell from "@/components/presentation/MapachessShell"
import MapachessWordmark from "@/components/presentation/MapachessWordmark"

export default function ProfileFrame() {
  return (
    <MapachessShell spacing="home">
      <div aria-busy="true">
        <MapachessWordmark />
      </div>
    </MapachessShell>
  )
}
