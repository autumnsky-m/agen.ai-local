import { CopyButton } from "@/components/common/copy-button"
import { buttonVariants } from "@/components/ui/button"
import { externalBrowserUrl } from "@/lib/auth/in-app"
import { cn } from "@/lib/utils"

export function InAppNotice({ url }: { url: string }) {
  return (
    <div className="grid gap-3">
      <p className="rounded-xl bg-accent/60 p-4 text-sm leading-6 break-keep">
        카카오톡 안에서는 Google 로그인을 할 수 없습니다. Chrome이나 Safari에서
        열어 주세요.
      </p>
      <a
        href={externalBrowserUrl(url)}
        className={cn(buttonVariants(), "h-12 rounded-[10px] text-[15px]")}
      >
        다른 브라우저로 열기
      </a>
      <p className="text-[13px] leading-5 break-keep text-muted-foreground">
        버튼이 동작하지 않으면 아래 주소를 복사해 Chrome이나 Safari의 주소창에
        붙여 넣어 주세요. 복사되지 않으면 주소를 길게 눌러 선택해 주세요.
      </p>
      <div className="flex items-center gap-2 rounded-[10px] border py-1 pr-1 pl-3">
        <span className="min-w-0 flex-1 text-[13px] wrap-anywhere select-all">
          {url}
        </span>
        <CopyButton value={url} label="주소 복사" />
      </div>
    </div>
  )
}
