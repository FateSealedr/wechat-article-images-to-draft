# 公众号文章一站式生图写入草稿箱

把写好的文章交给 Codex，选一种风格，就能得到一张方形大字封面、每个小标题对应的独立插图，以及适合手机阅读的公众号排版。你可以先看本地预览，确认后再把图文写入微信草稿箱。

**默认保留原文、链接和已有图片。写入草稿箱后由你决定何时发布，技能不会自动群发。**

[下载最新版 ZIP](https://github.com/FateSealedr/wechat-article-images-to-draft/archive/refs/heads/main.zip) · [使用说明](./使用说明.md) · [微信配置与排错](./references/publishing.md)

## 第一次使用

### 1. 安装

下载 ZIP 并解压，把直接包含 `SKILL.md` 的文件夹改名为 `公众号文章一站式生图写入草稿箱`，放到用户目录的 `.codex/skills/` 下。不要多套一层文件夹。如果你用过旧版，请先保留自己的 `.env`，并只启用一个版本。

在 Windows 上，安装完成后的入口应当是：

```text
%USERPROFILE%\.codex\skills\公众号文章一站式生图写入草稿箱\SKILL.md
```

需要支持 Skills 和生图的运行环境。本地预检与草稿上传还需要 Node.js 和 npm，建议使用 Node.js 22 或 24。首次使用可直接告诉 Codex：

> 请检查这个技能的运行环境，在它的 scripts 目录安装锁定的依赖并运行模拟测试。不要生成图片或上传微信。

<details>
<summary>也可以用 PowerShell 安装和测试</summary>

已安装 Git 和 Node.js 的用户可以直接运行以下命令，跳过下载解压。若已经手动解压，省略第二行。

```powershell
$skill = Join-Path $env:USERPROFILE '.codex\skills\公众号文章一站式生图写入草稿箱'
git clone https://github.com/FateSealedr/wechat-article-images-to-draft.git $skill
npm.cmd --prefix "$skill\scripts" ci --ignore-scripts
npm.cmd --prefix "$skill\scripts" test
```

测试使用模拟微信接口，不会创建真实草稿。

</details>

### 2. 先试一篇，不用配置微信

在 Codex 新对话中粘贴文章，或附上 Markdown、HTML 文件，然后发送：

```text
用 $公众号文章一站式生图写入草稿箱 处理这篇文章。
保留原文和链接，弹窗选风格，按小标题配图，单独制作一张方形大字封面。
只生成本地预览，不上传微信。完成后给我文章和封面的链接。
```

打开 `article.html` 看正文，单独查看封面。比如文章有 3 个二级标题和 2 个三级标题，就会生成 **5 张正文图和 1 张封面**。H2 到 H6 都计入，主标题和已有图片不计入。没有小标题时，只新增封面。

### 3. 选择画面风格

Windows 弹窗会解释推荐理由。先决定是否勾选内置风格库，再点击喜欢的风格。关窗或 60 秒内未点选，会沿用当前勾选状态并采用推荐风格。无法打开弹窗时，会在对话中提供选项。

<p align="center">
  <img src="./references/style-picker.png" width="640" alt="风格选择窗口示例，申请材料清单推荐月白绸光，可取消勾选内置风格库">
</p>

| 风格 | 画面特点 | 适合内容 |
| --- | --- | --- |
| 玄黑鎏金 | 黑底、暖金细线 | 择校判断、避坑提醒、复盘 |
| 青黛山水 | 青绿与黛蓝，层次分明 | 科研入门、学习路线、长期规划 |
| 紫雾流金 | 雾紫渐变、浅金点缀 | 选择焦虑、心态转变、趋势观察 |
| 月白绸光 | 珍珠白底，步骤清楚 | 材料清单、简历教程、方案对比 |
| 水墨丹青 | 暖色纸面、水墨留白 | 个人经历、成长故事、观点长文 |

**风格库可选，无需另装。** 默认勾选时，技能从[内置的 22 套模板](./references/gpt-image-2-style-library/style-library.md)中选择构图。取消勾选后，直接用你当前运行环境（harness）的生图工具，按文章内容设计。两种方式都需要可用的生图工具，费用取决于你使用的服务。工具不可用时会保留配图方案，不会用占位图提交草稿。

想跳过弹窗，可以在指令里写“用 4 号月白绸光，不用风格库”或“自动选风格，使用内置模板”。

## 写入微信公众号草稿箱

### 首次连接账号

1. 管理员登录[微信开发者平台](https://developers.weixin.qq.com/platform/)，选择目标公众号，进入「基础信息」。确认账号名称后，找到 AppID 和「开发密钥」中的 AppSecret。
2. 在技能目录里把 [`.env.example`](./.env.example) 另存为 `.env`，在本机填写下方两项。已有配置请勿覆盖。
3. 在「API IP 白名单」中保留原有条目，添加实际运行上传脚本的电脑或服务器的出口公网 IP。确认该公众号可以调用素材和草稿接口。

```dotenv
WECHAT_APP_ID=
WECHAT_APP_SECRET=
```

**请勿将密钥粘贴到聊天、Issue 或截图中，也不要提交 `.env`。** 暂时没有凭据时，可以只做本地预览。具体步骤见[首次配置说明](./使用说明.md)。

### 确认后发送一句话

将下方的「你的署名」替换成实际作者名。脚本未收到作者信息时，默认署名为「封学长」。

```text
用 $公众号文章一站式生图写入草稿箱 把刚才确认的版本写入微信草稿箱。
作者填“你的署名”。沿用现有图片和封面，不改稿、不重新生图。
完成后回读核验，告诉我草稿 ID、使用的封面和核验结果，不公开发布。
```

技能会先预检，再上传素材、替换正文图链、指定封面并新增草稿。随后从微信读回草稿，核对标题、署名、摘要、封面、正文、链接及图片顺序。请在[微信公众号后台](https://mp.weixin.qq.com/)用手机预览封面裁切和正文排版，再决定是否发布。

## 结果在哪里

每篇文章保存在独立目录中。需要重试时，请保留整个目录。

| 想查看的内容 | 对应文件 |
| --- | --- |
| 原稿和排版预览 | `source.md`、`article.html` |
| 每张图放在哪一节、用了什么提示词 | `image-plan.json` |
| 高清原图和上传版 | `images/original/`、`images/upload/` |
| 本地预检结果 | `validation.json` |
| 微信图链、封面和入稿正文 | `image-links.json`、`article.wechat.html` |
| 草稿 ID 和回读结果 | `draft-result.json`、`draft-verification.json` |

## 遇到问题

- **只想换一张图**　告诉 Codex“只重做第二节的插图，保留其他图片和文字，先给我新版预览”。
- **微信返回 `40164`**　核对上传设备的出口公网 IP，尤其是换过网络或服务器之后。
- **微信返回 `48001` 或 `48002`**　检查当前账号是否有调用失败步骤所需的接口权限。
- **已经拿到草稿 ID，但回读失败**　让 Codex“使用原文章目录和已有草稿 ID 重新核验，不新建草稿”。如果提交时断网、结果不明，先检查后台，避免重复建稿。

更多细节见[技能工作流](./SKILL.md)、[配图规则](./references/image-workflow.md)和[草稿脚本说明](./references/publishing.md)。

## 来源与许可

草稿流程基于 sakuraoxo（喂鱼）的公众号排版工作流，保留[原 MIT 许可](./LICENSE)。可选风格库来自 [freestylefly/awesome-gpt-image-2](https://github.com/freestylefly/awesome-gpt-image-2)，保留[风格库 MIT 许可](./references/gpt-image-2-style-library/LICENSE)。
