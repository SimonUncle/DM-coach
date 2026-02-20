import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "DM Coach - 뭐라고 답하지?",
  description: "카톡/DM 답장을 3초 안에 보내기 좋은 문장으로 만들어주는 커뮤니케이션 코치",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className={`${inter.className} bg-gray-50 min-h-screen`}>
        <main className="max-w-md mx-auto px-4 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
