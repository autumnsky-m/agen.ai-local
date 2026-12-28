import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

export function AddButton({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      type="button"
      className="h-9 gap-1 rounded-lg px-3 font-medium"
      onClick={onClick}
    >
      <Plus aria-hidden />
      {label}
    </Button>
  )
}

export function RemoveButton({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      type="button"
      aria-label={label + " 삭제"}
      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      onClick={onClick}
    >
      <Trash2 aria-hidden />
    </Button>
  )
}

export function Choice<T extends string>({
  value,
  options,
  disabled,
  label,
  onChange,
  className,
}: {
  value: T
  options: Record<T, string>
  disabled?: boolean
  label: string
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <Select
      items={options}
      disabled={disabled}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next)
      }}
    >
      <SelectTrigger
        aria-label={label}
        className={cn(
          "min-w-24 border-input/50 data-[size=default]:h-9",
          className
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {Object.keys(options).map((key) => (
          <SelectItem key={key} value={key} className="min-h-9">
            {options[key as T]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
