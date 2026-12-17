/**
 * GitHub Pages에 올리기 위해 정적 파일로 내보낸다(output: "export").
 * 주소: https://andepandang.com/ (2026-12-17부터, 그 전엔 uou7500.github.io/exhibition-news/ 라 basePath가 필요했다).
 * 지금은 PAGES_BASE_PATH를 비워 빌드한다. 예전 주소로 들어오면 GitHub가 새 도메인으로 넘겨 준다.
 * @type {import('next').NextConfig}
 */
const basePath = process.env.PAGES_BASE_PATH ?? "";
const nextConfig = {
  reactStrictMode: true,
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};
export default nextConfig;
