// Generated from OpenAPI Overlay examples. Do not edit.
import type {
  BinanceExchangeInfoResponse,
  BinanceErrorResponse,
  BinanceMarkPriceResponse,
} from "./api"

export const scenarios = {
  binanceExchangeInfo: {
    method: "get",
    path: "/fapi/v1/exchangeInfo",
    scenarios: {
      success: {
        status: 200,
        body: {
          symbols: [
            {
              symbol: "SAMSUNGUSDT",
              status: "TRADING",
              underlyingType: "KR_EQUITY",
              contractType: "TRADIFI_PERPETUAL",
            },
            {
              symbol: "SKHYNIXUSDT",
              status: "TRADING",
              underlyingType: "KR_EQUITY",
              contractType: "TRADIFI_PERPETUAL",
            },
            {
              symbol: "BTCUSDT",
              status: "TRADING",
              underlyingType: "COIN",
              contractType: "PERPETUAL",
            },
          ],
        } satisfies BinanceExchangeInfoResponse,
      },
    },
    default: {
      body: {
        code: -1000,
        msg: "An unknown error occurred while processing the request.",
      } satisfies BinanceErrorResponse,
    },
  },
  binanceMarkPrice: {
    method: "get",
    path: "/fapi/v1/premiumIndex",
    scenarios: {
      success: {
        status: 200,
        body: [
          {
            symbol: "SAMSUNGUSDT",
            markPrice: "140.19821048",
            time: 1797829960204,
          },
          {
            symbol: "SKHYNIXUSDT",
            markPrice: "942.85384365",
            time: 1797829960204,
          },
          {
            symbol: "BTCUSDT",
            markPrice: "85000.00000000",
            time: 1797829960204,
          },
        ] satisfies BinanceMarkPriceResponse,
      },
      single: {
        status: 200,
        body: {
          symbol: "SAMSUNGUSDT",
          markPrice: "140.19821048",
          time: 1797829960204,
        } satisfies BinanceMarkPriceResponse,
      },
      "error/invalid-symbol": {
        status: 400,
        body: {
          code: -1121,
          msg: "Invalid symbol.",
        } satisfies BinanceErrorResponse,
      },
    },
    default: {
      body: {
        code: -1000,
        msg: "An unknown error occurred while processing the request.",
      } satisfies BinanceErrorResponse,
    },
  },
} as const
