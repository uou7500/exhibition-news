// 지도 핀 이름표: 전시 이름 + 방명록 글 수 (카카오맵·세계 지도가 같이 쓴다. 임시 지도는 JSX로 같은 모양)

/** 이름표 요소: <span class="lab"><span class="lab-t">제목</span><span class="lab-n">3</span></span> */
export function labelElement(title: string): HTMLSpanElement {
  const lab = document.createElement("span");
  lab.className = "lab";
  const t = document.createElement("span");
  t.className = "lab-t";
  t.textContent = title;
  const n = document.createElement("span");
  n.className = "lab-n";
  lab.append(t, n);
  return lab;
}

/** 방명록 글 수 넣기 (0이면 비워서 숨김) */
export function setLabelCount(pinEl: HTMLElement, count: number | undefined) {
  const n = pinEl.querySelector(".lab-n");
  if (!n) return;
  const text = count ? String(count) : "";
  if (n.textContent !== text) {
    n.textContent = text;
    n.setAttribute("aria-label", count ? `방명록 ${count}개` : "");
  }
}
