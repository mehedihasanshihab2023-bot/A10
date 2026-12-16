import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { AuthProvider } from "@/components/providers/auth-provider";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: {
    default: "CareSync — Verified Specialists & Telehealth Consultations",
    template: "%s · CareSync",
  },
  description:
    "CareSync connects patients with verified medical specialists, guaranteed consultation slots, secure payments and AI-guided health triage across Bangladesh.",
  keywords: [
    "doctor appointment Bangladesh",
    "telehealth",
    "online doctor consultation",
    "specialist booking",
    "CareSync",
  ],
  openGraph: {
    title: "CareSync — Next-Gen Telehealth & Specialist Care",
    description:
      "Find verified specialists, lock a guaranteed consultation slot, pay securely and receive digital prescriptions — all in one place.",
    type: "website",
    siteName: "CareSync",
  },
  icons: { icon: "/icon.svg" },
};

const themeScript = `
(function() {
  try {
    var stored = localStorage.getItem('caresync-theme');
    var dark = stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (dark) document.documentElement.classList.add('dark');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={manrope.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <AuthProvider>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
          <Toaster
            position="top-right"
            richColors
            closeButton
            toastOptions={{
              style: { borderRadius: "14px", fontFamily: "var(--font-manrope)" },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
