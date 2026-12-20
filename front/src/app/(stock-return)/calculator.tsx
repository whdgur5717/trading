"use client"

import { Chip } from "@/components/chip"
import { Input } from "@/components/input"
import { TextLoop } from "@/components/textLoop"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createSerializer, parseAsInteger, parseAsString } from "nuqs"
import { startCalculation, track } from "./analytics"
import { useEffect, useState } from "react"
import { PurchaseDatePicker } from "./components/purchaseDatePicker"
import { StockPicker, type Stock } from "./components/stockPicker"
import { moments } from "./moments"

const quickQuantities = [1, 10, 50, 100]
const serializeResultUrl = createSerializer({
  code: parseAsString,
  buyDate: parseAsString,
  quantity: parseAsInteger,
  budget: parseAsInteger,
})

function formatApiDate(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`
}

export default function Calculator() {
  const router = useRouter()
  useEffect(() => {
    track("page_view")
  }, [])
  const [selectedStock, setSelectedStock] = useState<Stock>()
  const [selectedDate, setSelectedDate] = useState<Date>()
  const [quantity, setQuantity] = useState(0)

  const [budget, setBudget] = useState(0)
  const [mode, setMode] = useState<"quantity" | "budget">("quantity")
  const isBudget = mode === "budget"
  const value = isBudget ? budget : quantity
  const setValue = isBudget ? setBudget : setQuantity
  const unit = isBudget ? "원" : "주"

  const stockCode = selectedStock?.symbol
  const resultUrl =
    stockCode !== undefined &&
    selectedDate !== undefined &&
    Number.isSafeInteger(value) &&
    value > 0
      ? serializeResultUrl("/result", {
          code: stockCode,
          buyDate: formatApiDate(selectedDate),
          [mode]: value,
        })
      : undefined

  return (
    <div className="grid w-full max-w-form gap-6">
      <section
        className="grid gap-5 rounded-2xl bg-surface-card p-xl shadow-surface inset-shadow-surface"
        aria-label="계산 입력"
      >
        <div className="grid gap-4">
          <StockPicker
            value={selectedStock}
            onChange={(stock) => {
              setSelectedStock(stock)
            }}
          />

          <PurchaseDatePicker
            value={selectedDate}
            onChange={(date) => {
              setSelectedDate(date)
            }}
          />

          <div className="flex gap-2" role="group" aria-label="계산 기준">
            <Chip
              selected={!isBudget}
              aria-pressed={!isBudget}
              onClick={() => setMode("quantity")}
            >
              수량
            </Chip>
            <Chip
              selected={isBudget}
              aria-pressed={isBudget}
              onClick={() => setMode("budget")}
            >
              투자금액
            </Chip>
          </div>
          <Input
            aria-label={isBudget ? "투자금액" : "수량"}
            inputMode="numeric"
            min={1}
            onChange={(event) => {
              setValue(Number(event.currentTarget.value))
            }}
            placeholder={
              isBudget ? "투자금액을 입력해주세요" : "수량을 입력해주세요"
            }
            step={1}
            trailing={unit}
            type="number"
            value={value || ""}
          />

          <div className="flex flex-wrap gap-2" aria-label="빠른 입력">
            {(isBudget ? [100000, 1000000, 10000000] : quickQuantities).map(
              (preset) => (
                <Chip
                  key={preset}
                  onClick={() => {
                    setValue(preset)
                  }}
                  selected={value === preset}
                >
                  {preset.toLocaleString("ko-KR")}
                  {unit}
                </Chip>
              )
            )}
          </div>
        </div>

        <button
          className="min-h-touch cursor-pointer rounded-xl bg-primary px-5 py-3 type-body text-primary-foreground transition-colors duration-150 ease-standard hover:bg-primary/90 active:bg-primary/80 disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-foreground"
          disabled={resultUrl === undefined}
          onClick={
            resultUrl
              ? () => {
                  startCalculation(resultUrl)
                  router.push(resultUrl)
                }
              : undefined
          }
          type="button"
        >
          계산하기
        </button>
      </section>
      <TextLoop interval={4500} className="text-center type-body">
        {moments.map(([event, name, code, buyDate]) => (
          <Link
            key={buyDate}
            href={serializeResultUrl("/result", {
              code,
              buyDate,
              budget: 1_000_000,
            })}
            onClick={() => track("moment_click", { moment: event })}
            prefetch={false}
            className="block rounded-xl py-2 break-keep focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          >
            <span className="block text-muted">{event}</span>
            <strong className="font-semibold text-primary">{name}</strong>에
            100만원 넣었다면?
          </Link>
        ))}
      </TextLoop>
    </div>
  )
}
