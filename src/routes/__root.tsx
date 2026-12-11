import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router"
import { AuthProvider } from "@/lib/auth/provider"
import { PreviewHostBridge } from "@/components/preview-host-bridge"
import { ThemeProvider, useTheme } from "@/components/theme"
import "../styles.css"

const themeBoot = `(function(){try{var t=localStorage.getItem("lg-theme");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);var h=document.documentElement;if(d)h.classList.add("dark");h.dataset.theme=d?"dark":"light";h.style.colorScheme=d?"dark":"light";}catch(e){}})();`
const mobilePlatformBoot = `(function(){var n=navigator;var u=n.userAgent||"";var ios=/iPhone|iPad|iPod/i.test(u)||(n.platform==="MacIntel"&&n.maxTouchPoints>1);document.documentElement.dataset.mobileOs=ios?"ios":/Android/i.test(u)?"android":"other";})();`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "桃绿 — 个人主页" },
      {
        name: "description",
        content: "前端开发者，探索设计为软件带来的改进。人在中国。",
      },
      { name: "theme-color", content: "#f3efe6" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,620&family=Noto+Sans+SC:wght@400;500;600&family=Noto+Serif+SC:wght@500;600&display=swap",
      },
    ],
  }),
  component: Root,
})

function Root() {
  return (
    <ThemeProvider>
      <RootDocument />
    </ThemeProvider>
  )
}

function RootDocument() {
  const { dark } = useTheme()
  return (
    <html lang="zh-CN" className={dark ? "dark" : undefined} data-theme={dark ? "dark" : "light"} style={{ colorScheme: dark ? "dark" : "light" }} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: mobilePlatformBoot }} />
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  )
}
