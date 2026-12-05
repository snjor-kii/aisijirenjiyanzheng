# 艾·思集 · 人机验证 / 超级电脑

原生 HTML、CSS、JavaScript 与 Canvas，无新增框架、应用依赖或外部字体下载。

## 1. 新增文件

- `memento.js`：完成序数、操作时间记录校验，以及已确认科技铭牌的 Canvas 绘制。

## 2. 修改文件

- `app.js`：九首歌曲紧凑详情、首站与验证时间持久化、原尺寸纪念图、旧记录迁移和 Demo 撤销。
- `artwork.js`：天际线改为大日落、五座切角丰碑及共同基座；其余八格保持原艺术。
- `style.css`、`tokens.css`：独立歌曲卡片样式与已确认视觉配色；不影响 ID、结果和未到站提示弹窗。
- `content.json`：可配置歌曲页眉、表演者、身份、完成序数与时间状态文字。
- `index.html`、`demo.html`：载入纪念图模块，同步随包默认配置。
- `build-offline.py`、`.github/workflows/pages.yml`：离线内联和线上发布包含新模块。
- `README.md`：本轮功能、入口、数据口径和验收边界。

### 单屏歌曲卡片

- 页眉仅歌曲名、曲序、表演者和关闭控件，正文仅图案与该歌曲歌词。
- 去掉已显影卡片的站名、显影解释、创作说明、重复署名和底部返回大按钮。
- 原生 dialog 保留关闭、Esc、背景点击、焦点约束与返回原图块。
- 常规手机竖屏为一屏布局；横屏、放大文字或特别长的配置歌词允许滚动，不裁切内容。
- 天际线详情采用 320:270 图案比例；其他八格保留方形构图。九宫格仍是主视觉。

### 科技纪念图

- PNG 为 **1280×1563**，直接在用户原人物背景内绘制装饰和铭牌，不追加旧400像素页脚。
- 保留完整人物与原书法，加入切角边框、斜杠、网点、电路线和 `AIR` 摩斯码（`.- / .. / .-.`）。
- 命名身份显示 `ID : 用户ID`；匿名严格显示 `匿名：`。身份与完成序数分开。
- 真实编号使用 `1st`、`2nd`、`3rd`、`11th`、`21st` 等序数词。未取得编号时显示「已完成人机验证 · 未编号」，不填 `Xth`、演示人数或虚构编号。
- 删除「记忆已显影」「03 CHECK-INS / 09 TILES」「DEMO / 不计入正式编号」「MEMORY MEMENTO」，保留 `VERIFICATION COMPLETE`。Demo 的演示说明留在界面，不进入纪念图。
- 长 ID／配置文字在对应铭牌区域内缩小，避免越界；建议文案保持简短。

### 时间编码与旧进度

- 成功激活第一站时记录设备本地时间，最终点击「验证」时记录验证时间；不是首次访问 seed，也不是生成图片时刻。
- 八位编码为首站 `HHmm` + 验证 `HHmm`。用户示例 `14001435` 表示14:00首站、14:35验证，不是预填活动记录。
- 时间保存在各自进度记录内，刷新、重复扫码、翻回重看、再次生成不会重置已经完成的时间。
- 旧记录保留打卡与显影进度；没有历史时间时不补造，缺失部分用 `----` 并标明「记录不全」。旧站重复扫码不会将当前时刻冒充历史首站。
- Demo 撤销站点会移除该站时间并清除验证时间；重新验证后按仍保留站点的最早已知时刻生成编码。若仍有未知旧记录，首站时间保持未知。
- 编码是纪念信息，不是唯一ID、跨日时长、鉴权码或奖品核销凭证。设备时钟和时区由用户设备提供。

## 3. 访问链接

