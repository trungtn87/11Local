import { Outlet, ScrollRestoration } from "react-router-dom";
import { SiteNav } from "@/components/site-nav";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/500-italic.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "./globals.css";

export default function Layout() {
  return (
    <>
        <SiteNav />
        <Outlet />
        <ScrollRestoration />
        <footer className="footer">
          © Gia đình Gấu · <a href="/chinh-sach-bao-mat">Chính sách bảo mật</a> · <a href="/dieu-khoan-su-dung">Điều khoản</a>
        </footer>
    </>
  );
}
