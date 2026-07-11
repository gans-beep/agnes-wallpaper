# Spec: 动漫真人化内容工作台 V1

## Objective

将现有壁纸生成器改造成个人使用的 9:16 动漫真人化内容生产台。用户上传参考图并描述创意，先低成本生成候选首帧，再选择一张生成 5 秒短视频，同时看到预计成本、任务状态和 Provider 信息。

V1 的成功不是“接入最多模型”，而是让每次生成都经过可控的精选漏斗，并能用相同题材比较不同 Provider 的质量、耗时和成本。

### User stories

1. 作为创作者，我可以分别上传身份、服装/道具和场景参考图，避免模型混淆每张图的作用。
2. 我可以选择真人电影化配方并生成 4 张候选图，只对满意结果继续付费。
3. 我可以编辑主体动作、镜头运动、环境运动和禁止项，再创建 9:16 图生视频任务。
4. 我可以选择 Provider/模型，并在提交前看到成本估算和能力限制。
5. 我可以在本地画廊中查看每个作品的来源、成本、状态，并下载最终图片或视频。

## Tech Stack

- Next.js 14.2.5 App Router
- React 18.3.1
- TypeScript 5 strict mode
- Tailwind CSS 3.4.6
- 浏览器 localStorage（Provider 配置、角色卡）
- 浏览器 IndexedDB（候选图、视频任务和作品元数据）
- Vitest（拟新增，用于 Provider 归一化、成本计算和提示词组装）

## Commands

- Install: `npm install`
- Dev: `npm.cmd run dev`
- Test: `npm.cmd run test`
- Lint: `npm.cmd run lint`
- Build: `npm.cmd run build`

## Project Structure

```text
src/app/page.tsx                    -> 精简后的生产工作流容器
src/app/api/generate-image/route.ts -> 统一图片生成入口
src/app/api/generate-video/route.ts -> 统一视频创建/查询入口
src/components/                     -> 上传、候选、导演、配置与画廊 UI
src/lib/providers/                  -> Provider 接口、能力、成本和适配器
src/lib/prompts/                    -> 图片与视频提示词组装
src/lib/galleryStore.ts             -> 本地作品与任务持久化
src/**/*.test.ts                    -> 纯逻辑和 API 归一化测试
docs/                               -> 产品方向、规格和官方资料链接
```

## Code Style

Provider 使用判别联合和稳定接口，API 路由不根据 UI 字段临时拼接供应商逻辑：

```ts
export interface VideoProvider {
  id: 'wan' | 'volcengine' | 'bigmodel' | 'agnes'
  capabilities: VideoCapabilities
  estimateCost(input: VideoRequest): CostEstimate
  createTask(input: VideoRequest, credentials: ProviderCredentials): Promise<VideoTask>
  getTask(taskId: string, credentials: ProviderCredentials): Promise<VideoTaskStatus>
}
```

- UI 文案保持中文。
- Provider 密钥不得写入日志、IndexedDB、服务端文件或错误响应。
- 路由对必填字段、data URL 大小、URL 协议、枚举值和数值范围做显式校验。
- Provider 原始响应仅在适配器内部处理，向前端返回统一结构。

## Functional Scope

### 1. Reference inputs and character card

- 最多三张参考图，每张具有固定角色：`identity`、`outfit`、`scene`。
- 前端读取为 data URL，单张默认上限 5 MB，提交前展示预览和移除按钮。
- 角色卡保存名称、文字硬约束和参考图；只保存在浏览器。
- 图片提示词必须分别描述每张参考图用途，并要求人物、服装、道具、背景使用统一光照、材质和色彩重绘。

### 2. Candidate image funnel

- 默认生成 4 张候选，最大并发 2。
- 支持 `draft` 与 `quality` 两个档位；默认先用低成本档。
- 每张候选记录模型、Provider、耗时、估算成本、状态和错误。
- 用户明确选中候选图后才显示“生成视频”主操作。

### 3. Director prompt

- 图片提示词与视频提示词完全分离。
- 视频提示词由主体动作、镜头运动、环境运动、节奏和禁止项组成。
- 默认禁止换脸、额外肢体、服装变化、突然转身、过大镜头运动、文字和水印。
- 提供“稳定微动”“电影运镜”“能量爆发”三个配方，但不绑定具体 IP。

### 4. Provider abstraction

- 图片 Provider V1：OpenAI-compatible/Agnes 兼容路径、Wan/百炼、火山 Seedream。
- 视频 Provider V1：Wan、火山 Seedance、智谱 CogVideoX、Agnes 兜底。
- 每个 Provider 声明是否支持参考图、首尾帧、音频、9:16、分辨率和时长。
- UI 对不支持的组合禁用并解释原因。
- 视频任务采用统一 `create/status` 两步接口，轮询间隔和最大等待时间由能力配置决定。

