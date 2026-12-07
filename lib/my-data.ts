import { myUserId, rest, session } from "./supabase";

/** 서버의 내 익명 계정(방명록·신고·전시 등록 요청 포함)과 이 기기에 저장된 것을 모두 지운다 */
export async function deleteMyData(): Promise<void> {
  const uid = myUserId();
  if (uid) {
    // 로그인이 만료돼 새 익명 계정이 생겼다면 예전 글은 지울 수 없다 → 지웠다고 잘못 알리지 않게 멈춘다
    if ((await session()).user_id !== uid) throw new Error("session lost");
    await rest("rpc/delete_my_account", { method: "POST", auth: true, body: "{}" });
  }
  localStorage.clear();
}
