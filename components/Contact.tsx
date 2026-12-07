import { CONTACT_EMAIL, OPERATOR_NAME } from "@/lib/config";

/** 문의처. 값은 lib/config.ts에서 바꾼다 */
export default function Contact() {
  if (!CONTACT_EMAIL) return <p>문의 이메일을 준비하고 있어요.</p>;
  return (
    <p>
      {OPERATOR_NAME && <>운영자·개인정보 보호책임자: {OPERATOR_NAME}<br /></>}
      이메일: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    </p>
  );
}
