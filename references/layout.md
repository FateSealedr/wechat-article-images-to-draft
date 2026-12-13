# 微信正文设计

先使用用户指定风格对应的正文配色。深色材质与流体纹理用于图片；长文背景保持浅色。每篇选 3–5 种组件反复使用，保留呼吸节奏，不逐段换样式。

- 正文：16px，行高 1.9–2，字距约 0.2px，段间距 16–20px。
- 主标题：24–28px，行高约 1.45；H2：20–22px；H3：17–18px。保留原文层级与文字，不为凑编号添加可见文字。
- 强调：只从原句提取，用原位置加粗或少量浅色框，不重复抄一遍变成长文。
- 一图一意：图片在对应标题后或关键段落后；正文图不要重复封面。注释仅在需要澄清时使用且不得引入原文没有的事实。默认不额外加可见图注，以便严格核对原文。
- 复杂比较优先竖向卡片或简洁表格；手机宽度下 3 列以上长文本表格需重排并验证。长链接 `word-break:break-word`。
- 浅色图片与底色接近时加 1px 细边框；不要给所有图片厚重边框或大圆角。

## 组件例子（内容必须来自原文）

```html
<section style="margin:0;padding:22px 20px 30px;background:#FFFDF8;color:#292724;font-family:-apple-system,BlinkMacSystemFont,'Microsoft YaHei',sans-serif;font-size:16px;line-height:1.95;word-break:break-word;">
  <h1 style="margin:0 0 26px;font-size:27px;line-height:1.45;color:#171717;">原文标题</h1>
  <p style="margin:0 0 18px;">原文开场。</p>
  <h2 style="margin:30px 0 18px;padding-left:12px;border-left:3px solid #8B682F;font-size:21px;line-height:1.55;">原文分节标题</h2>
  <img src="images/upload/01-body.jpg" alt="与本节内容对应的示意图" style="display:block;width:100%;max-width:100%;height:auto;margin:0 0 22px;" />
  <p style="margin:0 0 18px;">本节原文。</p>
  <blockquote style="margin:20px 0;padding:16px 18px;background:#F5EFE3;border-left:2px solid #8B682F;">
    <p style="margin:0;">原文中在此出现的引用。</p>
  </blockquote>
</section>
```

## 微信兼容边界

正文使用内联 `style` 属性；不使用 `style` 标签、class/id、JS、表单、iframe、视频嵌入和交互 SVG。避免 position、float、transform、负 margin、动画、视口单位和固定文本高度。正文中用 `p/section/h1-h6/strong/em/a/img/ul/ol/li/table/blockquote` 等基础标签。

本地预览壳可以有样式表和复制按钮，但必须在 `ARTICLE HTML START/END` 标记之外。复制预览时将图片转为可随剪贴板携带的内嵌版本，并实际测试粘贴；不能保证本地路径、base64 或 SVG 经所有浏览器/微信后台都自动收图。已授权写草稿时优先官方图片上传接口，不能依赖剪贴板收图。

图片设置 `display:block;width:100%;max-width:100%;height:auto`。草稿正文只能引用已上传的微信图片 URL，不保留本地路径、临时图片 URL、base64 或远程站点图片。重要数据和文字保留在 HTML，不仅存在图片中。

## 视觉验收

真实浏览器以 375px 和 390px 视口检查文章，至少查看开头、长标题/密集区域、中段配图和末尾。检查全部图片加载成功、页面宽度不大于视口、文字没有裁切、图与论点对应。另看封面方形和横向缩略图。自动脚本只能发现一部分兼容问题，不能证明设计品质。
