// 지도 핀 이름표 + 방명록 글 수 말풍선 (카카오맵·세계 지도가 같이 쓴다. 임시 지도는 JSX로 같은 모양)

/** 이름표 요소: <span class="lab"><span class="lab-t">제목</span></span> */
export function labelElement(title: string): HTMLSpanElement {
  const lab = document.createElement("span");
  lab.className = "lab";
  const t = document.createElement("span");
  t.className = "lab-t";
  t.textContent = title;
  lab.append(t);
  return lab;
}

/** 말풍선에 넣을 글자: 100개부터는 99+ */
export function noteText(count: number | undefined): string {
  if (!count) return "";
  return count > 99 ? "99+" : String(count);
}

/** 핀 오른쪽 방명록 말풍선 넣기·고치기 (0이면 없앤다) */
export function setPinNoteCount(pinEl: HTMLElement, count: number | undefined) {
  let n = pinEl.querySelector<HTMLSpanElement>(".mk-note");
  const text = noteText(count);
  if (!text) {
    n?.remove();
    return;
  }
  if (!n) {
    n = document.createElement("span");
    n.className = "mk-note";
    pinEl.append(n);
  }
  if (n.textContent !== text) {
    n.textContent = text;
    n.classList.toggle("long", text.length > 2);
    n.setAttribute("aria-label", `방명록 ${count}개`);
  }
}
