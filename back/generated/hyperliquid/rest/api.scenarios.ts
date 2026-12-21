// Generated from OpenAPI Overlay examples. Do not edit.
import type {
  HyperliquidMetaAndAssetCtxsResponse,
  HyperliquidErrorResponse,
} from "./api"

export const scenarios = {
  hyperliquidMetaAndAssetCtxs: {
    method: "post",
    path: "/info",
    scenarios: {
      success: {
        status: 200,
        body: [
          {
            universe: [
              {
                name: "xyz:SMSN",
              },
              {
                name: "xyz:SKHX",
              },
              {
                name: "xyz:HYUNDAI",
              },
              {
                name: "xyz:KR200",
              },
            ],
          },
          [
            {
              markPx: "139.95",
            },
            {
              markPx: "941.35",
            },
            {
              markPx: "232.78",
            },
            {
              markPx: "815.22",
            },
          ],
        ] satisfies HyperliquidMetaAndAssetCtxsResponse,
      },
    },
    default: {
      body: null satisfies HyperliquidErrorResponse,
    },
  },
} as const
