// 공개 요청에서는 Caddy가 검사 헤더를 제거한다.
export function backendHeaders(incoming: Headers, token: string) {
  const headers = new Headers({ Authorization: `Bearer ${token}` })
  if (incoming.get("X-Release-Preview") === "back") {
    headers.set("X-Amzn-Ecs-Blue-Green-Test", "true")
  }
  return headers
}
