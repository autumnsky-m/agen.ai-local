import { Workbook } from "exceljs"
import { describe, expect, it } from "vitest"

import type { QuoteFormValues, Supplier } from "@/lib/validations/quote"

import { writeHeader } from "./layout"

function periodRow(eventPeriod: string, venue: string) {
  const sheet = new Workbook().addWorksheet("1안")
  const quote = {
    eventPeriod,
    venue,
    issueDate: "2026-12-28",
    validDays: 7,
    clientName: "예시",
    title: "가상 행사",
    paymentTerms: "",
  } as QuoteFormValues
  writeHeader(sheet, quote, "1안", {} as Supplier, null, false)
  return [sheet.getCell("A5").value, sheet.getCell("B5").value]
}

describe("writeHeader의 행사 일시 행", () => {
  it("기간과 장소를 함께 적습니다", () => {
    expect(periodRow("12월 29일", "가상 홀")).toEqual([
      "행사 일시 :",
      "12월 29일\n장소  가상 홀",
    ])
  })

  it("장소만 있으면 라벨을 장소로 바꿉니다", () => {
    expect(periodRow("", "가상 홀")).toEqual(["장소 :", "가상 홀"])
  })

  it("둘 다 비면 행사 일시 칸을 비웁니다", () => {
    expect(periodRow("", "")).toEqual(["행사 일시 :", ""])
  })
})
