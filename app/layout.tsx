import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata = {
  title: "ReplayPatch Confidential — Prove QA passed, reveal nothing",
  description:
    "A Midnight Compact contract that proves a credentialed reviewer verified a build — without publishing the recording, the customer or the reviewer. Wave 3 of the Midnight Buildathon.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.variable}>
        <div className="shell">{children}</div>
      </body>
    </html>
  );
}