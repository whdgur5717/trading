import { queryOptions } from "@tanstack/react-query"

import { MARKETS_CONTROLLER_GET_STATUS } from "@/queries/generated"

const venues = {
  KR: ["KRX", "NXT"],
  US: ["US"],
} as const

const displayOrder = [
  { label: "정규장", statuses: ["정규장", "종가단일가"] },
  { label: "프리마켓", statuses: ["프리마켓", "장전시간외종가", "시가단일가"] },
  {
    label: "애프터마켓",
    statuses: ["애프터마켓", "애프터마켓시가단일가", "장후시간외종가"],
  },
  { label: "데이마켓", statuses: ["데이마켓"] },
] as const

export const getMarketStatusQueryOptions = (market: keyof typeof venues) =>
  queryOptions({
    queryKey: ["markets", market, "status"],
    throwOnError: false,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: () =>
      Promise.all(
        venues[market].map((venue) =>
          MARKETS_CONTROLLER_GET_STATUS({ venue }).match(
            (response) => response.body.data,
            (failure) => {
              throw failure
            }
          )
        )
      ),
    select: (markets) => {
      if (markets.every(({ isHoliday }) => isHoliday)) return "휴장일"

      const active = markets.flatMap(({ kind, statuses }) =>
        kind === "OPEN" ? statuses : []
      )
      return (
        displayOrder.find(({ statuses }) =>
          statuses.some((status) => active.includes(status))
        )?.label ?? "장 마감"
      )
    },
  })
