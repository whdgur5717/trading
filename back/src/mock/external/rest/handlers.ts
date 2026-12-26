import { getBinanceMock } from "#generated/binance/rest/api.msw"
import { scenarios as binanceScenarios } from "#generated/binance/rest/api.scenarios"
import { getFscMock } from "#generated/fsc/rest/api.msw"
import { scenarios as fscScenarios } from "#generated/fsc/rest/api.scenarios"
import { getHyperliquidMock } from "#generated/hyperliquid/rest/api.msw"
import { scenarios as hyperliquidScenarios } from "#generated/hyperliquid/rest/api.scenarios"
import { getKisRestApiMock } from "#generated/kis/rest/api.msw"
import { scenarios as kisScenarios } from "#generated/kis/rest/api.scenarios"
import { getOpenDARTMock } from "#generated/opendart/rest/api.msw"
import { scenarios as opendartScenarios } from "#generated/opendart/rest/api.scenarios"
import { kisOverrides } from "./kis.overrides"
import { stockOverrides, binanceChartOverride } from "./market.overrides"
import { scenarioHandlers } from "./scenario.handlers"

export function restHandlers() {
  return [
    ...scenarioHandlers({
      scenarios: kisScenarios,
      handlers: [...kisOverrides, ...stockOverrides, ...getKisRestApiMock()],
    }),
    ...scenarioHandlers({
      scenarios: opendartScenarios,
      handlers: getOpenDARTMock(),
    }),
    ...scenarioHandlers({
      scenarios: fscScenarios,
      handlers: getFscMock(),
    }),
    ...scenarioHandlers({
      scenarios: hyperliquidScenarios,
      handlers: getHyperliquidMock(),
    }),
    ...scenarioHandlers({
      scenarios: binanceScenarios,
      handlers: [binanceChartOverride, ...getBinanceMock()],
    }),
  ]
}
