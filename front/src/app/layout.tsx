import "./globals.css"
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import { DevelopmentTools } from "./development-tools"
import { Providers } from "./providers"
import type { Metadata } from "next"
import { NuqsAdapter } from "nuqs/adapters/next/app"

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN!),
  alternates: { canonical: "/" },
  title: "이때살걸",
  description: "이때 그 종목을 샀다면 지금 얼마였을지 계산해보세요.",
  openGraph: {
    url: "/",
    title: "이때살걸",
    description: "이때 이 종목을 샀다면 지금 얼마였을지 계산해보세요.",
    siteName: "이때살걸",
    locale: "ko_KR",
    type: "website",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ko">
      <body>
        <NuqsAdapter>
          <Providers>
            {children}
            <DevelopmentTools />
          </Providers>
        </NuqsAdapter>
      </body>
    </html>
  )
}
