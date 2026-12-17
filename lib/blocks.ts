// 방명록에서 '이 사람 글 안 보기'. 이 기기(브라우저)에만 저장한다.
const KEY = "andepandang-blocked";

export function loadBlocked(): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return new Set(Array.isArray(v) ? v : []);
  } catch {
    return new Set();
  }
}

export function saveBlocked(ids: Set<string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids]));
  } catch {}
}
