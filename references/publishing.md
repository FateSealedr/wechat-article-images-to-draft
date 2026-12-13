# 可重复执行的草稿箱链路

## 文件约定

每篇文章一个独立目录。`source.md` 是实际输入的单篇文章快照（含标题）；不要把整批文章当成一篇。正式 HTML 的可见文字与来源链接必须和快照一致。

```text
文章目录/
  source.md
  article.html
  image-plan.json
  images/original/...
  images/upload/...
```

`image-plan.json` 示例（每个 H2–H6 对应一张新增正文图；路径相对本计划文件）：

```json
{
  "title": "先把材料整理清楚",
  "author": "封学长",
  "digest": "从原文提取的真实摘要。",
  "style_id": "pearl-satin",
  "use_style_library": true,
  "source_file": "source.md",
  "cover": {
    "file": "images/upload/00-cover.png",
    "headline": "先把材料整理清楚",
    "template_id": "conceptual-typography-poster",
    "case_ids": ["case355"],
    "prompt": "完整六块提示词，必须明确上述大字标题及构图。"
  },
  "body": [
    {
      "id": "body-01",
      "file": "images/upload/01-body.jpg",
      "anchor": {"tag": "h2", "text": "第一步：明确用途"},
      "supports": "用途决定材料的组织方式。",
      "template_id": "illustration-art-style",
      "case_ids": ["case346"],
      "prompt": "完整六块提示词。"
    },
    {
      "id": "body-02",
      "file": "images/upload/02-body.jpg",
      "anchor": {"tag": "h2", "text": "第二步：逐项核对"},
      "supports": "核对每个原文列出的材料项目。",
      "template_id": "infographic-engine",
      "case_ids": ["case334"],
      "prompt": "完整六块提示词。"
    }
  ]
}
```

示例展示开启模板的计划。关闭时将顶层 `use_style_library` 设为 `false`，封面及每个正文条目都省略 `template_id` 和 `case_ids`，保留 `prompt`、文件路径和正文锚点。两种模式使用同一预检和上传流程。

`style_id` 选择正文配色，图片设计风格可自由发挥。`body` 与原文 H2–H6 逐一对应，锚点按顺序记录小写标签和标题原文。同名标题按顺序匹配。图片只放在对应标题之后、下一个任意层级小标题之前。没有小标题时使用 `body: []`。封面为独立的 1:1 图片。`--plan` 的 title/author/digest 可以由 CLI 参数覆盖，但不能在正文中悄悄改字。

## 运行

需要 Node.js 20+。首次在本技能 `scripts` 目录运行 `npm ci --ignore-scripts`，依赖用于解析 HTML、Markdown 和检查封面宽高。入口路径通过 `import.meta.url` 正确处理 Windows 中文和空格目录。

```powershell
node "<技能>/scripts/publish.mjs" "<文章>/article.html" --plan "<文章>/image-plan.json" --dry-run
node "<技能>/scripts/publish.mjs" "<文章>/article.html" --plan "<文章>/image-plan.json" --env-file "<项目>/.env"
# 已创建草稿但回读失败：同一命令会回读已有 media_id，不重复创建。
```

支持 `.html`、`.htm` 或 `.md` 输入。HTML 全文必须有正文 START/END 标记；纯片段可直接输入。Markdown 是快速兜底：仅当已经插入计划内的本地图片引用后使用；不能绕过配图计划。正式文章默认组件式手写 HTML。

可选参数：`--title`、`--author`、`--digest`、`--source-url`、`--no-comment`；没有指定 author 时使用计划值，再默认“封学长”。保留用户明确的作者字段，不猜实名。title 和 digest 超过脚本的保守上限时提示修改，不静默截断。正文含用户原来的外部链接时保留；微信后台对链接的呈现仍需预览确认。

## 一键写入前的账号配置

首次设置按[使用说明](../使用说明.md)中的「一键写入微信草稿箱」操作。已确认的定稿复用其原目录、`article.html`、`image-plan.json` 和封面。先预检，再按同一份计划提交。只有配置完成且用户已经要求入稿时才提交，单独回复“已配置”不构成新的建稿请求。

只取 `WECHAT_APP_ID` 与 `WECHAT_APP_SECRET`。优先使用进程环境；`--env-file` 明确选择已有配置，其次当前工作目录 `.env`、本技能 `.env`。不自动搜索整台电脑、不自动复制旧技能的 `.env`/备份，不在输出或错误日志里展示值。

