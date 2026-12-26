// Generated from OpenAPI Overlay examples. Do not edit.
import type {
  BinanceExchangeInfoResponse,
  BinanceErrorResponse,
  BinanceMarkPriceResponse,
  BinanceMarkPriceKlinesResponse,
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
  binanceMarkPriceKlines: {
    method: "get",
    path: "/fapi/v1/markPriceKlines",
    scenarios: {
      success: {
        status: 200,
        body: [
          [
            1798083000000,
            "137.85",
            "137.86",
            "137.42",
            "137.45",
            "0",
            1798083899999,
            "0",
            900,
            "0",
            "0",
            "0",
          ],
          [
            1798083900000,
            "137.45",
            "138.05",
            "137.40",
            "137.99",
            "0",
            1798084799999,
            "0",
            900,
            "0",
            "0",
            "0",
          ],
        ] satisfies BinanceMarkPriceKlinesResponse,
      },
      empty: {
        status: 200,
        body: [] satisfies BinanceMarkPriceKlinesResponse,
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
