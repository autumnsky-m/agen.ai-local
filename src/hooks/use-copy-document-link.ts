import { useCopyToClipboard } from "usehooks-ts"

export function useCopyDocumentLink() {
  const [, copy] = useCopyToClipboard()
  return async (path: string, checkLink: () => Promise<boolean | null>) => {
    const url = new URL(path, window.location.origin).href
    const check = checkLink()
    const text = check.then((open) => {
      if (!open) throw new Error("열리지 않는 링크")
      return new Blob([url], { type: "text/plain" })
    })
    text.catch(() => {})
    try {
      // Safari에서는 사용자 클릭 중에 확인 중인 값을 먼저 맡겨야 한다.
      await navigator.clipboard.write([
        new ClipboardItem({ "text/plain": text }),
      ])
      return "copied"
    } catch {
      const open = await check
      if (open === false) return "closed"
      if (open === null) return "unknown"
      return (await copy(url)) ? "copied" : "denied"
    }
  }
}
