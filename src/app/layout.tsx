import type { Metadata } from "next";
import "./globals.css";
import "./erp-theme.css";
import ModulePopupNavigation from "./module-popup-navigation";
export const metadata: Metadata = { title: "Howdage | Fleet Management", description: "Howdage fleet and transport operations management" };
export default function RootLayout({children}:{children:React.ReactNode}) {
 return <html lang="en"><body>{children}<ModulePopupNavigation /></body></html>;
}
