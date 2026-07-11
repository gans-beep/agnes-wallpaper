# Implementation Plan: 动漫真人化内容工作台 V1

## Overview

以“候选首帧 → 人工选片 → 图生视频”为唯一主流程，先建立可测试的 Provider 契约和成本模型，再逐个打通图片、视频与 UI。每个切片保持可构建、可回滚，不在同一任务中同时重写接口和删除旧功能。

## Architecture Decisions

- 使用判别联合定义 `wan`、`volcengine`、`bigmodel`、`agnes`，第三方原始响应不得越过适配器边界。
- 图片与视频提示词使用独立纯函数；参考图必须带 `identity`、`outfit`、`scene` 角色。
- API 保持现有 `/api/generate-image` 与 `/api/generate-video` 路径，响应增加统一字段，避免无必要的版本分叉。
- Provider Key 继续由浏览器随单次请求发送，服务端不保存；旧 Agnes 平台 Key 仅作为 Agnes 兜底。
- 先支持各官方 Provider 已确认的最小共同能力；不接受 data URL 的 Provider 返回明确能力错误，不擅自增加对象存储。

## Dependency Graph

```text
测试工具 + Provider 契约
        |
        +--> 参考图与提示词纯逻辑
        |          |
        |          +--> 图片 API + 候选生成
        |                       |
        +--> 视频 API + 任务状态|
                    |           |
                    +----> 生产工作台 UI
                                 |
                                 +--> 画廊迁移与旧功能删除
```

## Task List

### Phase 1: Foundation

## Task 1: 测试工具与 Provider 契约

**Description:** 增加 Vitest，定义稳定的图片/视频请求、能力、任务状态、凭据与统一错误类型，并为成本计算写首批失败测试。

**Acceptance criteria:**
- [ ] `npm.cmd run test` 可执行且至少包含成本/能力测试。
- [ ] Provider 类型能表达参考图、首尾帧、9:16、音频、时长与分辨率能力。
- [ ] 官方价格快照有来源日期，估算结果明确标记为 estimate。

**Verification:**
- [ ] 先观察测试因模块缺失而失败，再实现至通过。
- [ ] `npm.cmd run test`
- [ ] `npm.cmd run build`

**Dependencies:** None

**Files likely touched:**
- `package.json`
- `package-lock.json`
- `src/lib/providers/types.ts`
- `src/lib/providers/catalog.ts`
- `src/lib/providers/catalog.test.ts`

**Estimated scope:** Medium

## Task 2: 参考图与导演提示词

**Description:** 实现图片提示词和视频导演提示词的独立纯函数，明确身份、服装和场景参考图职责，并提供稳定微动、电影运镜、能量爆发三个配方。

**Acceptance criteria:**
- [ ] 图片提示词包含每张参考图职责和统一重绘约束。
- [ ] 视频提示词只包含动作/镜头/环境/节奏/禁止项，不复用图片摄影词堆。
- [ ] 配方不写死具体动漫或角色名称。

**Verification:**
- [ ] 测试先失败后通过。
- [ ] `npm.cmd run test -- prompts`
- [ ] `npm.cmd run build`

**Dependencies:** Task 1

**Files likely touched:**
- `src/lib/prompts/types.ts`
- `src/lib/prompts/buildImagePrompt.ts`
- `src/lib/prompts/buildVideoPrompt.ts`
- `src/lib/prompts/prompts.test.ts`

**Estimated scope:** Medium

### Checkpoint: Foundation

- [ ] 测试通过。
- [ ] 生产构建通过。
- [ ] 契约与批准规格一致。

### Phase 2: Provider Slices

## Task 3: 图片候选生成切片

**Description:** 在统一图片入口中增加 Provider 选择、请求校验和归一化输出，保留 Agnes/OpenAI-compatible 兼容路径，并接入 Wan 与火山 Seedream 的最小官方请求结构。

**Acceptance criteria:**
- [ ] 同一路由返回统一的 `imageUrl/provider/model/estimatedCost/durationMs`。
- [ ] 缺字段、非法 Provider、超大参考图和不支持的输入返回结构化 4xx 错误。
- [ ] 单张失败不会改变其他候选的结果契约。

**Verification:**
- [ ] 适配器请求/响应测试先失败后通过。
- [ ] `npm.cmd run test -- image`
- [ ] `npm.cmd run build`

**Dependencies:** Tasks 1–2

**Files likely touched:**
- `src/lib/providers/image.ts`
- `src/lib/providers/image.test.ts`
- `src/app/api/generate-image/route.ts`
- `src/lib/agnes.ts`

**Estimated scope:** Medium

## Task 4: 视频任务切片

**Description:** 将视频创建/状态查询归一化，接入 Wan、Seedance、CogVideoX 与 Agnes；能力不支持时在提交前拒绝，并返回稳定任务状态。

