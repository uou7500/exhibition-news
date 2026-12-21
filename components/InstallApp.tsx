"use client";

/**
 * '홈 화면에 추가' 도우미.
 * - 서비스 워커 등록(인터넷이 잠깐 끊겨도 앱이 열림)
 * - 브라우저가 설치 창을 줄 수 있으면(크롬 등의 beforeinstallprompt) 그 창을 띄운다
 * - 설치 창이 없으면 브라우저별 방법을 보여 준다:
 *   아이폰·아이패드 Safari, 갤럭시 기본 '삼성 인터넷', 안드로이드 크롬(설치 창을 한 번 닫았을 때),
 *   카카오톡·인스타그램 등 앱 안 화면(여기서는 추가가 안 되므로 기본 브라우저로 열도록)
 * - 이미 홈 화면 앱으로 열었으면 아무것도 보이지 않는다
 */
import { useEffect, useState } from "react";
import { isStoreApp } from "@/lib/reminders";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** 설치 창이 없을 때 어떤 안내를 보여 줄지 */
type Kind = "kakao" | "inapp" | "ios" | "samsung" | "android";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function detectKind(): Kind | null {
  const ua = navigator.userAgent;
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  if (/NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|DaumApps|everytimeApp|BAND\//i.test(ua)) return "inapp";
  if (/iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/SamsungBrowser/i.test(ua)) return "samsung";
  if (/Android/i.test(ua)) return "android";
  return null; // 컴퓨터: 브라우저 설치 창이 올 때만 버튼을 보인다
}

/** 카카오톡 안 화면에서 휴대폰 기본 브라우저로 같은 주소를 연다 */
function openOutsideKakao() {
  window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(window.location.href)}`;
}

export default function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [show, setShow] = useState(false);
  const [guide, setGuide] = useState(false);

  useEffect(() => {
    if (isStoreApp()) return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
    }
    if (isStandalone()) return;
    const k = detectKind();
    setKind(k);
    if (k) setShow(true);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
      setShow(true);
    };
    const onInstalled = () => setShow(false);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!show) return null;

  const onClick = () => {
    if (prompt) {
      setGuide(false);
      prompt.prompt().catch(() => setGuide(true));
      // 설치 창은 한 번만 쓸 수 있다. 닫았다면 다음부터는 직접 추가하는 방법을 보여 준다.
      prompt.userChoice.then(() => setPrompt(null)).catch(() => setPrompt(null));
      return;
    }
    setGuide((v) => !v);
  };

  const hasGuide = kind !== null;

  return (
    <div className="install">
      <button type="button" className="install-btn" onClick={onClick} aria-expanded={!prompt && hasGuide ? guide : undefined}>
        <span className="install-ico" aria-hidden="true">＋</span>
        홈 화면에 앱으로 추가
      </button>
      {guide && kind === "ios" && (
        <ol className="install-guide">
          <li>
            Safari 아래(아이패드는 위)의 <b>공유</b> 버튼
            <svg className="install-share" viewBox="0 0 24 24" aria-label="공유 아이콘" role="img">
              <path d="M12 3v12M8 7l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            을 눌러요.
          </li>
          <li>
            목록을 내려 <b>홈 화면에 추가</b>를 누르고, 오른쪽 위 <b>추가</b>를 눌러요.
          </li>
          <li>홈 화면의 &lsquo;앙데팡당&rsquo; 아이콘으로 열면 앱처럼 전체 화면으로 열려요.</li>
        </ol>
      )}
      {guide && kind === "samsung" && (
        <ol className="install-guide">
          <li>
            화면 아래쪽 <b>≡ 메뉴</b> 버튼을 눌러요.
          </li>
          <li>
            <b>현재 페이지 추가</b>(또는 <b>페이지 추가</b>)를 누르고 <b>홈 화면</b>을 골라요.
          </li>
          <li>
            주소창 옆에 <b>설치</b>(⬇) 아이콘이 보이면 그걸 눌러도 돼요.
          </li>
          <li>홈 화면의 &lsquo;앙데팡당&rsquo; 아이콘으로 열면 앱처럼 전체 화면으로 열려요.</li>
        </ol>
      )}
      {guide && kind === "android" && (
        <ol className="install-guide">
          <li>
            오른쪽 위 <b>⋮</b>(점 세 개) 메뉴를 눌러요.
          </li>
          <li>
            <b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 누르고 <b>설치</b>(추가)를 눌러요.
          </li>
          <li>홈 화면의 &lsquo;앙데팡당&rsquo; 아이콘으로 열면 앱처럼 전체 화면으로 열려요.</li>
        </ol>
      )}
      {guide && kind === "kakao" && (
        <div className="install-guide">
          <p className="install-note">카카오톡 안 화면에서는 홈 화면에 추가할 수 없어요. 휴대폰 기본 브라우저로 열어서 추가해 주세요.</p>
          <button type="button" className="install-open" onClick={openOutsideKakao}>
            기본 브라우저로 열기
          </button>
          <p className="install-note">안 열리면 화면 구석의 <b>⋮</b> 또는 <b>공유</b> 메뉴에서 <b>다른 브라우저로 열기</b>를 눌러요.</p>
        </div>
      )}
      {guide && kind === "inapp" && (
        <div className="install-guide">
          <p className="install-note">
            앱 안 화면(인스타그램·네이버 등)에서는 홈 화면에 추가할 수 없어요. 화면 구석의 <b>⋮</b> 또는 <b>…</b> 메뉴에서{" "}
            <b>다른 브라우저로 열기</b>(아이폰은 <b>Safari로 열기</b>)를 누른 뒤 다시 이 버튼을 눌러 주세요.
          </p>
        </div>
      )}
    </div>
  );
}
