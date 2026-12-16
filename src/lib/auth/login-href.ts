// 로그인 페이지 주소 (클라이언트·서버 공용 순수 함수)
// proxy.ts와 같은 방식으로 원래 경로를 next에 담아, 로그인 후 보던 화면으로 돌아오게 한다

export const LOGIN_PATH = "/login"

/** 현재 경로(쿼리 포함)를 next로 담은 로그인 주소. 경로가 없으면 next 없이 반환 */
export function buildLoginHref(currentPath?: string) {
  if (!currentPath) return LOGIN_PATH
  return `${LOGIN_PATH}?${new URLSearchParams({ next: currentPath }).toString()}`
}