### 5. Cost controls

- 生成前显示估算，不宣称估算等于账单。
- 预置官方公开价格快照及来源日期；允许用户在设置中覆盖单价。
- 默认策略：候选图 4 张预算不超过 2 元，普通视频预算不超过 5 元。
- 超预算必须二次确认；V1 不自动提交超预算任务。

### 6. Gallery and experiment metadata

- 保留画廊、下载、删除和复用。
- 每条作品新增 `provider`、`model`、`estimatedCost`、`actualCost?`、`durationMs`、`createdAt`。
- 不做平台 API 自动发布；提供适合抖音/小红书的文件名与基础文案复制。

## Removal Scope

- 删除 `TopicPicker` 及泛化话题库，改为少量生产配方。
- 删除 `PromptLibrary`，角色卡和作品复用替代它。
- 删除 `LiveWallpaper`、`energyEffects` 和本地 GIF/粒子/光线导出路径。
- 删除“免费草稿/高清中转站”这种按供应商历史形成的 UI，改为明确的成本/质量档位。
- 保留 `StylePresets` 文件名只在重写为生产配方时使用，否则删除。

## Testing Strategy

- Vitest 单元测试：成本估算、能力校验、参考图角色映射、图片/视频提示词、供应商响应归一化。
- API 路由测试：缺字段、非法枚举、超大 data URL、无密钥和 Provider 错误映射。
- 构建检查：`npm.cmd run build` 必须通过。
- 手工检查：桌面与手机宽度下完成“上传 → 候选 → 选片 → 视频任务 → 下载”流程。
- 真实 Provider A/B：配置 Key 后，以同一参考图和导演提示分别运行至少两个 Provider，人工记录可发布率；这项不能由无 Key 的自动测试替代。

## Boundaries

### Always

- 先校验请求再调用外部 API。
- 保持 API Key 仅在浏览器配置和单次请求内流转。
- 失败消息包含 Provider/模型/阶段，不包含密钥和完整外部响应。
- 每完成一个垂直切片运行相关测试和生产构建。

### Ask first

- 增加 Vitest 以外的新运行时依赖。
- 引入数据库、对象存储、登录、支付或自动发布。
- 将任何 Provider Key 放入服务端环境变量作为平台代付。

### Never

- 复制非商业许可证参考项目的代码。
- 在源码、日志、测试夹具或文档中写入真实 API Key。
- 声称热门 IP 内容天然可商用或可规避平台版权审核。
- 因 Provider 暂时失败而删除其他 Provider 的兼容能力。

## Success Criteria

- [ ] 用户可上传并标记最多三张参考图，页面显示预览，刷新后角色卡仍可恢复。
- [ ] 候选图默认一次生成 4 张，失败互不影响，进度和每张状态可见。
- [ ] 视频按钮只在用户选中候选图后出现，提交前显示 Provider 能力和成本估算。
- [ ] 图片提示词与视频导演提示词由独立纯函数生成并有单元测试。
- [ ] 至少两个图片 Provider 和三个视频 Provider 通过统一接口工作或可在无 Key 时完成请求结构测试。
- [ ] 旧的本地动效、泛化话题和提示词收藏不再出现在 UI 或生产包入口中。
- [ ] 所有自动化测试、Lint（若 Next 版本可用）和生产构建通过。
- [ ] 不新增密钥落盘或日志泄露路径。
- [ ] 配置真实 Key 后，可完成至少一次 9:16 图片到视频闭环；实际画质与成本记录在画廊元数据中。

## Official Sources

- 阿里云百炼图生视频 API：<https://help.aliyun.com/zh/model-studio/legacy-image-to-video-api-reference/>
- 阿里云百炼模型价格：<https://help.aliyun.com/zh/model-studio/model-pricing>
- 火山方舟创建视频任务 API：<https://www.volcengine.com/docs/82379/1520757>
- 火山方舟模型价格：<https://www.volcengine.com/docs/82379/1544106>
- 火山方舟 Seedance 2.0 提示词指南：<https://www.volcengine.com/docs/82379/2222480>
- 智谱 CogVideoX-3：<https://docs.bigmodel.cn/cn/guide/models/video-generation/cogvideox-3>
- 参考工作流（非商业许可）：<https://github.com/powerycy/multi-style-image-generator>

## Open Questions

- 真实 Provider Key 尚未提供，因此最终画质、审核通过率和人物一致性必须在实现后由真实 A/B 验证。
- Seedance 2.0 官方限制直接上传含真人人脸的参考素材；V1 必须在 UI 中提示，并优先把 Seedance 1.5 Pro/CogVideoX/Wan 用于该类首帧。
- 若外部 Provider 不接受 data URL，需要在后续阶段增加临时对象存储；V1 不擅自引入服务端持久化。
