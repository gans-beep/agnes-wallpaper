# 内容工作台接管说明

## 当前定位

项目已从通用 AI 壁纸工具收敛为个人使用的动漫真人化内容工作台。第一阶段目标是低成本生产抖音 9:16、5 秒短视频，小红书同步使用首帧作为封面或壁纸。

## 已完成

- 身份、服装/道具、场景三类参考图及 IndexedDB 持久化。
- 4 张候选首帧并发生成与人工选片。
- 图片/视频提示词分离和三个视频导演配方。
- Wan、Seedream、Seedance、CogVideoX、Agnes/OpenAI-compatible Provider 契约。
- Provider 能力校验、官方价格估算、5 元预算确认。
- 视频异步创建/轮询和作品 IndexedDB 记录。
- 旧壁纸话题、提示词收藏、Canvas/GIF 动效和平台代付模式删除。
- 旧浏览器 Key 配置自动迁移。

## 尚需真实账号验证

1. 使用同一参考图分别测试 Wan 2.6 Image 与 Seedream 5.0 Lite。
2. 选择相同首帧，分别测试 Wan 2.6 I2V Flash、Seedance 1.5 Pro 和 CogVideoX-3。
3. 每个模型至少运行 10 次，记录可发布率、耗时和实际账单。
4. 若 720P 可发布率足够，不要默认升级 1080P；重点作品再提高规格。

## 验证命令

```powershell
npm.cmd run test
npm.cmd run lint
npm.cmd run build
```

依赖审计在 2026-07-11 无 high/critical 漏洞；Next 16.2.10 内置的 PostCSS 8.4.31 仍报告 2 个 moderate。当前 `npm audit fix --force` 会错误建议破坏性降级到 Next 9，不应执行，等待 Next 上游升级该传递依赖。

## 关键边界

- Key 只在浏览器保存，服务端仅在单次请求中使用。
- 不把构建通过等同于视觉质量通过。
- 热门 IP 内容有版权与平台审核风险；可用于实验，不应成为唯一盈利基础。
