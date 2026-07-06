# Agnes WallPaper · AI 壁纸生成器

基于 **Next.js 14 (App Router) + TypeScript + Tailwind CSS** 的 AI 动态壁纸生成平台，接入 [Agnes AI](https://platform.agnes-ai.com) 免费 API。

## 功能流程

1. 输入简短中文描述 → `agnes-2.0-flash` 优化为专业英文提示词
2. `agnes-image-2.1-flash` 生成竖屏壁纸（1024×1920）
3. 可选 `agnes-video-v2.0` 图生视频（异步轮询）

API Key 仅保存在浏览器 `localStorage`，运行时透传，不落服务端。

## 本地运行

首次或改过代码后，先安装依赖（只需一次）：

```bash
npm install
```

### 方式一：开发模式（推荐日常使用，改代码自动热更新）

```bash
npm run dev
```

### 方式二：生产模式（更稳、更省资源，但改代码后必须先 build）

```bash
npm run build
npm run start
```

启动后浏览器打开 **http://localhost:3000**。首次会弹窗要求填入 Agnes API Key
（在 https://platform.agnes-ai.com 免费获取，无需绑卡）。

> 注意：`dev` 和 `start` 不能同时跑，同一个端口只能有一个服务。
> 若提示 `EADDRINUSE: port 3000`，说明已有服务在跑，直接访问即可；
> 要重启先在终端按 `Ctrl+C` 停掉再启动。

## 技术栈

- Next.js 14.2.5 / React 18
- TypeScript 5
- Tailwind CSS 3.4
- openai SDK（兼容 Agnes 的 OpenAI 协议接口）
