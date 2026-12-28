import { Search, X } from "lucide-react"
import type { RefObject } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function ListSearch({
  searchRef,
  value,
  onChange,
  onClear,
  placeholder,
  label,
}: {
  searchRef: RefObject<HTMLInputElement | null>
  value: string
  onChange: (value: string) => void
  onClear: () => void
  placeholder: string
  label: string
}) {
  return (
    <div role="search" className="relative w-full @lg:w-[22rem]">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-[17px] -translate-y-1/2 text-muted-foreground"
      />
      <Input
        ref={searchRef}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !event.nativeEvent.isComposing)
            onClear()
        }}
        aria-label={label}
        placeholder={placeholder}
        className="rounded-[10px] border-input/75 pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="검색어 지우기"
          onClick={onClear}
          className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
        >
          <X aria-hidden />
        </Button>
      )}
    </div>
  )
}
