import "server-only"

import { z } from "zod"
import { createSupabaseClient } from "@/lib/supabase/server"
import { pages } from "@/lib/supabase/pages"
import type { MinutesFormValues, MinutesTask } from "@/lib/validations/minutes"
import {
  published,
  stopped,
  copied,
  editorRow,
  listEntry,
  signal,
  saved,
  statusSaved,
} from "./rows"

async function list() {
  const client = await createSupabaseClient()
  const rows = await pages((from, to) =>
    client
      .rpc("list_minutes_rows")
      .order("written_on", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  )
  return z.array(listEntry).parse(rows)
}

// 선택 목록에는 프로젝트명만 가져온다. 아직 첫 저장 전인 초안은 폴더를 만들지 않는다.
async function projects() {
  const client = await createSupabaseClient()
  const [manual, quotes, minutes] = await Promise.all([
    pages((from, to) =>
      client
        .from("project_folders")
        .select("name")
        .order("name")
        .range(from, to)
    ),
    pages((from, to) =>
      client
        .from("quotes")
        .select("project_name")
        .neq("project_name", "")
        .order("id")
        .range(from, to)
    ),
    pages((from, to) =>
      client
        .from("minutes")
        .select("project_name")
        .neq("project_name", "")
        .order("id")
        .range(from, to)
    ),
  ])
  return [
    ...new Set(
      [
        ...manual.map((row) => row.name),
        ...quotes.map((row) => row.project_name),
        ...minutes.map((row) => row.project_name),
      ].filter((name): name is string => !!name)
    ),
  ].sort((a, b) => a.localeCompare(b, "ko"))
}

async function openNew(exclude: string[], defaults: MinutesFormValues) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("open_new_minutes", {
    p_exclude: exclude,
    p_body: JSON.stringify(defaults),
  })
  return error ? null : z.uuid().nullable().parse(data)
}

async function duplicate(id: string) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("duplicate_minutes", { p_id: id })
  return error ? null : z.uuid().nullable().parse(data)
}

async function createCopy(values: MinutesFormValues) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("create_minutes_copy", {
    p_body: JSON.stringify(values),
  })
  if (error) throw new Error("회의록 사본을 저장하지 못했습니다.")
  return copied.parse(data)
}

async function watch(id: string, tab: string) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("watch_minutes", {
    p_id: id,
    p_tab: tab,
  })
  if (error) throw new Error("회의록 상태를 확인하지 못했습니다.")
  return signal.parse(data)
}

async function leave(tab: string) {
  const client = await createSupabaseClient()
  const { error } = await client.rpc("leave_minutes", { p_tab: tab })
  if (error) throw new Error("열람 상태를 정리하지 못했습니다.")
}

// 내보내기는 RLS가 허용한 문서의 존재만 확인하고 저장된 메모와 공유 토큰은 읽지 않는다.
async function isActive(id: string) {
  const client = await createSupabaseClient()
  const { data, error } = await client
    .from("minutes")
    .select("id")
    .eq("id", id)
    .maybeSingle()
  if (error) throw new Error("회의록을 확인하지 못했습니다.")
  return data?.id === id.toLowerCase()
}

async function getEditor(id: string) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("editor_minutes", { p_id: id })
  if (error) throw new Error("회의록을 불러오지 못했습니다.")
  if (data === null) {
    const result = await client.rpc("trashed_minutes", { p_id: id })
    if (result.error)
      throw new Error("회의록의 휴지통 상태를 확인하지 못했습니다.")
    const batch = result.data?.[0]
    return batch
      ? {
          kind: "trash" as const,
          folderId: batch.is_folder ? batch.batch_id : null,
        }
      : null
  }
  const row = editorRow.parse(data)
  if (row.id !== id.toLowerCase())
    throw new Error("회의록을 확인할 수 없습니다.")
  return row
}

async function save(id: string, revision: number, values: MinutesFormValues) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("save_minutes", {
    p_id: id,
    p_revision: revision,
    p_body: JSON.stringify(values),
  })
  if (error) throw new Error("회의록을 저장하지 못했습니다.")
  return saved.parse(data)
}

// 최초 공유와 갱신 모두 원본·업무·공개본을 하나의 트랜잭션에서 변경한다.
async function share(
  id: string,
  revision: number,
  values: MinutesFormValues,
  linkId: string | null
) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("share_minutes", {
    p_id: id,
    p_revision: revision,
    p_body: JSON.stringify(values),
    ...(linkId === null ? {} : { p_link: linkId }),
  })
  if (error) throw new Error("공유를 완료하지 못했습니다.")
  return published.parse(data)
}

async function unshare(id: string, linkId: string) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("unshare_minutes", {
    p_id: id,
    p_link: linkId,
  })
  if (error) throw new Error("공유를 중지하지 못했습니다.")
  return stopped.parse(data)
}

async function setStatus(
  task: string,
  version: number,
  status: MinutesTask["status"]
) {
  const client = await createSupabaseClient()
  const { data, error } = await client.rpc("set_minutes_task_status", {
    p_task: task,
    p_version: version,
    p_status: status,
  })
  if (error) throw new Error("후속 업무 상태를 저장하지 못했습니다.")
  return statusSaved.parse(data)
}

export const minutesStore = {
  save,
  share,
  unshare,
  setStatus,
  list,
  projects,
  openNew,
  duplicate,
  createCopy,
  getEditor,
  isActive,
  watch,
  leave,
}
