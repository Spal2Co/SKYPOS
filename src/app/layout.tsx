import type { Metadata, Viewport } from "next";
import RegisterSw from "@/components/RegisterSw";
import "./globals.css";

export const metadata: Metadata = {
  title: "วรรณสังฆภัณฑ์ POS",
  description: "ระบบจัดการร้านสังฆภัณฑ์",
  icons: { apple: "/pwa-icon/180" },
};

export const viewport: Viewport = { themeColor: "#5a1e1a" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th"><body>{children}<RegisterSw /></body></html>;
}
