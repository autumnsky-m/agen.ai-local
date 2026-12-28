import { ListChecks } from "lucide-react"
import { useFormContext, useFieldArray, useController } from "react-hook-form"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { minutesLabels } from "@/lib/minutes/labels"
import { cn } from "@/lib/utils"
import type { MinutesFormValues, MinutesTask } from "@/lib/validations/minutes"
import { SectionTitle, panel, TextField, DateField } from "./fields"
import { AddButton, RemoveButton, Choice } from "./list-controls"

type StatusProps = {
  onStatus: (index: number, status: MinutesTask["status"]) => void
  pending: boolean
}

function TaskRow({
  index,
  remove,
  onStatus,
  pending,
}: StatusProps & { index: number; remove: () => void }) {
  const { control } = useFormContext<MinutesFormValues>()
  const { field } = useController({ control, name: `tasks.${index}.status` })
  const prefix = `업무 ${index + 1} `
  const done = field.value === "done"
  return (
    <TableRow className="@max-4xl:grid @max-4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] @max-4xl:gap-2 @max-4xl:py-3 @max-4xl:[&>td]:p-0">
      <TableCell className="col-span-2 min-w-0">
        <div className="flex items-center gap-3 px-1">
          <Checkbox
            aria-label={prefix + "완료"}
            checked={done}
            disabled={pending}
            className="size-[18px]"
            onCheckedChange={(checked) =>
              onStatus(index, checked ? "done" : "pending")
            }
          />
          <TextField
            name={`tasks.${index}.content`}
            multiline
            quiet
            label={prefix + "내용"}
            hiddenLabel
            placeholder="업무 내용"
            className={cn(
              "py-[7px] whitespace-pre-wrap",
              done && "text-muted-foreground line-through"
            )}
          />
        </div>
      </TableCell>
      <TableCell className="min-w-0">
        <TextField
          name={`tasks.${index}.assignee`}
          quiet
          label={prefix + "담당자"}
          hiddenLabel
          placeholder="담당자 미정"
        />
      </TableCell>
      <TableCell className="min-w-0">
        <DateField
          name={`tasks.${index}.due`}
          quiet
          label={prefix + "완료 기한"}
          hiddenLabel
        />
      </TableCell>
      <TableCell>
        <Choice
          label={prefix + "진행 상태"}
          value={field.value}
          disabled={pending}
          onChange={(status) => onStatus(index, status)}
          options={minutesLabels.taskStatus}
          className={cn(
            "border-transparent font-semibold",
            done
              ? "bg-success text-success-foreground"
              : field.value === "pending"
                ? "bg-warning text-warning-foreground"
                : "bg-accent text-accent-foreground"
          )}
        />
      </TableCell>
      <TableCell className="text-right">
        <RemoveButton label={prefix.trim()} onClick={remove} />
      </TableCell>
    </TableRow>
  )
}

export function FollowUpTasks({ onStatus, pending }: StatusProps) {
  const { control } = useFormContext<MinutesFormValues>()
  const { fields, append, remove } = useFieldArray({
    control,
    name: "tasks",
    keyName: "key",
  })
  return (
    <section className={panel} aria-label="후속 업무">
      <SectionTitle
        icon={ListChecks}
        action={
          <AddButton
            label="업무 추가"
            onClick={() =>
              append(
                {
                  id: crypto.randomUUID(),
                  content: "",
                  assignee: "",
                  due: "",
                  status: "pending",
                },
                { focusName: `tasks.${fields.length}.content` }
              )
            }
          />
        }
      >
        후속 업무{" "}
        <span className="text-sm font-semibold text-primary">
          {fields.length}
        </span>
      </SectionTitle>
      {fields.length ? (
        <div className="mt-3 @4xl:overflow-hidden @4xl:rounded-xl @4xl:border">
          <Table
            className="table-fixed @max-4xl:block"
            aria-label="후속 업무 목록"
          >
            <TableHeader className="@max-4xl:sr-only [&_th]:text-[13px] [&_th]:text-muted-foreground">
              <TableRow>
                <TableHead className="pl-4">업무 내용</TableHead>
                <TableHead className="w-[19%]">담당자</TableHead>
                <TableHead className="w-44">완료 기한</TableHead>
                <TableHead className="w-32">진행 상태</TableHead>
                <TableHead className="w-14">
                  <span className="sr-only">삭제</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="@max-4xl:block">
              {fields.map((item, index) => (
                <TaskRow
                  key={item.key}
                  index={index}
                  onStatus={onStatus}
                  pending={pending}
                  remove={() => remove(index)}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-muted/60 py-5 text-center text-sm text-muted-foreground">
          회의 후 진행할 업무를 추가하세요.
        </p>
      )}
    </section>
  )
}
