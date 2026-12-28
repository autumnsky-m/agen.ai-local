"use client"

import { useMediaQuery } from "react-responsive"
import { useIsClient } from "usehooks-ts"

import { breakpoints } from "@/config/breakpoints"

/**
 * 모바일 화면(md 미만) 여부를 반환합니다.
 *
 * - 화면 감지: react-responsive `useMediaQuery`
 * - 하이드레이션 안전: usehooks-ts `useIsClient`
 *   서버 렌더링과 첫 클라이언트 렌더링은 항상 false로 맞추고,
 *   마운트 이후 실제 값으로 갱신해 hydration 불일치를 방지합니다.
 *
 * shadcn `sidebar` 컴포넌트가 이 훅(이름: useIsMobile)을 사용하므로 이름을 유지합니다.
 */
export function useIsMobile(unit: "px" | "rem" = "px") {
  const isClient = useIsClient()
  // Tailwind의 md:와 함께 표시 여부를 제어할 때는 사용자 기본 글꼴 크기를 따릅니다.
  const isMobile = useMediaQuery(
    unit === "rem"
      ? { query: `not all and (min-width: ${breakpoints.md / 16}rem)` }
      : { maxWidth: breakpoints.md - 1 }
  )

  return isClient && isMobile
}
