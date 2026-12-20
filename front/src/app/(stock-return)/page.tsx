import type { Metadata } from "next"
import Calculator from "./calculator"

export const metadata: Metadata = {
  verification: {
    other: {
      "naver-site-verification": "82bdd03d4c98402c9ce8b3b23b4ecb21ccdcc877",
    },
  },
  title: "이때살걸 | 과거 주식 수익률 계산기",
  description:
    "그때 삼성전자, SK하이닉스를 샀다면 지금 얼마일까? 과거 주가와 현재가를 비교해 투자 수익률을 계산해보세요.",
}

export default function Home() {
  const url = new URL("/", process.env.APP_ORIGIN).href
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}#website`,
        name: "이때살걸",
        url,
        inLanguage: "ko-KR",
      },
      {
        "@type": "WebApplication",
        "@id": `${url}#calculator`,
        isPartOf: { "@id": `${url}#website` },
        name: "이때살걸",
        url,
        description:
          "국내 주식의 과거 매수일과 투자금액 또는 수량을 입력하면 현재 평가액과 수익률을 계산해 주는 서비스입니다.",
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web",
        inLanguage: "ko-KR",
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <h1 className="sr-only">이때살걸 - 과거 주식 수익률 계산기</h1>
      <Calculator />
    </>
  )
}
