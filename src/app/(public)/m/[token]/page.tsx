import { Download } from "lucide-react"
import { notFound } from "next/navigation"
import { MinutesDocument } from "@/components/sections/shared-minutes/minutes-document"
import { buttonVariants } from "@/components/ui/button"
import { getSharedMinutes } from "@/lib/minutes-store/public"

export const dynamic = "force-dynamic"

export default async function SharedMinutesPage({
  params,
}: PageProps<"/m/[token]">) {
  const { token } = await params
  const result = await getSharedMinutes(token)
  if (result.kind === "notFound") notFound()
  if (result.kind === "error") throw new Error("회의록을 불러올 수 없습니다.")

  return (
    <article className="mx-auto w-full max-w-4xl bg-card px-4 py-6 sm:my-8 sm:rounded-2xl sm:border sm:px-10 sm:py-9 sm:shadow-xs">
      <div className="mb-6 flex items-center justify-between gap-3 border-b pb-5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          회의록
        </h1>
        <a
          href={`/m/${token}/pdf`}
          className={buttonVariants({
            size: "lg",
            className: "h-11 gap-2 rounded-[10px] font-semibold",
          })}
        >
          <Download aria-hidden /> PDF 다운로드
        </a>
      </div>
      <MinutesDocument data={result.minutes} />
    </article>
  )
}
