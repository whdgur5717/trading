import { z } from "zod"
import { HyperliquidMetaAndAssetCtxsResponse } from "#generated/hyperliquid/rest/api"
import { markPriceSchema, type MarkPrice } from "../../../schema"

const symbols = new Map([
  ["xyz:SMSN", "005930"],
  ["xyz:SKHX", "000660"],
])

export const assetContextsMapper = z
  .pipe(
    HyperliquidMetaAndAssetCtxsResponse,
    z.transform(([{ universe }, contexts], ctx) => {
      if (universe.length !== contexts.length) {
        ctx.addIssue({
          code: "custom",
          message: "종목 수와 시세 수가 다릅니다.",
        })
        return z.NEVER
      }

      // 거래 종료 종목도 시세 배열의 인덱스를 차지한다.
      return universe.flatMap<MarkPrice>((asset, index) => {
        const symbol = symbols.get(asset.name)
        if (!symbol || asset.isDelisted) return []
        return [
          {
            symbol,
            markPrice: Number(contexts[index].markPx),
            observedAtMs: null,
          },
        ]
      })
    })
  )
  .pipe(z.array(markPriceSchema))
