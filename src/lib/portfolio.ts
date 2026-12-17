export type Thought = {
  title: string
  excerpt: string
  date: string
  readTime: string
  body: string[]
}

export const personal = {
  name: "桃绿",
  firstName: "桃绿",
  lastName: "",
  title: "前端开发者",
  bio: "前端开发者，探索设计为软件带来的改进。",
  location: "中国",
  availability: "可以合作",
  email: "taocatawa@gmail.com",
  currentRole: {
    title: "平面设计",
    company: "LintOne",
    startYear: 2023,
  },
}

export const skills = ["图形与设计", "iOS开发", "Web前端"]

export const experience = [
  {
    year: "2023",
    from: 2023,
    to: 2023,
    role: "平面设计",
    company: "个人",
    description: "利用简洁而易读的设计，改进聊天里交互型机器人的体验。",
    technologies: ["设计", "聊天机器人"],
  },
  {
    year: "2024",
    from: 2024,
    to: 2024,
    role: "平面设计与交互型聊天应用开发",
    company: "个人",
    description: "把多样的 API 和好的设计放在一起，做出接近原生 App 的体验。",
    technologies: ["API", "交互"],
  },
  {
    year: "2025",
    from: 2025,
    to: 2025,
    role: "平面设计与 iOS 开发",
    company: "LintOne",
    description: "用 iOS 和 iPadOS，把想法做成能拿在手里的东西。",
    technologies: ["iOS", "iPadOS"],
  },
  {
    year: "2026",
    from: 2026,
    to: 2026,
    role: "平面设计与 Web 前端",
    company: "LintOne",
    description: "搭建自己的服务体系，把服务范围再拉开一圈。",
    technologies: ["Web"],
  },
]

export type ProjectKind = "product" | "research" | "interface"

export type Project = {
  title: string
  year: string
  kind: ProjectKind
  summary: string
  stack: string[]
  body: string[]
}

export const projects: Project[] = [
  {
    title: "OlindBot",
    year: "2023",
    kind: "product",
    summary: "一款图形化页面的 QQ Bot。",
    stack: ["QQ", "定制 UI"],
    body: [
      "没有把文字转成图片，而是试着做一套独立定制的界面。",
      "再用代理技术，在没有授权的时候，也能查到其他 Bot 提供的信息。",
    ],
  },
  {
    title: "OlindTouch",
    year: "2024",
    kind: "product",
    summary: "让图形化页面上的交互机器人可以模拟触摸。",
    stack: ["键盘", "触摸层"],
    body: [
      "按键对着键盘上的位置，坐标落在一层虚拟触摸上。",
      "不必记一长串指令，也可以像在网页上一样，用手指把事情做完。",
    ],
  },
  {
    title: "TelegramBot For LintOne",
    year: "2025",
    kind: "product",
    summary: "给 LintOne 做的 Telegram 机器人。",
    stack: ["Telegram", "小程序"],
    body: ["接上 Telegram 小程序和快捷指令，同一个项目可以在好几个平台上用。"],
  },
  {
    title: "LintUI",
    year: "2025",
    kind: "interface",
    summary: "一套全新的界面。",
    stack: ["液态玻璃"],
    body: ["页面和操作都重新顺了一遍手。组件再用上液态玻璃，交互也就跟着重新定义。"],
  },
  {
    title: "LintCloud",
    year: "2026",
    kind: "product",
    summary: "多平台同步的云。",
    stack: ["多平台"],
    body: ["把各个平台上 LintOne 产品的使用收在一起。换一个平台，换一个产品，个性化还在。"],
  },
  {
    title: "LintAI",
    year: "2026",
    kind: "product",
    summary: "嵌进对话里的 Agent。",
    stack: ["Agent"],
    body: ["对着多个平台上的聊天机器人，一句话就能把事情做完，结果也摊开来看。"],
  },
]

export const thoughts: Thought[] = [
  {
    title: "全新设计的个人简介",
    excerpt: "新 Web 的设计与未来。",
    date: "2026 年 12 月 7 日",
    readTime: "1 分钟",
    body: ["嘻嘻你好呀，欢迎来到新的个人简介网站。这里之后会发一些帖子和笔记。"],
  },
]

export const social = [
  { name: "GitHub", handle: "@TyLintX", url: "https://github.com/taocatawa" },
  { name: "X", handle: "@taocatawa", url: "https://x.com/taocatawa" },
  { name: "哔哩哔哩", handle: "bilibili", url: "https://b23.tv/XhGV7I6" },
]

export const sections = [
  { id: "intro", label: "简介" },
  { id: "work", label: "经历" },
  { id: "projects", label: "项目" },
  { id: "thoughts", label: "笔记" },
  { id: "connect", label: "招呼" },
  { id: "tip", label: "赞赏" },
] as const

export type SectionId = (typeof sections)[number]["id"]
