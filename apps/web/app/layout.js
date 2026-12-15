import "./globals.css";
import "./peeks.css";

export const metadata = {
  title: "AXdea · 아이디어 놀이터",
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f6f8f6",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko" data-theme="light">
      <body>{children}</body>
    </html>
  );
}
