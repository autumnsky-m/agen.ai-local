import "server-only"
import type { PublicMinutes } from "@/lib/minutes/public"
import { createAdminClient } from "@/lib/supabase/admin"
import { publicMinutesSchema } from "@/lib/validations/minutes"
import { shareTokenSchema } from "@/lib/validations/quote"

type SharedResult =
  | { kind: "ok"; minutes: PublicMinutes }
  | { kind: "notFound" }
  | { kind: "error" }

// 만료와 휴지통 여부는 DB 시각으로 판정한다. 편집 원본과 회원 세션은 조회하지 않는다.
export async function getSharedMinutes(token: string): Promise<SharedResult> {
  if (!shareTokenSchema.safeParse(token).success) return { kind: "notFound" }
  try {
    const { data, error } = await createAdminClient().rpc("shared_minutes", {
      p_token: token,
    })
    if (error) throw new Error()
    if (data === null) return { kind: "notFound" }
    return { kind: "ok", minutes: publicMinutesSchema.parse(data) }
  } catch {
    console.error(
      JSON.stringify({ event: "shared_minutes", stage: "read", status: 503 })
    )
    return { kind: "error" }
  }
}
