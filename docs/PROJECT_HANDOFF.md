# Agnes WallPaper 项目接管说明

## 一句话概览

这是一个中文 AI 壁纸生成 Web 应用：用户输入简短描述，应用先把描述优化成英文图片提示词，再调用 Agnes AI 或用户配置的 OpenAI 兼容中转站生成壁纸，并支持把静态图做成本地 Canvas 动态壁纸视频。

## 当前状态

- 技术栈：Next.js 14.2.5、React 18、TypeScript 5、Tailwind CSS 3.4、OpenAI SDK 4.x。
- 本地依赖已存在：`node_modules/` 在工作区内。
- 生产构建已验证通过：`npm.cmd run build` 成功。
- 当前目录未检测到 Git 仓库：`git status` 返回 `not a git repository`。
- 已补充 `.gitignore`，避免后续误提交 `node_modules/`、`.next/`、`.env*.local`、`*.tsbuildinfo`。

## 启动方式

在 Windows PowerShell 中优先使用 `npm.cmd`，因为本机策略会阻止直接执行 `npm.ps1`。

```bash
npm install
npm.cmd run dev
```

打开 `http://localhost:3000`。首次使用会弹出配置窗口，填入 Agnes API Key；也可以配置 OpenAI 兼容的图片/文本中转站。

生产模式：

```bash
npm.cmd run build
npm.cmd run start
```

## 核心文件地图

- `src/app/page.tsx`：主页面，负责输入、参数、提示词优化、图片生成、历史作品、XP、提示词库等整体工作流。
- `src/app/api/generate-prompt/route.ts`：提示词优化接口。优先使用用户配置的文本模型，失败时可回退 Agnes。
- `src/app/api/generate-image/route.ts`：图片生成接口。优先使用用户配置的高清图片 provider，否则使用 Agnes。
- `src/app/api/generate-video/route.ts`：Agnes 图生视频接口，创建任务后轮询结果。
- `src/lib/agnes.ts`：最重要的业务库，封装 Agnes/OpenAI 兼容客户端、提示词工程、图片返回解析、远程图内联、视频任务。
- `src/lib/galleryStore.ts`：用 IndexedDB 存生成历史，避免 base64 图片撑爆 localStorage。
- `src/lib/useLocalStorage.ts`：避免 SSR hydration 问题的 localStorage hook。
- `src/lib/experience.ts`：等级、XP 和奖励规则。
- `src/lib/promptTechniques.ts`：右侧技巧面板的修饰词、负面词、技巧卡片。
- `src/lib/topics.ts`：热门选题库。
- `src/components/ApiKeyModal.tsx`：Agnes Key 和可选中转站配置。
- `src/components/WallpaperGallery.tsx`：作品网格、下载、复用、删除、动态壁纸入口。
- `src/components/LiveWallpaper.tsx`：纯前端 Canvas 动态壁纸预览和视频导出。

## 数据流

1. 用户在 `page.tsx` 输入中文描述、选择风格和参数。
2. 前端调用 `/api/generate-prompt`。
3. `generatePrompt` 使用 Agnes 文本模型或用户配置的文本 provider 输出英文 prompt。
4. 前端可让用户编辑 prompt，再调用 `/api/generate-image`。
5. `generateImage` 使用 Agnes 或自定义 provider 出图，并尽量把远程链接转成 data URL。
6. 前端把结果加入画廊，并通过 `galleryStore.ts` 写入 IndexedDB。
7. 用户可在画廊下载图片、复用提示词，或打开 `LiveWallpaper` 生成本地动态壁纸视频。

## 本地存储和隐私边界

- `agnes_api_key`：浏览器 localStorage。
- `agnes_image_provider`：浏览器 localStorage，包含可选中转站 Base URL、Key、模型名。
- `agnes_prompt_library`：浏览器 localStorage。
- `agnes_xp`：浏览器 localStorage。
- `agnes-wallpaper/gallery`：浏览器 IndexedDB，保存生成历史。

服务端 API 路由只在请求期间拿到 Key，不落盘。注意：`src/lib/agnes.ts` 里会打印部分 provider 调试信息，继续开发时不要把真实 API Key 写进日志。

## 已知注意点

- `.env.local.example` 里有 `AGNES_API_KEY`，但当前代码实际不读取这个环境变量；Key 是由用户在 UI 中配置的。
- `next.config.mjs` 允许所有 HTTPS 图片域名，不过当前画廊使用普通 `<img>`，不是 `next/image` 主路径。
- Agnes 图片模型可能支持自定义尺寸；`gpt-image` 和 `dall-e-3` 会在 `mapSize` 中映射到模型支持尺寸。
- 自定义 provider 返回结构差异大，`extractImage` 已做多种兼容。改这里时要谨慎保留兼容逻辑。
- PowerShell 中文乱码通常是终端编码问题，文件本身是 UTF-8。读取时可用 `Get-Content -Encoding UTF8`。
- 目前没有测试框架；最可靠的基本验证是 `npm.cmd run build`。

## 建议的下一步

1. 初始化 Git 仓库或确认真实仓库位置，把当前文件纳入版本控制。
2. 跑 `npm.cmd run dev`，用浏览器手测配置 Key、优化提示词、生成图片、下载图片、动态壁纸导出。
3. 决定是否真的要支持 `.env.local` 里的 `AGNES_API_KEY`。如果要支持，需要新增服务端兜底逻辑；如果不要，建议更新 `.env.local.example`，避免误导。
4. 给 `src/lib/agnes.ts` 的图片返回解析和尺寸映射补单元测试，这是最容易因为 provider 差异而回归的地方。
5. 评估是否减少 `console.log` 调试输出，尤其是生产部署时。

