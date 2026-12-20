import { track } from "../../analytics"
import { Button } from "@/components/button"
import { useState } from "react"

export function ShareButton() {
  const [label, setLabel] = useState("결과 공유하기")

  async function share() {
    const url = new URL("/result", location.origin)
    for (const [key, value] of new URLSearchParams(location.search)) {
      if (["code", "buyDate", "quantity", "budget"].includes(key)) {
        url.searchParams.set(key, value)
      }
    }

    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url: url.href })
        track("share", { method: "web_share" })
      } else {
        await navigator.clipboard.writeText(url.href)
        track("share", { method: "copy_link" })
        setLabel("링크를 복사했어요")
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return
      setLabel("다시 공유하기")
    }
  }

  return <Button onClick={share}>{label}</Button>
}
