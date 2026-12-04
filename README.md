# 艾思集 · 人机验证 / 超级电脑

原生 HTML、CSS、JavaScript，无框架、安装步骤或外部字体依赖。

## 本轮更新

- 天际线图块保留五座错落高楼，在楼体后加入占图块宽度一半以上的大日落；太阳缓慢漂移、光晕与楼窗轻微呼吸，保留黑绿切面、扫描线和胶片颗粒。只修改此格的绘制，不改变其他八格、解锁分组或歌名。

- 正式页删除「玩法」「重置」「声音 OFF」「暂停动态」「关于」，保留九宫格、验证／保存、完成后翻回。
- 新增 `demo.html`，每站可手动「打卡成功」「未打卡」及「模拟失败」。撤销恢复对应三格的模糊状态、隐藏歌名并取消明信片展示；失败不增加进度，成功后仍需明确点击验证。
- Demo 使用 `aisiji-demo-checkin-v1`，正式页使用 `aisiji-checkin-v1`。进度、ID 与明信片状态隔离；Demo 不读取正式编号身份，也不向编号接口提交请求，即使接口已配置。演示纪念图标注 DEMO，不领取活动编号。
- 正式页没有模拟打卡按钮；Demo 控制入口不会通过主页查询参数开启。
- 三站名称和元素说明按用户提供的意象创作，不沿用杭州点位。成功弹窗和图块详情改用《艾·思集》的歌词短句，紧邻标注歌名与音乐平台来源；Demo 同步采用同一份内容。

## 三站与入口

