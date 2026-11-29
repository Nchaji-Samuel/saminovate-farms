import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CookieBanner from "@/components/CookieBanner";
import { CartProvider } from "@/components/CartProvider";

export const metadata: Metadata = {
  title: "Saminovate Farms",
  description: "An E-Commerce Website created by Saminovate Farms",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-gray-100 text-gray-900">
        <CartProvider>
          <Header />
          {children}
          <Footer />
          <CookieBanner />
        </CartProvider>
      </body>
    </html>
  );
}