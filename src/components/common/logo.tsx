import Image from "next/image"
import Link from "next/link"

import { siteConfig } from "@/config/site"
import { cn } from "@/lib/utils"

/** 서비스 심벌은 견적서에 들어가는 공급자 로고와 별도로 관리합니다. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/agen-symbol.png"
      width={36}
      height={36}
      alt=""
      loading="eager"
      className={cn("size-9 shrink-0", className)}
    />
  )
}

type LogoProps = {
  className?: string
  /** false면 아이콘만 표시 */
  showName?: boolean
  /** false면 홈 링크 없이 로고만 표시 (고객용 화면은 이동 링크를 두지 않음) */
  asLink?: boolean
}

/** 사이트 로고 — 기본은 클릭하면 홈으로 이동 */
export function Logo({ className, showName = true, asLink = true }: LogoProps) {
  const classes = cn("inline-flex items-center gap-2", className)
  const content = (
    <>
      <LogoMark />
      {showName ? (
        <Image
          src="/agen-wordmark.png"
          width={94}
          height={22}
          alt={siteConfig.name}
          loading="eager"
          className="h-[22px] w-auto"
        />
      ) : (
        <span className="sr-only">{siteConfig.name}</span>
      )}
    </>
  )

  if (!asLink) return <div className={classes}>{content}</div>

  return (
    <Link href="/" className={classes}>
      {content}
    </Link>
  )
}
