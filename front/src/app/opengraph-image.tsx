import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"

export const alt =
  "이때살걸 — 상승 추세를 확인하고 진입한 순간 폭락하는 차트와 말풍선 “.....”"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function Image() {
  return new ImageResponse(
    <div
      style={{
        ...size,
        display: "flex",
        background: "#100f15",
        color: "#c9ef4e",
        fontFamily: "Pretendard",
        fontWeight: 800,
        letterSpacing: -1.6,
      }}
    >
      <svg width="1200" height="630" style={{ position: "absolute" }}>
        <defs>
          <linearGradient id="rise" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#c9ef4e" stopOpacity="0.19" />
            <stop offset="100%" stopColor="#c9ef4e" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-10 448 58 510 92 485 190 572 268 504 302 523 386 413 418 434 458 360 501 393 559 350 599 372 677 274 732 306 774 247 811 267 897 207 V650 H-10Z"
          fill="url(#rise)"
        />
        <path
          d="M-10 448 58 510 92 485 190 572 268 504 302 523 386 413 418 434 458 360 501 393 559 350 599 372 677 274 732 306 774 247 811 267 897 207"
          fill="none"
          stroke="#c9ef4e"
          strokeWidth="10"
          strokeLinejoin="round"
        />
        <path
          d="M897 207 918 251 943 232 960 356 982 322 1000 456 1022 422 1040 562 1084 501 1111 536 1150 514 1210 557"
          fill="none"
          stroke="#ff694e"
          strokeWidth="11"
          strokeLinejoin="round"
        />
        <circle cx="190" cy="572" r="13" fill="#c9ef4e" />
        <circle cx="458" cy="360" r="13" fill="#c9ef4e" />
        <circle cx="897" cy="207" r="32" fill="#c9ef4e" opacity=".22" />
        <circle
          cx="897"
          cy="207"
          r="16"
          fill="#100f15"
          stroke="#c9ef4e"
          strokeWidth="8"
        />
        <circle cx="1040" cy="562" r="15" fill="#ff694e" />
      </svg>
      <span style={{ position: "absolute", left: 54, top: 40, fontSize: 54 }}>
        이때살걸
      </span>
      {[
        {
          text: "아직 시장에\n공포가 부족하다",
          left: 24,
          top: 308,
          width: 332,
          color: "#f6f5fb",
        },
        {
          text: "매크로 관점에서 보면\n일시적 반등일 뿐이다",
          left: 250,
          top: 122,
          width: 416,
          color: "#f6f5fb",
        },
        {
          text: "상승 추세를 확인하고\n진입하는 나",
          left: 689,
          top: 24,
          width: 416,
          color: "#c9ef4e",
        },
        {
          text: ".....",
          left: 718,
          top: 454,
          width: 208,
          color: "#ff8069",
        },
      ].map(({ text, left, top, width, color }, index) => (
        <div
          key={text}
          style={{
            position: "absolute",
            display: "flex",
            left,
            top,
            width,
            height: 126,
            paddingBottom: index === 3 ? 46 : 0,
            textAlign: "center",
            whiteSpace: "pre",
            lineHeight: 1.12,
            justifyContent: "center",
            alignItems: "center",
            background: color,
            color: "#100f15",
            borderRadius: 29,
            fontSize: index === 3 ? 88 : 42,
          }}
        >
          {text}
          <svg
            width="62"
            height="44"
            style={{
              position: "absolute",
              top: index === 3 ? 62 : 123,
              left: index === 3 ? width - 6 : width / 2 - 31,
            }}
          >
            <path
              d={index === 3 ? "M0 0 L60 44 L0 33Z" : "M6 0 H56 L31 32Z"}
              fill={color}
            />
          </svg>
        </div>
      ))}
    </div>,
    {
      ...size,
      fonts: [
        {
          name: "Pretendard",
          data: await readFile(
            join(
              process.cwd(),
              "public/fonts/pretendard/Pretendard-ExtraBold.woff"
            )
          ),
          weight: 800,
        },
      ],
    }
  )
}
