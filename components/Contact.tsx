import { CONTACT_EMAIL, OPERATOR_NAME, PRIVACY_OFFICER } from "@/lib/config";

/** 문의처. 값은 lib/config.ts에서 바꾼다 */
export default function Contact() {
  if (!CONTACT_EMAIL) return <p>문의 이메일을 준비하고 있어요.</p>;
  return (
    <p>
      운영자: {OPERATOR_NAME}<br />
      개인정보 보호책임자: {PRIVACY_OFFICER}<br />
      이메일: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    </p>
  );
}
