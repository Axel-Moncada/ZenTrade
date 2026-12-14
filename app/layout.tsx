import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import icon from "@/data/assets/Favicon-2.png";
import { Toaster } from "sonner";
import { Providers } from "./providers";
import { SupportChat } from "@/components/landing/support-chat";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";

const GA_ID = "G-DD0ZL0XYVT";
// Tag de Google Ads (AW-…): solo si está configurado. Las conversiones se importan desde GA4.
const RAW_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? "";
const ADS_ID = /^AW-\d+$/.test(RAW_ADS_ID) ? RAW_ADS_ID : undefined;

const inter = Inter({ subsets: ["latin"] });

const SITE_URL = "https://www.zen-trader.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ZenTrade — Trading Journal for Prop Firm Futures Traders",
    template: "%s | ZenTrade",
  },
  description:
    "The AI trading journal built to help futures traders pass prop firm evaluations (Apex, TopStep, FTMO). Track drawdown, consistency rules and revenge trading in one place.",
  keywords: [
    "trading journal",
    "futures trading journal",
    "prop firm trading journal",
    "Apex Trader Funding",
    "TopStep",
    "FTMO",
    "TradeZella alternative",
    "consistency rule",
    "trailing drawdown",
    "ZenTrade",
  ],
  authors: [{ name: "ZenTrade", url: SITE_URL }],
  creator: "ZenTrade",
  publisher: "ZenTrade",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: "es_ES",
    url: SITE_URL,
    siteName: "ZenTrade",
    title: "ZenTrade — Trading Journal for Prop Firm Futures Traders",
    description:
      "Pass your Apex, TopStep or FTMO evaluation with a journal that tracks drawdown, consistency rules and revenge trading.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "ZenTrade — Trading Journal for Prop Firm Futures Traders",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ZenTrade — Trading Journal for Prop Firm Futures Traders",
    description:
      "Pass your Apex, TopStep or FTMO evaluation with a journal that tracks drawdown, consistency rules and revenge trading.",
    images: ["/og-image.png"],
    creator: "@zentrade",
  },
  icons: {
    icon: icon.src,
    shortcut: icon.src,
    apple: icon.src,
  },
  category: "finance",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      {/* Inline script runs before hydration to apply saved theme without flash */}
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('zentrade-theme');if(t==='light')document.documentElement.classList.add('light-mode');}catch(e){}})();`,
          }}
        />
        {/* llms.txt — descubrimiento para LLMs (ChatGPT, Claude, Perplexity, Gemini) */}
        <link rel="llms-txt" href="/llms.txt" />
      </head>
      <body className={inter.className}>
        <Providers>
          {children}
          <SupportChat />
          <Toaster richColors theme="dark" position="bottom-right" />
        </Providers>
        {/* T2.4: Vercel Web Analytics (Axel lo activa en el panel de Vercel → Analytics) */}
        <Analytics />
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
          strategy="afterInteractive"
        />
        <Script id="ga4-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_ID}', { page_path: window.location.pathname });${
              ADS_ID ? `
            gtag('config', '${ADS_ID}');` : ""
            }
          `}
        </Script>
      </body>
    </html>
  );
}