- **运行环境**：GitHub Pages 静态托管。
- **访问模式**：公开 HTTPS 线上页面，另附可离线打开的单文件 Demo。
- **前置条件**：浏览器支持 JavaScript；同一浏览器／域名保存进度。跨设备或不同浏览器不共享进度。
- **正式页**：[艾·思集](https://snjor-kii.github.io/aisijirenjiyanzheng/)
- **独立 Demo**：[手动模拟打卡](https://snjor-kii.github.io/aisijirenjiyanzheng/demo.html)
- **文案配置**：[content.json](https://snjor-kii.github.io/aisijirenjiyanzheng/content.json)
- **代码仓库**：[aisijirenjiyanzheng](https://github.com/snjor-kii/aisijirenjiyanzheng)

| 站点 | 激活图块 | 正式扫码入口 |
| --- | --- | --- |
| 记忆终端 | 02 超级电脑、09 水泥墙、19 天际线 | [第一站](https://snjor-kii.github.io/aisijirenjiyanzheng/?checkin=1) |
| 私频破空 | 05 时空对讲机、10 天破了个窟窿、17 城市的嘴脸 | [第二站](https://snjor-kii.github.io/aisijirenjiyanzheng/?checkin=2) |
| 月面回响 | 21 真空地带、12 月亮、04 耶 | [第三站](https://snjor-kii.github.io/aisijirenjiyanzheng/?checkin=3) |

扫码仅激活本站三格，逐一点开后才完成该站。九格完成后仍需手动验证慢翻，约2.2秒翻面、1秒收拢。非法／重复的多 checkin 参数不激活站点。分享链接不能证明真实到场。

本轮由 main 分支 Pages 工作流发布，发布状态需分别核验对应提交工作流与公开资源，不以推送成功代替上线成功。

推送 main 触发 [Pages 工作流](https://github.com/snjor-kii/aisijirenjiyanzheng/actions/workflows/pages.yml)。必须分别核对提交、工作流和实际公开资源；push成功不等于上线成功。工作流只发布前端，不发布后端、认证材料或测试文件。

## 4. 实际参考依据与覆盖

依据用户提供的曲目、逐曲原文歌词、原人物图及已确认 SVG 修正版；实现延续项目已有 `index.html`、`app.js`、`style.css`、`tokens.css` 和 Canvas 艺术，不引入其他设计系统或外部素材。此前交互节奏参考 [Nyx](https://github.com/StarFold146/nyx)，未执行其代码。

| 模块／交互 | 本轮覆盖 |
| --- | --- |
| 九首歌曲详情 ← 单屏、页眉、图案歌词 | 已实现，歌词依逻辑索引，不受随机位置影响 |
| 天际线 ← 五座丰碑、大日落、共同基座 | 已实现，保留轻微日落呼吸和胶片颗粒 |
| 纪念图 ← 原背景内铭牌、身份／序数／时间 | 已实现，新增绘制模块按确认稿坐标组合 |
| 扫码、逐格显影、慢翻、重看 | 保留真实状态变化 |
| ID校验、匿名、改ID、生成、保存、失败重试 | 已实现 |
| Demo成功、失败、撤销及正式隔离 | 已实现，不读取正式编号身份 |
| 刷新、旧进度迁移、跨标签同步 | 已实现；缺历史时间不补造 |
| JSON编辑、缺字段回退、纯文字转义 | 已实现；离线内联同一份配置 |

### 配置与离线构建

所有新增网页与纪念图文字在 `content.json` 中配置：`detail.headerTitle`、`detail.closeGlyph`、各首 `artworkTracks.performers`／`lyrics`、`export.identity`／`anonymous`／`completion`／`unnumbered`／`timeLabel`／`timeMissing`。`{title}`、`{name}`、`{ordinal}` 等为动态插值。人物原图中的题字不是网页文案。

配置读取失败／无效JSON回退到随包默认，字段缺失／错类型逐项回退并提示。仅接受HTTPS链接，文字不执行HTML。请不要修改固定版本、站点ID、数组长度或逻辑数组顺序。

在源码目录执行 `python3 build-offline.py --out _offline` 重新生成正式和Demo离线文件；加 `--refresh-defaults` 同步HTML默认文案。无需安装依赖。线上JSON变更需等待Pages发布并刷新；已下载的离线文件不会自动更新。

布局 seed 与进度分开保存，随机仅改变显示位置，背面切片仍按显示位置拼成完整原图。不同访客通常不同，但不保证全球唯一。进度键正式为 `aisiji-checkin-v1`、Demo为 `aisiji-demo-checkin-v1`；编号身份为独立匿名记录。ID、时间和seed不上传编号接口。

## 5. 验收与诚实说明

537 项本地 Chromium 实际浏览器专项检查通过。覆盖多尺寸九首卡片、动态时间编码、序数、纪念图、旧进度、Demo隔离、离线构建与JSON配置；编号测试使用合成数据并拦截所有POST，不写入生产计数。

静态门禁 P0=0、P1=3。P1是纯绘图模块与静态HTML外壳的五态关键词扫描提示；加载、失败、重试和存储边界由应用处理，不为消除提示添加无关界面。

本轮浏览器专项不等于旧版完整回归成绩，不沿用上一版982／165项数字。未在真机 iPhone／Safari／微信内置浏览器及 Figma 客户端验收。普通手机竖屏通过模拟视口检查，横屏／放大文字保留可访问滚动。

`counter/` 的 Cloudflare Worker + D1 仅有源码，尚未部署。`counterEndpoint` 默认为空，因此线上当前不分配真实序数编号。本次只上线前端，没有修改或部署后端。编号口径为匿名浏览器完成记录，不代表实名认证人数或真实到场人数。

三站名称为应援创作，不是已确定物理地址；站点提示中的歌词短句来自原配置所列[《超级电脑》](https://www.kugou.com/mixsong/dnply1c3.html)、[《时空对讲机》](https://www.kugou.com/mixsong/dnplxtba.html)、[《月亮》](https://www.kugou.com/mixsong/dnplxyff.html)。九首卡片歌词严格采用用户逐曲原文，不重新搜写。

不修改原版杭州站线上代码、进度和计数，不恢复已暂停的寄语年度报告项目。线下活动前仍需真机、扫码／NFC跳转、浏览器进度与核销方案验收。
