import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Form — Train with direction",
  description: "Personalized training, gym reservations, and coaching.",
};

export const viewport: Viewport = { themeColor: "#14211d" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
