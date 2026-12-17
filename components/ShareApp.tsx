"use client";

/**
 * 앱을 다른 사람에게 알리는 '공유하기' 버튼 (시작 화면 아래).
 * - 휴대폰·아이패드: 기기의 공유 창(카톡·문자 등)을 띄운다
 * - 공유 창이 없는 브라우저(컴퓨터 등): 주소를 복사하고 알려 준다
 * 받는 쪽에 보이는 미리보기 카드(그림·제목)는 app/layout.tsx의 openGraph에서 정한다.
 */
import { useState } from "react";
import { SITE_URL } from "@/lib/config";

const SHARE_URL = `${SITE_URL}/`;
const SHARE_TITLE = "앙데팡당";
const SHARE_TEXT = "앙데팡당 — 누구의 전시든, 지도 위에 평등하게";

export default function ShareApp() {
  const [note, setNote] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNote(msg);
    window.setTimeout(() => setNote(null), 2200);
  };

  const onClick = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url: SHARE_URL });
        return;
      } catch (e) {
        // 공유 창을 그냥 닫은 경우엔 아무것도 하지 않는다
        if ((e as DOMException)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      flash("링크가 복사됐어요");
    } catch {
      flash(SHARE_URL.replace(/^https:\/\//, ""));
    }
  };

  return (
    <button type="button" className="install-btn share-btn" onClick={onClick}>
      <svg className="share-ico" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3v12M8 7l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span aria-live="polite">{note ?? "친구에게 공유하기"}</span>
    </button>
  );
}
