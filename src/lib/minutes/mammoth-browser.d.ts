// 브라우저 전용 번들도 패키지의 공개 API와 같은 형식을 사용한다.
declare module "mammoth/mammoth.browser.js" {
  import mammoth from "mammoth"
  export default mammoth
}
