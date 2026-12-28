import {
  CircleCheck,
  LogIn,
  MonitorDown,
  Sparkles,
  SquareTerminal,
} from "lucide-react"
import { GoogleMark } from "@/components/common/google-mark"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"

const helperStates = [
  {
    value: "install",
    label: "설치 안 됨",
    icon: MonitorDown,
    title: "Windows용 도우미 설치",
    detail:
      "출시 후 이 페이지에서 도우미를 내려받고, 회의록을 만들 때만 직접 실행하세요.",
  },
  {
    value: "login",
    label: "로그인 필요",
    icon: LogIn,
    title: "PC에서 본인 계정으로 로그인",
    detail:
      "도우미에서 Codex를 선택하고 ChatGPT 로그인을 완료하세요. 비밀번호나 인증 코드는 여기에 입력하지 마세요.",
  },
  {
    value: "ready",
    label: "사용 가능",
    icon: CircleCheck,
    title: "PC 연결 완료 예시",
    detail:
      "회의록 작성 화면에서 ‘AI 회의록 생성’을 누르고 보낼 메모를 먼저 확인하세요. 도우미를 종료하면 연결이 끊깁니다.",
  },
] as const

export function AiConnectionSettings() {
  return (
    <section
      id="ai-connection"
      aria-labelledby="ai-connection-title"
      className="min-w-0 scroll-mt-20 rounded-2xl border bg-card px-5 py-5 break-keep shadow-xs sm:px-6"
    >
      <h2
        id="ai-connection-title"
        className="flex items-center gap-2 font-semibold"
      >
        <Sparkles className="size-5 text-primary" aria-hidden />
        AI 연결
      </h2>
      <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
        AI 회의록은 준비 중입니다.
      </p>
      {/* 연결 기능을 만들기 전에는 서비스별 안내와 상태 예시를 운영 화면에 내지 않습니다. */}
      {process.env.NODE_ENV === "development" && (
        <>
          <Accordion className="mt-3">
            <AccordionItem value="codex">
              <AccordionTrigger className="items-center gap-2 py-4 hover:no-underline">
                <SquareTerminal className="size-5 shrink-0" aria-hidden />
                <span className="flex-1 font-semibold">Codex</span>
                <Badge
                  variant="secondary"
                  className="bg-primary/10 text-primary"
                >
                  기본 · 준비 중
                </Badge>
              </AccordionTrigger>
              <AccordionContent className="pb-2 leading-6 text-muted-foreground">
                본인의 ChatGPT 계정으로 연결할 예정입니다. 구독 이용 조건을
                확인한 뒤 연결 기능을 엽니다. 데이터 사용 설정은 ChatGPT의 설정
                → 데이터 제어 → ‘모두를 위한 모델 개선’에서 확인하세요.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="antigravity">
              <AccordionTrigger className="items-center gap-2 py-4 hover:no-underline">
                <GoogleMark />
                <span className="flex-1 font-semibold">Antigravity</span>
                <Badge variant="secondary">권한 확인 중</Badge>
              </AccordionTrigger>
              <AccordionContent className="pb-2 leading-6 text-muted-foreground">
                파일 접근, 명령 실행, 웹 검색 차단을 확인할 때까지 연결을
                보류합니다. Google Antigravity(agy)에서 사용 데이터 수집을
                끄려면 /config를 열고 ‘Enable Telemetry’를 끄세요. 기밀 자료는
                입력하지 마세요.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <div className="mt-4 rounded-xl border p-3 sm:p-4">
            <h3 className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold">
              PC 도우미 <Badge variant="secondary">상태 미리보기</Badge>
            </h3>
            <Tabs defaultValue="install">
              <TabsList
                className="w-full group-data-horizontal/tabs:h-10"
                aria-label="PC 도우미 상태 미리보기"
              >
                {helperStates.map((item) => (
                  <TabsTrigger
                    className="px-1 text-xs sm:text-sm"
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </TabsTrigger>
                ))}
              </TabsList>
              {helperStates.map(({ value, icon: Icon, title, detail }) => (
                <TabsContent
                  value={value}
                  key={value}
                  className="flex items-start gap-2.5 pt-2 text-sm leading-6"
                >
                  <Icon
                    className="mt-0.5 size-5 shrink-0 text-primary"
                    aria-hidden
                  />
                  <div>
                    <strong className="font-semibold">{title}</strong>
                    <p className="mt-1 text-muted-foreground">{detail}</p>
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            실제 연결 상태와 무관한 예시입니다. AI 초안 생성은 Windows PC에서만
            지원할 예정입니다.
          </p>
        </>
      )}
    </section>
  )
}
