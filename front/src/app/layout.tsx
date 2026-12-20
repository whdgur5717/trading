import "./globals.css"
import { DevelopmentTools } from "./development-tools"
import { Providers } from "./providers"
import Script from "next/script"
import localFont from "next/font/local"
import type { Metadata } from "next"
import { NuqsAdapter } from "nuqs/adapters/next/app"

const pretendard = localFont({
  src: "../../public/fonts/pretendard/PretendardVariable.woff2",
  variable: "--font-pretendard",
  display: "swap",
  weight: "45 920",
})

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
    <html className={pretendard.variable} lang="ko">
      <body>
        {new URL(process.env.APP_ORIGIN!).origin ===
          "https://ittaesalgeol.com" && (
          <>
            <Script id="ga4" strategy="beforeInteractive">{`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments)}
              gtag('js', new Date());
              gtag('config', 'G-4KPV066Q0X', {
                send_page_view: false,
                page_location: location.origin + location.pathname,
                page_referrer: document.referrer.split('?')[0],
                page_title: location.pathname === '/' ? '이때살걸' : '계산 결과'
              });
            `}</Script>
            <Script src="https://www.googletagmanager.com/gtag/js?id=G-4KPV066Q0X" />
          </>
        )}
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
