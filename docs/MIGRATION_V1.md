# 从 AI 壁纸工坊迁移到内容工作台

## 自动迁移

首次打开新页面且不存在 `agnes_studio_providers` 时，应用会读取：

- `agnes_api_key`
- `agnes_image_provider`

如果旧中转站配置完整，它会成为新的 OpenAI-compatible 图片 Provider；Agnes Key 会成为视频兜底。迁移不会删除旧 localStorage 字段，方便回退。

## 功能替代

| 旧功能 | 新位置 |
|---|---|
| 热门话题 | 创作简报，围绕单条内容直接描述 |
| 风格预设 | 固定真人电影化首帧配方 |
| 提示词收藏 | 角色参考图、硬约束和作品提示词复用 |
| 本地 GIF/粒子动态壁纸 | 官方图生视频 Provider |
| 免费/高清二选一 | 明确 Provider、模型、分辨率和成本估算 |
| Agnes 平台代付 | 个人 BYOK，避免流量实验产生不可控成本 |

## 已删除接口

- `GET /api/config`
- `POST /api/generate-prompt`
- 旧版无 `provider` 字段的图片/视频请求格式

新调用必须显式传入 `provider`、`model` 和单次请求凭据。参考类型定义：`src/lib/providers/types.ts`。

## 回退

所有改造均位于 `codex/content-studio-v1` 分支并按切片提交。需要回退时切回改造前分支即可；旧 localStorage 字段和 IndexedDB 画廊记录未主动删除。
