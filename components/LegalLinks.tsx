import Link from "next/link";

/**
 * 개인정보처리방침·이용약관·관계자 안내 (시작 화면과 목록 맨 아래).
 * 관계자 안내(/partners/) 링크 이름: 시작 화면은 '전시 등록 요청하기',
 * 목록 아래는 바로 위에 같은 이름의 등록 버튼이 있으므로 '전시 정보 수정·문의'(partnersLabel).
 */
export default function LegalLinks({ partnersLabel = "전시 등록 요청하기" }: { partnersLabel?: string }) {
  return (
    <nav className="legal-links" aria-label="앱 안내">
      <Link href="/privacy/" prefetch={false}>개인정보처리방침</Link>
      <Link href="/terms/" prefetch={false}>이용약관·문의</Link>
      <Link href="/partners/" prefetch={false}>{partnersLabel}</Link>
    </nav>
  );
}
