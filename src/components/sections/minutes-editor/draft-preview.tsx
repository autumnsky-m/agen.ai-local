import {
  CircleAlert,
  CircleCheck,
  Clock3,
  MonitorOff,
  Pencil,
  RefreshCw,
  Sparkles,
  TriangleAlert,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { panel, SectionTitle } from "./fields"

export const previewStates = {
  idle: "생성 전",
  busy: "AI 생성 중",
  ready: "AI 생성 완료",
  failed: "AI 생성 실패",
  offline: "PC 연결 안 됨",
} as const
export type DraftState = keyof typeof previewStates
export function initialDraft(id: string): DraftState {
  if (id === "example-1") return "ready"
  if (id === "example-3") return "offline"
  if (id === "example-4") return "failed"
  return "idle"
}
const highlights = [
  [CircleCheck, "결정 사항", "일반 입장과 사전 예약 대기 줄을 분리합니다."],
  [
    Clock3,
    "변경 사유",
    "입구 혼잡을 줄이기 위해 안내 표지를 광장 앞으로 옮깁니다.",
  ],
  [CircleAlert, "확인 필요", "우천 시 대기 장소를 시설팀과 협의해야 합니다."],
] as const
function Summary() {
  return (
    <div className="mt-4 space-y-4">
      <p className="text-base leading-7 font-semibold break-keep">
        개막식 입장 동선과 안내 인력 배치를 논의했습니다. 이도윤 님이 개막 전날
        안내 표지 위치를 확인합니다.
      </p>
      <dl className="grid gap-3 border-t border-primary/15 pt-4">
        {highlights.map(([Icon, label, description]) => (
          <div
            key={label}
            className="grid gap-1 text-sm leading-6 break-keep @4xl:grid-cols-[6.5rem_1fr]"
          >
            <dt
              className={cn(
                "flex items-start gap-2 font-semibold text-primary",
                label === "확인 필요" && "text-warning-foreground"
              )}
            >
              <Icon className="mt-1 size-4" aria-hidden />
              {label}
            </dt>
            <dd>{description}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function DraftPreview({
  state,
  generate,
}: {
  state: Exclude<DraftState, "idle">
  generate: () => void
}) {
  const busy = state === "busy"
  const mobile = useIsMobile()
  return (
    <section
      aria-label="AI 회의록 초안"
      className={cn(
        panel,
        "flex flex-col border-primary/25 bg-linear-to-br from-accent/70 via-card to-card"
      )}
    >
      <SectionTitle
        icon={Sparkles}
        action={
          state === "ready" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 px-3"
              onClick={() => {
                const section = document.getElementById("meeting-topics")
                section
                  ?.querySelector<HTMLElement>('[role="textbox"]')
                  ?.focus({ preventScroll: true })
                section?.scrollIntoView({ block: "start" })
              }}
            >
              <Pencil aria-hidden />
              수정
            </Button>
          )
        }
      >
        <span className="text-primary">AI 회의록 초안</span>
      </SectionTitle>
      <div aria-live="polite" className="flex flex-1 flex-col">
        {state === "ready" ? (
          <>
            <Summary />
            <p className="mt-auto pt-4 text-xs leading-5 text-muted-foreground">
              겨울빛 축제 예시입니다. 입력한 메모는 AI에 전송되지 않습니다.
            </p>
          </>
        ) : (
          <div className="m-auto flex max-w-sm flex-col items-center gap-2 px-2 py-7 text-center text-sm leading-6 break-keep text-muted-foreground">
            {busy && (
              <>
                <Spinner
                  aria-label="AI 생성 중"
                  className="mb-1 size-6 text-primary"
                />
                <p className="font-semibold text-foreground">
                  회의 메모에서 결정 사항과 후속 업무를 정리하고 있어요.
                </p>
                <p>예시 화면에서는 메모를 전송하지 않습니다.</p>
              </>
            )}
            {state === "failed" && (
              <>
                <TriangleAlert
                  className="mb-1 size-6 text-warning-foreground"
                  aria-hidden
                />
                <p className="font-semibold text-foreground">
                  초안을 만들지 못했습니다.
                </p>
                <p>메모와 작성한 내용은 그대로 남아 있습니다.</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-2"
                  disabled={mobile}
                  onClick={generate}
                >
                  <RefreshCw aria-hidden />
                  다시 생성
                </Button>
              </>
            )}
            {state === "offline" && (
              <>
                <MonitorOff aria-hidden className="mb-1 size-7 text-primary" />
                <p className="font-semibold text-foreground">PC 연결 안 됨</p>
                <p>
                  PC에서 ‘내 계정’을 열고 도우미를 설치한 뒤 AI 서비스를 선택해
                  연결하세요.
                </p>
                <p className="text-xs">
                  현재는 연결 방법만 미리 볼 수 있습니다.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
