export async function pages<T>(
  get: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: unknown }>
) {
  const rows: T[] = []
  const size = 100
  for (;;) {
    const { data, error } = await get(rows.length, rows.length + size - 1)
    if (error || !data) throw new Error("목록 조회에 실패했습니다.")
    rows.push(...data)
    if (data.length < size) return rows
  }
}
