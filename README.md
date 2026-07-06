# Agnes WallPaper · AI 壁纸工坊

基于 **Next.js 14 (App Router) + TypeScript + Tailwind CSS** 的 AI 壁纸生成平台，
目标：**低成本产出高质量图片 / 动图 / 视频**。

## 产品能力

| 能力 | 引擎 | 成本 |
|------|------|------|
| 图片（草稿） | `agnes-image-2.1-flash` | 免费额度 |
| 图片（高清） | 任意 OpenAI 兼容中转站（推荐 flux-schnell） | 低（约 gpt-image 1/10） |
| 动图 GIF | 浏览器 Canvas + gifenc 本地编码 | **零** |
| 动效视频 mp4/webm | 浏览器 MediaRecorder 本地录制 | **零** |
| 真 AI 视频 | `agnes-video-v2.0` 图生视频（异步轮询） | 按 Agnes 计费 |

生成流程：中文描述 → `agnes-2.0-flash`（或中转站强模型）优化为专业英文提示词 → 出图 →
画廊里可一键做动图 / 动效视频 / AI 视频。

## 两种运营模式

1. **自用模式（默认）**：不配 `.env.local`，每个用户在页面「设置 Key」里填自己的
   Agnes Key，Key 仅存浏览器 `localStorage`，服务端不落盘。
2. **平台模式（对外运营 / 盈利前置）**：复制 `.env.local.example` 为 `.env.local`
   并填入 `AGNES_API_KEY`。访客免配置直接用，平台代付 API 成本；
   内置每 IP 每日限额（提示词 100 / 图片 40 / 视频 5，见 `src/lib/platform.ts`）防刷。
   在此之上再接登录 + 积分 + 支付即可收费。

## 本地运行

```bash
npm install
npm run dev        # 开发模式，http://localhost:3000
```

生产模式（更稳、更省资源，改代码后必须先 build）：

```bash
npm run build
npm run start
```

> Windows PowerShell 若阻止 npm 脚本，用 `npm.cmd run dev`。
> `dev` 和 `start` 不能同时跑；提示 `EADDRINUSE: port 3000` 说明已有服务在跑。

## 技术栈

- Next.js 14.2.5 / React 18 / TypeScript 5 / Tailwind CSS 3.4
- openai SDK（兼容 Agnes 的 OpenAI 协议接口）
- gifenc（浏览器端 GIF 编码，零服务器成本）
- IndexedDB 存生成历史（base64 图片超 localStorage 限制）
