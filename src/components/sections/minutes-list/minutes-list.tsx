"use client"

import { Info, NotebookText, Plus, RotateCcw, SearchX } from "lucide-react"
import { useRef, useState } from "react"
import { useBoolean } from "usehooks-ts"

import { EmptyState } from "@/components/common/empty-state"
import { ListSearch } from "@/components/common/list-search"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { useMinutesPreviews } from "@/components/providers/minutes-preview-provider"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { Button } from "@/components/ui/button"
import { formatNumber } from "@/lib/format"
import { exampleMinutes } from "@/lib/minutes/examples"
import { matchesMinutes } from "@/lib/minutes/list"

import { MinutesTable } from "./minutes-table"

function NewMinutesButton() {
  const { openMinutesDraft } = useMinutesPreviews()
  const { opening } = useQuotePreviews()
  return (
    <Button
      type="button"
      size="lg"
      className="font-semibold"
      disabled={opening}
      onClick={openMinutesDraft}
    >
      <Plus aria-hidden className="size-[18px]" />새 회의록
    </Button>
  )
}

export function MinutesList() {
  const { rows } = useMinutesPreviews()
  const examples = useBoolean(true)
  const [search, setSearch] = useState("")
  const searchRef = useRef<HTMLInputElement>(null)
  const query = search.trim()
  const visible = rows.filter(
    (row) =>
      (examples.value || !exampleMinutes.includes(row)) &&
      matchesMinutes(row, query)
  )
  const Icon = query ? SearchX : NotebookText

  function clearSearch() {
    setSearch("")
    searchRef.current?.focus()
  }

  return (
    <>
      <OperatorPageHeader
        title="회의록"
        className="min-w-0 flex-1 flex-row items-center justify-between gap-2 sm:items-center"
        actions={<NewMinutesButton />}
      />
      <div className="@container flex min-w-0 flex-1 flex-col gap-4 rounded-b-2xl bg-background/70 px-4 py-5 lg:gap-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h2
            className="flex items-baseline gap-2 text-lg font-semibold tracking-tight"
            aria-live="polite"
          >
            {query ? "검색 결과" : "전체 회의록"}
            <span className="text-base font-bold text-primary tabular-nums">
              {formatNumber(visible.length)}건
            </span>
          </h2>
          <ListSearch
            searchRef={searchRef}
            value={search}
            onChange={setSearch}
            onClear={clearSearch}
            label="회의명, 프로젝트, 작성자 검색"
            placeholder="회의명·프로젝트·작성자 검색"
          />
        </div>
        {visible.length ? (
          <MinutesTable rows={visible} searchRef={searchRef} />
        ) : (
          <div className="flex flex-1 flex-col justify-center py-10 break-keep">
            <EmptyState
              className="gap-5 border-0 p-0"
              illustration={
                <span className="flex size-16 items-center justify-center rounded-2xl bg-accent text-primary">
                  <Icon className="size-8" aria-hidden />
                </span>
              }
              title={query ? "검색 결과가 없습니다" : "아직 회의록이 없습니다"}
              description={
                query
                  ? "회의명, 프로젝트 또는 작성자를 다시 확인해 주세요."
                  : "새 회의록을 만들어 첫 회의를 기록해 보세요."
              }
              action={
                query ? (
                  <Button
                    type="button"
                    size="lg"
                    variant="outline"
                    onClick={clearSearch}
                  >
                    <RotateCcw aria-hidden />
                    검색 초기화
                  </Button>
                ) : (
                  <NewMinutesButton />
                )
              }
            />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
          <p className="flex items-start gap-1.5 leading-5 break-keep">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            예시 화면입니다. 새로고침하면 변경 내용이 초기화됩니다.
          </p>
          <Button
            type="button"
            variant="link"
            className="ml-auto px-0 text-[13px]"
            onClick={examples.toggle}
          >
            {examples.value ? "예시 숨기기" : "예시 보기"}
          </Button>
        </div>
      </div>
    </>
  )
}
