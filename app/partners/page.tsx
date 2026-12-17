import type { Metadata } from "next";
import Link from "next/link";
import Contact from "@/components/Contact";
import { CONTACT_EMAIL } from "@/lib/config";

export const metadata: Metadata = { title: "전시·공간 관계자 안내 — 앙데팡당" };

const mail = (subject: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

/** 미술관·갤러리·독립공간·학교·작가를 위한 안내: 전시 올리기, 정보 고치기·내리기, 협업 문의 */
export default function Partners() {
  return (
    <main className="legal">
      <article>
        <Link href="/">← 앙데팡당으로</Link>
        <h1>전시·공간 관계자 안내</h1>
        <p>앙데팡당은 전국의 미술 전시를 지도에서 찾아보는 앱입니다. 1884년 파리 앙데팡당전처럼 심사도 상도 없이, 누구의 전시든 지도 위에 같은 자리로 올립니다. 미술관·갤러리·독립공간·학교·작가 누구나 아래 방법으로 알려 주세요.</p>

        <h2>우리 전시를 올리고 싶어요</h2>
        <p>올리는 데 <b>비용은 없습니다.</b> 졸업전시, 독립공간 전시, 며칠만 여는 짧은 전시도 환영합니다.</p>
        <ul>
          <li>전시 이름, 장소, 도로명 주소, 기간은 꼭 적어 주세요. 포스터 그림 주소와 공식 안내 링크가 있으면 더 좋아요.</li>
          <li>보내 주신 내용은 사실인지 확인한 뒤 지도에 올립니다.</li>
          <li>연락처는 확인할 때만 쓰고 <b>공개하지 않습니다.</b></li>
        </ul>
        <p><Link className="btn" href="/?submit=1">전시 등록 요청하기</Link></p>
        <p>여러 전시를 한꺼번에 알리거나 해마다 일정을 보내고 싶다면 이메일로 보내 주셔도 됩니다.</p>

        <h2>정보가 틀렸어요 · 내려 주세요</h2>
        <p>날짜·주소·관람료가 바뀌었거나, 전시나 공간을 앱에서 빼고 싶다면 이메일로 알려 주세요. <b>전시 이름과 장소, 고칠 내용</b>을 적어 주시면 확인하는 대로 고치거나 내립니다.</p>
        {CONTACT_EMAIL && <p><a href={mail("[앙데팡당] 전시 정보 수정·삭제 요청")}>정보 수정·삭제 요청 메일 쓰기</a></p>}

        <h2>포스터와 소개글</h2>
        <p>전시 정보는 한국문화정보원 공공데이터와 각 공간·학교의 공식 사이트, 공식 보도자료, 미술 매체에서 모읍니다. 포스터는 공식 출처의 그림을 출처 링크와 함께 보여 주고, 소개글은 앙데팡당이 짧게 풀어 씁니다. 그림이나 글을 쓰지 않기를 바라시면 알려 주세요. 바로 내리겠습니다.</p>

        <h2>앙데팡당이 하지 않는 것</h2>
        <ul>
          <li>전시에 별점이나 순위를 매기지 않습니다. 관람객 글은 점수 없는 방명록으로만 받습니다.</li>
          <li>이용자의 위치를 서버로 보내거나 저장하지 않습니다.</li>
        </ul>

        <h2>협업 · 취재 · 그 밖의 문의</h2>
        <p>지역 전시 지도, 졸업전시 시즌 협력, 취재, 제안은 이메일로 보내 주세요.</p>
        {CONTACT_EMAIL && <p><a href={mail("[앙데팡당] 협업·문의")}>협업·문의 메일 쓰기</a></p>}
        <Contact />
        <p><Link href="/terms/">이용약관·문의</Link> · <Link href="/privacy/">개인정보처리방침</Link></p>
        <p className="legal-date">2026년 12월 17일 작성</p>
      </article>
    </main>
  );
}