| 站点 | 弹窗歌词短句与出处 | 解锁元素 | 打卡入口（已上线） |
| --- | --- | --- | --- |
| 01 记忆终端 | 「我的所有灵感都源于自我竞争」——艾热 AIR [《超级电脑》／酷狗音乐](https://www.kugou.com/mixsong/dnply1c3.html) | 电脑、水泥墙、天际线 | https://snjor-kii.github.io/aisijirenjiyanzheng/?checkin=1 |
| 02 私频破空 | 「把这一张放给小时候 用时空对讲机」——艾热 AIR [《时空对讲机》／酷狗音乐](https://www.kugou.com/mixsong/dnplxtba.html) | 时空对讲机、天空裂口、城市的嘴脸 | https://snjor-kii.github.io/aisijirenjiyanzheng/?checkin=2 |
| 03 月面回响 | 「那我求你鼓起勇气 和我站在一起」——艾热 AIR [《月亮》／酷狗音乐](https://www.kugou.com/mixsong/dnplxyff.html) | 真空、月亮、兽化 | https://snjor-kii.github.io/aisijirenjiyanzheng/?checkin=3 |

- 正式页：https://snjor-kii.github.io/aisijirenjiyanzheng/
- 独立 Demo：https://snjor-kii.github.io/aisijirenjiyanzheng/demo.html

[首次 GitHub Pages 发布流程](https://github.com/snjor-kii/aisijirenjiyanzheng/actions/runs/47369891755)已成功。此前正式页与 Demo 完成 16 项线上 Chromium 检查，覆盖三条入口、显影翻面、原图、Demo 成功／失败／撤销和正式进度隔离，无运行时异常。本轮歌词版本的本地验收见「验证」章节，后续发布状态可查看[最新 Pages 工作流](https://github.com/snjor-kii/aisijirenjiyanzheng/actions/workflows/pages.yml)。

三个正式入口需在同一浏览器、同一域名下打开。每个有效入口解锁三格；顺序不限、重复不增加进度。处理后移除打卡参数，刷新不会重复提交；非法值或重复参数拒绝打卡。分享链接本身不证明真实到场。跨设备、Safari 与微信内置浏览器之间不共享进度。

源码包根目录 `index.html` 是正式页，`demo.html` 是手动控制页。单文件「超级电脑-热爱验证-demo.html」包含手动控制 Demo，可离线打开；部分手机文件预览器不执行 JavaScript，正式线下使用应部署 HTTPS 页面。

## 视觉与留念

- 打卡框上方绿色小字「人机验证」，九宫格仍是主视觉。
- 未打卡动态图块模糊、低对比、晕染；打卡后三格清晰显影，并显示曲序与正式歌名。
- 指令为「请打卡包含【艾思集】的所有图块。在没有新图块可以点按后，点击验证。」
- 三站九格完成后明确点击验证，九格同步翻面并收拢为完整原图，保持用户新附件 1280×1563 的比例，不裁人物或遮题字。
- 独立黑绿留念区包含编号、ID／匿名、三站九格记录。仅真实编号接口成功返回时显示「你是／第 N 位／完成人机验证的人」；未接入或失败时使用无编号完成排版，不填虚构数字。
- 最终纪念图下方留念区不再显示「艾思集」，正式页与 Demo 同步生效；上方验证码指令中的「艾思集」保留。
- ID 只用于浏览器内制图，不发送给编号服务。PNG 导出尺寸为 1280×1963。Demo 图明确标注不计入正式编号。
- 页面不播放声音。后台、离开视口、弹窗、翻面及系统减少动态效果时保留自动暂停／静态模式。
- 完成后翻回保留进度，正式页不再提供重置按钮。

## 完成编号服务

`counter/` 提供 Cloudflare Worker + D1 后端源码，**尚未部署或绑定数据库**。默认 `counterEndpoint` 为空，不请求任何公共计数服务。部署说明见 `counter/README.md`。

部署后修改正式页 `#content` JSON 的 `counterEndpoint` 为自己的 HTTPS `/complete` 地址。浏览器先持久保存匿名 UUID，服务以 UUID 幂等分配编号。刷新、重复扫码、修改 ID、下载及丢响应重试均不重复计数；Web Locks 可用时协调多标签页身份。存储禁用时不提交不能持久保存的身份。

Demo 在读取正式 UUID 之前即退出编号逻辑；不使用演示数字伪装正式编号。编号口径为独立匿名浏览器完成记录，不是实名认证人数或真实到场人数。本项目不是防作弊系统、真正 CAPTCHA、到场鉴权或奖品核销系统。

## GitHub Pages 发布

仓库：https://github.com/snjor-kii/aisijirenjiyanzheng

[本轮发布流程](https://github.com/snjor-kii/aisijirenjiyanzheng/actions/runs/47369891755)全部成功，正式页、Demo 与三个打卡入口已验证可用。源码提交与 Pages 页面内容一致。

后续修改推送 `main` 后自动发布；也可在 **Actions → Publish static H5 to GitHub Pages → Run workflow** 手动触发。工作流仅发布 `index.html`、`demo.html` 和六个前端资源，不发布后端、测试脚本或私钥。

专用 Deploy key 不随源码交付。无需向聊天发送私钥、密码或 Token。代码推送权限与 Pages 管理权限是分开的；[此前流程](https://github.com/snjor-kii/aisijirenjiyanzheng/actions/runs/47359686893)曾因 Pages 未就绪而失败，本轮已成功发布，不再是上线阻塞。

## 修改位置

- `tokens.css`：颜色、间距、模糊强度、动效。
- `style.css`：正式页与 Demo 布局、显影、同步翻面。
- `artwork.js`：九种 Canvas 动态艺术。
- `app.js`：三站映射、URL 入口、进度、Demo 控制、弹窗与制图。
- `counter-client.js`：正式编号请求、幂等身份、失败状态和 Demo 禁用保护。
- `index.html`、`demo.html`：正式／演示页面结构与公开内容；`postcard.png`：新底图。
- `.github/workflows/pages.yml`：GitHub Pages 发布。
- `counter/`：可选独立计数后端与本地测试。

## 验证

175 项 Chromium 实际浏览器检查通过，无运行时异常；覆盖正式页精简、独立 Demo 成功／撤销／失败与隔离、大日落与五座高楼的天际线、三站歌词原文与歌名来源、URL 入口、模糊显影、正式歌名、同步翻面、编号幂等与重试、PNG 下载、刷新、存储拒绝、多标签页和减少动态效果。

编号后端另有 33 项本地 Worker / SQLite 检查通过；没有接入生产计数。

静态门禁 P0=0、P1=1。唯一提示为编号请求辅助文件未单独呈现 loading／empty 页面状态；这些状态由正式页结果弹窗呈现并通过浏览器交互验证，不为消除提示增加无意义界面。

本轮天际线素材门禁 P0=0、P1=1。唯一提示是独立 Canvas 绘制文件不包含 loading / empty / error 文案；这些状态由主页面处理，素材文件不新增无关控件。

后端测试使用实际 Worker 处理函数和本地 SQLite 事务；浏览器测试的编号来自隔离测试服务，不写入生产计数，也不是 Cloudflare 部署验收。

GitHub Pages 已上线，此前版本完成 16 项实际线上浏览器检查；本轮歌词内容另经本地实际浏览器回归。未在真机 Safari／微信验收；未部署或绑定 Cloudflare D1。线下使用前还需真机、二维码/NFC、浏览器跳转与核销验收。

## 内容依据与边界

图像、指定指令、黑绿凹凸艺术方向、曲名目录和创作背景来自用户提供的材料，未声称独立核验访谈。凹／凸是创作心态解读视角，不是官方分篇。

九格对应：02 超级电脑、05 时空对讲机、21 真空地带、12 月亮、09 水泥墙、10 天破了个窟窿、17 城市的嘴脸、04 耶、19 天际线。电脑格不显示「暖色调」副标题；「兽化」为《耶》的歌词意象，不是歌名。

三站名称与元素说明为原创应援创作，不是实际场地名称，暂无城市或物理地址配置。弹窗引号内仅使用上表所列的歌词短句，依据对应歌曲页的公开检索内容保留原文，不把改写句或元素说明冒充歌词；界面名称仍按用户要求使用「艾思集」。交互节奏参考 [Nyx](https://github.com/StarFold146/nyx)，未运行该仓库代码或接入其服务。正式页与 Demo 均不修改原版杭州站的进度、计数或线上代码。
