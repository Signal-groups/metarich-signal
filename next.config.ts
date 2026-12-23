import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  serverExternalPackages: ["exceljs", "pdf-parse"],
  // 예전 주소로 저장해 둔 즐겨찾기가 끊기지 않게 새 화면으로 보낸다
  async redirects() {
    return ["/underwriting", "/underwriting/index.html"].map((source) => ({ source, destination: "/insurance-tools/underwriting", permanent: false }));
  },
  outputFileTracingIncludes: {
    "/api/coverage-pro/excel-export": ["./public/templates/coverage/*.xlsx"],
  },
};

export default nextConfig;
