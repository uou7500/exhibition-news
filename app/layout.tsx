import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_URL } from "@/lib/config";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const DESCRIPTION = "누구의 전시든, 지도 위에 평등하게. 전국의 미술 전시와 독립공간, 졸업전시를 지도에서 찾아보세요.";
// 공유했을 때 카톡·문자에 보이는 미리보기 그림 (1200x630, 받는 쪽 서버가 읽으므로 전체 주소로)
const OG_IMAGE = { url: `${SITE_URL}/og.jpg`, width: 1200, height: 630, alt: "앙데팡당 — 누구의 전시든, 지도 위에 평등하게" };

export const metadata: Metadata = {
  title: "앙데팡당",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "앙데팡당",
    title: "앙데팡당",
    description: DESCRIPTION,
    url: `${SITE_URL}/`,
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: "앙데팡당", description: DESCRIPTION, images: [OG_IMAGE.url] },
  applicationName: "앙데팡당",
  // 홈 화면에 추가(PWA): 앱 이름·아이콘·전체 화면
  manifest: `${BASE}/manifest.webmanifest`,
  icons: {
    icon: [
      { url: `${BASE}/icons/favicon-32.png`, sizes: "32x32", type: "image/png" },
      { url: `${BASE}/icons/icon-192.png`, sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: `${BASE}/icons/apple-touch-icon.png`, sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "앙데팡당", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbf8" },
    { media: "(prefers-color-scheme: dark)", color: "#121821" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;500;600&family=IBM+Plex+Mono:wght@500&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
