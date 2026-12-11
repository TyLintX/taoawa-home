# taoawa-home

当前个人主页源码，包含响应式首页、iOS/Android 差异效果与动态头像。该仓库从现有目录创建，历史记录从本次上传开始；不代表更早的未保存版本。

## 开发与构建

需要 Node.js（建议使用项目兼容版本）及 npm。依赖版本由 `package-lock.json` 固定：

```sh
npm ci
npm run dev
```

常用检查：

```sh
npm run typecheck
npm test
npm run build
```

部分功能在部署环境需要通过环境变量配置后端数据库或连接器访问；不要把真实 `.env` 文件、令牌、数据库文件或生产数据提交到仓库。数据库迁移由 `npm run db:migrate` 执行。默认本地开发数据库路径及部署变量详见 `src/lib/db.ts`、`src/lib/env.server.ts` 和相关服务端代码。

## 头像与第三方声明

- `@bot-avatar/core` / `@bot-avatar/react`（Jaciezyt/bot-avatar）代码采用 MIT License；完整许可证与具体素材限制见 [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md)。
- 页面使用的 Nadeshiko 动态头像包和静态后备图来自该项目演示素材，源项目声明其角色素材仅供**非商业演示**，且版权仍归各自权利人所有。该素材不受代码 MIT 许可覆盖。使用、再发布或商业化前，请自行取得适当授权。
- 项目内未使用的头像制作原图、个人头像文件、桌面/移动截图和本地 QA 脚本不纳入仓库。

## 版本记录

Git 历史从当前可用源码版本开始记录。后续修改可按常规提交继续保留版本记录；不会伪造不存在的旧提交。
