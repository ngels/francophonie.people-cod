import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Francophonie D.R.Congo",
  description: "Gallery and resources for People of COD",
  icons: {
    icon: "/amb_vers.png",
    shortcut: "/amb_vers.png",
    apple: "/amb_vers.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
