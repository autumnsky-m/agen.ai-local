import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export type EditorNotice = {
  title: string
  description: string
  issues?: string[]
}

export function PreviewDialog({
  notice,
  onClose,
  finalFocus,
}: {
  notice: EditorNotice | null
  onClose: () => void
  /** 닫은 뒤 커서를 둘 곳. true면 팝업을 연 단추로 돌아갑니다. */
  finalFocus: () => HTMLElement | true
}) {
  return (
    <Dialog
      open={!!notice}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        finalFocus={finalFocus}
        className="max-h-[90dvh] gap-5 overflow-y-auto rounded-2xl p-5 sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {notice?.title}
          </DialogTitle>
          <DialogDescription className="leading-6 break-keep">
            {notice?.description}
          </DialogDescription>
        </DialogHeader>
        {notice?.issues && (
          <ul className="list-inside list-disc space-y-1 text-sm text-destructive">
            {notice.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        )}
        <DialogClose render={<Button size="lg" className="justify-self-end" />}>
          확인
        </DialogClose>
      </DialogContent>
    </Dialog>
  )
}
