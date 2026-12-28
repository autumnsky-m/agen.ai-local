// Google은 앱 안에 내장된 브라우저의 로그인을 막으므로 카카오톡은 바깥 브라우저로 안내합니다.
export function isKakaoTalk(userAgent: string | null) {
  return userAgent?.includes("KAKAOTALK") ?? false
}

// 카카오톡의 비공개 주소 형식입니다. 동작하지 않을 때를 위해 화면에 주소 복사를 함께 둡니다.
export function externalBrowserUrl(url: string) {
  return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`
}
