import Link from "next/link";

/** 개인정보처리방침·이용약관·관계자 안내 (시작 화면과 목록 맨 아래) */
export default function LegalLinks() {
  return (
    <nav className="legal-links" aria-label="앱 안내">
      <Link href="/privacy/" prefetch={false}>개인정보처리방침</Link>
      <Link href="/terms/" prefetch={false}>이용약관·문의</Link>
      <Link href="/partners/" prefetch={false}>전시·공간 관계자</Link>
    </nav>
  );
}
