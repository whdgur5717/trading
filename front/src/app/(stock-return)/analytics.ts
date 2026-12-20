declare global {
  interface Window {
    gtag?: (
      command: "event",
      name: string,
      params: Record<string, string>
    ) => void
  }
}

let pendingResult: string | undefined

export function startCalculation(url: string) {
  pendingResult = url
  track("calculation_start")
}

export function completeCalculation() {
  if (pendingResult !== location.pathname + location.search) return
  pendingResult = undefined
  track("calculation_complete")
}

export function track(name: string, params?: Record<string, string>) {
  window.gtag?.("event", name, {
    page_location: location.origin + location.pathname,
    page_title: location.pathname === "/" ? "이때살걸" : "계산 결과",
    ...params,
  })
}
