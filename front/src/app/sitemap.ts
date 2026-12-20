import type { MetadataRoute } from "next"
import { moments } from "./(stock-return)/moments"

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = new URL(process.env.APP_ORIGIN!).origin

  return [
    { url: `${origin}/` },
    ...moments.map(([, , code, buyDate]) => ({
      url: `${origin}/result?code=${code}&amp;buyDate=${buyDate}&amp;budget=1000000`,
    })),
  ]
}
