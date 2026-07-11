# Anime Live-Action Content Studio

面向个人创作者的动漫真人化短视频生产台。核心不是“一键碰运气”，而是：

```text
身份 / 服装 / 场景参考图
        ↓
4 张低成本候选首帧
        ↓ 人工选片
5 秒 9:16 图生视频
        ↓
抖音 / 小红书发布素材
```

## 核心能力

- 三类参考图职责：人物身份、服装/道具、场景/构图分别约束。
- 真人电影化首帧：统一重绘人物、服装与背景，减少贴脸和抠图感。
- 候选精选漏斗：默认生成 4 张，只把满意首帧送入视频模型。
- 视频导演：分别控制主体动作、镜头运动、环境动态、节奏和禁止项。
- 多 Provider：Wan、Seedream、Seedance、CogVideoX、Agnes/OpenAI-compatible。
- 成本门槛：提交前显示估算；默认超过 5 元必须再次确认。
- 本地数据：Key 存 localStorage，参考图和作品存 IndexedDB，服务端不落盘。

## 推荐低成本组合

公开价格会变化，应用内价格只是估算，实际以供应商账单为准。

| 阶段 | 推荐模型 | 公开价格快照（2026-07-11） |
|---|---|---|
| 参考图首帧 | Wan 2.6 Image | 约 ¥0.20/张 |
| 候选首帧 | Seedream 5.0 Lite | 约 ¥0.22/张 |
| 低成本视频 | Wan 2.6 I2V Flash | 720P/5s 无声约 ¥0.75 |
| 稳定视频 | Seedance 1.5 Pro | 720P/5s 无声约 ¥0.86 |
| 低价备选 | CogVideoX-3 | 官方标价约 ¥1/次 |
| 重点作品 | Seedance 2.0 | 720P/5s 示例约 ¥4.97 |

Seedance 2.0 官方不支持直接上传含真人人脸的参考素材，应用会在提交前提示。Wan/Seedance 的图生视频首帧需为可公开访问的 HTTPS URL；data URL 首帧可优先使用 CogVideoX-3。

## 本地运行

```powershell
npm install
npm.cmd run dev
```

打开 `http://localhost:3000`，展开“Provider 与 API Key”配置官方平台 Key。

```powershell
npm.cmd run test
npm.cmd run lint
npm.cmd run build
npm.cmd run start
```

PowerShell 可能阻止 `npm.ps1`，因此在 Windows 上优先使用 `npm.cmd`。

## 技术栈

- Next.js 16.2.10 / React 18.3.1 / TypeScript 5
- Tailwind CSS 3.4
- OpenAI SDK（Agnes/OpenAI-compatible 兼容路径）
- Vitest
- IndexedDB + localStorage

## 隐私与安全

- 不要把真实 Key 写入源码、README、截图或提交记录。
- 自定义 Provider 地址必须是公共 HTTPS 地址；本机、私网和云元数据地址会被拒绝。
- 热门动漫 IP 可以用于流量实验，但不等于拥有商业授权；盈利内容应逐步转向原创角色或获得授权的素材。

产品方向、规格、计划和迁移说明见 [`docs/`](docs/)。