**Acceptance criteria:**
- [ ] `create` 返回统一 `taskId/provider/model/estimatedCost`。
- [ ] `status` 返回 `PENDING/SUCCEEDED/FAILED` 与可选 `videoUrl/actualCost`。
- [ ] Seedance 真人人脸参考限制、时长和分辨率约束进入能力校验。

**Verification:**
- [ ] 适配器请求/响应测试先失败后通过。
- [ ] `npm.cmd run test -- video`
- [ ] `npm.cmd run build`

**Dependencies:** Task 1

**Files likely touched:**
- `src/lib/providers/video.ts`
- `src/lib/providers/video.test.ts`
- `src/app/api/generate-video/route.ts`
- `src/lib/agnes.ts`

**Estimated scope:** Medium

### Checkpoint: Provider Slices

- [ ] 全部单元测试通过。
- [ ] 无 Key 时可验证请求结构和错误路径。
- [ ] 生产构建通过。

### Phase 3: Product Workflow

## Task 5: 参考图与候选选片 UI

**Description:** 增加角色参考上传、角色硬约束和候选图选择界面，主页面只编排状态，不承载所有展示细节。

**Acceptance criteria:**
- [ ] 三类参考图均有可访问标签、预览、替换和删除操作。
- [ ] 默认生成 4 张候选，显示进度、Provider、模型和估算成本。
- [ ] 未选候选图时不展示视频主操作。

**Verification:**
- [ ] `npm.cmd run test`
- [ ] `npm.cmd run build`
- [ ] 手工检查 320/768/1440px 布局与键盘操作。

**Dependencies:** Tasks 2–3

**Files likely touched:**
- `src/components/ReferenceInputs.tsx`
- `src/components/CandidateGrid.tsx`
- `src/components/ProviderSettings.tsx`
- `src/app/page.tsx`

**Estimated scope:** Medium

## Task 6: 视频导演与任务 UI

**Description:** 为选中候选增加导演控制、成本确认、异步轮询和成功/失败状态，导出适合抖音/小红书的文件。

**Acceptance criteria:**
- [ ] 三个导演配方可编辑，提交前展示能力限制和成本。
- [ ] 超过 5 元默认预算时不会直接提交。
- [ ] 轮询可以完成、失败或超时，并将状态写回画廊。

**Verification:**
- [ ] `npm.cmd run test`
- [ ] `npm.cmd run build`
- [ ] 使用模拟响应手工走完创建和状态变化。

**Dependencies:** Tasks 4–5

**Files likely touched:**
- `src/components/VideoDirector.tsx`
- `src/components/ProductionGallery.tsx`
- `src/app/page.tsx`
- `src/lib/galleryStore.ts`

**Estimated scope:** Medium

## Task 7: 配置迁移与旧功能删除

**Description:** 将旧 Key 弹窗迁移为 Provider 配置，确认新主流程完整后删除不再引用的本地特效、话题和提示词收藏入口。

**Acceptance criteria:**
- [ ] 旧 Agnes Key 和兼容 Provider 配置能迁移或继续读取。
- [ ] UI 不再出现本地 GIF/粒子动效、泛化话题和提示词收藏。
- [ ] 删除文件没有残留 import，生产包入口仅包含新工作流。

**Verification:**
- [ ] `rg` 确认无残留引用。
- [ ] `npm.cmd run test`
- [ ] `npm.cmd run lint`（Next 16 下执行 `tsc --noEmit`）
- [ ] `npm.cmd run build`

**Dependencies:** Tasks 5–6

**Files likely touched:**
- `src/components/ApiKeyModal.tsx`
- `src/app/page.tsx`
- `src/components/LiveWallpaper.tsx`（删除）
- `src/lib/energyEffects.ts`（删除）
- 其余无引用旧组件（分批删除）

**Estimated scope:** Medium

### Checkpoint: Complete

- [ ] 规格中的自动化成功标准全部满足或标记真实 Key 阻塞。
- [ ] 测试、类型检查和生产构建通过。
- [ ] 真实 Key A/B 验证步骤有清晰说明。
- [ ] 完成代码质量与安全审查。

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| 官方 API 接受的图片载荷不同 | 高 | 能力声明 + 明确错误；V1 不偷偷引入对象存储 |
| Seedance 真人人脸参考限制 | 高 | UI 提示；优先 Wan/CogVideoX/Seedance 1.5，2.0 仅用于允许素材 |
| 无真实 Key 无法验证视觉质量 | 高 | 契约测试 + 同题材 A/B 操作清单；不把构建通过冒充质量通过 |
| `page.tsx` 状态过多 | 中 | 拆分专职组件，页面只保留流程编排 |
| IndexedDB 中旧作品缺新字段 | 中 | 新字段可选并在读取时补默认值 |
| Next 16 已移除 `next lint` | 低 | `npm.cmd run lint` 改为执行 `tsc --noEmit`，与 Vitest、production build 共同作为硬门槛 |

## Open Questions

- 实现完成后需要用户提供至少两个真实 Provider Key 才能完成画质 A/B，Key 不进入仓库。
