export const faviconEdge = 64
export const installIconSizes = [192, 512] as const
export const installIconPath = (edge: number) => `/install-icon/${edge}`
export const PREPARE_INSTALLED_GAME = "game.prepareOffline"

export function standaloneDisplay() {
  return window.matchMedia?.("(display-mode: standalone)")
}

export function isInstalledWindow() {
  return (
    standaloneDisplay()?.matches === true ||
    ("standalone" in navigator && navigator.standalone === true)
  )
}