此工作区原流程使用项目根目录 `.env`；文件目前是否有效必须运行时确认。创建技能时无需读取其中的值，也不要求用户重新发凭证。缺少时邀请用户在本地填写微信 AppID（`WECHAT_APP_ID`）和开发密钥（`WECHAT_APP_SECRET`），允许跳过。跳过后仅执行 `--dry-run`，不上传、不建稿。不要在聊天索要 AppSecret 明文。

## 提交流程与记录

1. 预检并写 `validation.json`：文本与链接对照、小标题数量、锚点、图序、方形封面、图片文件、体积、兼容性。`--dry-run` 在此结束，不取 token、不上传、不建稿。
2. 取 token；本地 `upload-state.json` 绑定 AppID 的哈希（不保存账号值）。原图/上传图内容变更则用新哈希，不能复用旧素材 ID。
3. 封面与所有非微信托管正文图分别存为永久素材；正文图片再走 `media/uploadimg`，逐次成功后立即保存缓存。重复运行复用成功记录。
4. 以微信返回的正文链接逐一替换图片 src，检查每个地址和新增插图的唯一性。生成 `image-links.json`。其中 `cover.file` 是选用的封面，`cover.media_id` 用于草稿的 `thumb_media_id`，`cover.url` 记录素材接口返回的微信链接（未返回或旧缓存无链接则为 null，不虚构地址）。`body` 按最终正文顺序列出所有图的微信链接，新增配图另标明对应的标题和本地文件。保存 `article.wechat.html` 和 `draft-request.json`。提交前写 `submission-state.json` 为 pending。
5. 调用 `draft/add` 一次，立即保存 `draft-result.json` 的 media_id，再回读 `draft/get`。回读比较标题、封面、作者/摘要、正文文本、链接及图片顺序，保存 `draft-verification.json`。

微信保存图片可能将 http 变 https、末尾 `/0` 变 `/640`，回读仅在识别**同一微信图片路径**时接受这些变化；不能丢掉图序、只数数量，或忽略真正不同的图片。文本按字符/词核对并忽略纯排版空白，英文单词间空格不能被无条件删除。回读核验内容与图片，不宣称已验证所有微信渲染样式；最后仍要后台手机预览。

`draft-result.json` 已存在则只回读；输入、元数据或账号变化时停止，不覆盖已有草稿，不自动建第二篇。更新真实草稿需用户明确要求并另行实现/执行更新接口。

如果 `draft/add` 在网络中断或非结构化响应后结果不确定，pending 标志保留，停止自动创建。先检查后台/最近草稿；确认找到对应草稿后补全真实 media_id 再回读，或确认根本没创建后将 submission-state 状态改为 `not_created`。不要凭猜测清掉 pending。令牌/上传失败按阶段保留已完成结果；相同原因连续出现时停止重试。

## 常见阻塞

| 现象 | 动作 |
|---|---|
| 缺变量 | 指明配置文件和变量名，本地预览照常交付 |
| `40164` | 核对上传环境的出口公网 IP，在[微信开发者平台](https://developers.weixin.qq.com/platform/)选择目标公众号 → 基础信息 → 开发密钥 → API IP 白名单 → 编辑，保留原条目并追加当前地址。保存后用原文章目录继续 |
| `48001` / `48002` | 检查当前账号接口权限，不猜账号是否认证 |
| 图片过大 | 保留原图，压缩上传版后重新预检 |
| 回读失败/不匹配 | 报告草稿已创建、核验待完成；复用 media_id 重试只读核验 |
| 网络未知状态 | 停止创建，核对后台，不无限重试 |

## 验证技能自身

在 `scripts` 目录执行 `npm test`。测试使用隔离目录与模拟 HTTP 响应，不读取真实凭证，不计费生图，也不上传真实素材或创建测试草稿。它验证文本保持、图序、上传重用、重复创建防护、失败恢复等代码行为；真实内容的图像质量和真实微信权限需各次任务实际验收。

草稿流程源自 sakuraoxo（喂鱼）的 `公众号文案排版sakura`，保留原 MIT 许可文件。图片模板来自[内置风格库](./gpt-image-2-style-library/style-library.md)，另附[上游 MIT 许可](./gpt-image-2-style-library/LICENSE)。旧聊天的固定图数、旧标题和账号记录不作为通用配置。
