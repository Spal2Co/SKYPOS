import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "วรรณสังฆภัณฑ์ POS",
  description: "ระบบจัดการร้านสังฆภัณฑ์",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th"><body>{children}</body></html>;
}
