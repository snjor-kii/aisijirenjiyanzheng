# 艾思集 · 人机验证 / 超级电脑

原生 HTML、CSS、JavaScript，无框架、安装步骤或外部字体依赖。

## 本轮更新

- 正式页删除「玩法」「重置」「声音 OFF」「暂停动态」「关于」，保留九宫格、验证／保存、完成后翻回。
- 新增 `demo.html`，每站可手动「打卡成功」「未打卡」及「模拟失败」。撤销恢复对应三格的模糊状态、隐藏歌名并取消明信片展示；失败不增加进度，成功后仍需明确点击验证。
- Demo 使用 `aisiji-demo-checkin-v1`，正式页使用 `aisiji-checkin-v1`。进度、ID 与明信片状态隔离；Demo 不读取正式编号身份，也不向编号接口提交请求，即使接口已配置。演示纪念图标注 DEMO，不领取活动编号。
- 正式页没有模拟打卡按钮；Demo 控制入口不会通过主页查询参数开启。
- 三站名称和文案按用户提供的元素重新创作，不沿用杭州点位，不声称为官方歌词或访谈原话。

## 三站与入口

| 站点 | 原创应援文案 | 解锁元素 | 打卡入口（待 Pages 启用） |
| --- | --- | --- | --- |
| 01 记忆终端 | 把记忆写进终端，穿过水泥墙，抵达自己的天际线。 | 电脑、水泥墙、天际线 | https://snjor-kii.github.io/aisijirenjiyanzheng/?checkin=1 |
| 02 私频破空 | 调到自己的频率，让回声穿过裂开的天空。 | 时空对讲机、天空裂口、城市的嘴脸 | https://snjor-kii.github.io/aisijirenjiyanzheng/?checkin=2 |
| 03 月面回响 | 把时间藏进月亮，在真空里积蓄一次冲撞。 | 真空、月亮、兽化 | https://snjor-kii.github.io/aisijirenjiyanzheng/?checkin=3 |

- 正式页：https://snjor-kii.github.io/aisijirenjiyanzheng/
- 独立 Demo：https://snjor-kii.github.io/aisijirenjiyanzheng/demo.html

以上为部署目标，**当前尚未验证上线，不应作为已上线二维码使用**。

三个正式入口需在同一浏览器、同一域名下打开。每个有效入口解锁三格；顺序不限、重复不增加进度。处理后移除打卡参数，刷新不会重复提交；非法值或重复参数拒绝打卡。分享链接本身不证明真实到场。跨设备、Safari 与微信内置浏览器之间不共享进度。

源码包根目录 `index.html` 是正式页，`demo.html` 是手动控制页。单文件「超级电脑-热爱验证-demo.html」包含手动控制 Demo，可离线打开；部分手机文件预览器不执行 JavaScript，正式线下使用应部署 HTTPS 页面。

## 视觉与留念

- 打卡框上方绿色小字「人机验证」，九宫格仍是主视觉。
- 未打卡动态图块模糊、低对比、晕染；打卡后三格清晰显影，并显示曲序与正式歌名。
- 指令为「请打卡包含【艾思集】的所有图块。在没有新图块可以点按后，点击验证。」
- 三站九格完成后明确点击验证，九格同步翻面并收拢为完整原图，保持用户新附件 1280×1563 的比例，不裁人物或遮题字。
- 独立黑绿留念区包含编号、ID／匿名、三站九格记录。仅真实编号接口成功返回时显示「你是／第 N 位／完成人机验证的人」；未接入或失败时使用无编号完成排版，不填虚构数字。
- ID 只用于浏览器内制图，不发送给编号服务。PNG 导出尺寸为 1280×1963。Demo 图明确标注不计入正式编号。
- 页面不播放声音。后台、离开视口、弹窗、翻面及系统减少动态效果时保留自动暂停／静态模式。
- 完成后翻回保留进度，正式页不再提供重置按钮。

## 完成编号服务

`counter/` 提供 Cloudflare Worker + D1 后端源码，**尚未部署或绑定数据库**。默认 `counterEndpoint` 为空，不请求任何公共计数服务。部署说明见 `counter/README.md`。

部署后修改正式页 `#content` JSON 的 `counterEndpoint` 为自己的 HTTPS `/complete` 地址。浏览器先持久保存匿名 UUID，服务以 UUID 幂等分配编号。刷新、重复扫码、修改 ID、下载及丢响应重试均不重复计数；Web Locks 可用时协调多标签页身份。存储禁用时不提交不能持久保存的身份。

Demo 在读取正式 UUID 之前即退出编号逻辑；不使用演示数字伪装正式编号。编号口径为独立匿名浏览器完成记录，不是实名认证人数或真实到场人数。本项目不是防作弊系统、真正 CAPTCHA、到场鉴权或奖品核销系统。

## GitHub Pages 发布状态与步骤

仓库：https://github.com/snjor-kii/aisijirenjiyanzheng

仓库专用 Deploy key 已验证可写代码，不随源码发布；它不具有仓库 Pages 设置管理能力。[此前发布记录](https://github.com/snjor-kii/aisijirenjiyanzheng/actions/runs/47359686893)在 `configure-pages` 步骤失败，GitHub 返回 Pages site Not Found，后续上传与部署被跳过。

首次启用需要仓库拥有者完成：

1. 打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
2. 打开 **Actions → Publish static H5 to GitHub Pages → Run workflow**，选择 `main`。
3. 流程成功后检查正式页、Demo 与三个打卡入口，再生成正式二维码或 NFC。

工作流监听 `main`，只发布 `index.html`、`demo.html` 和六个前端资源，不发布后端、测试脚本或私钥。[官方 configure-pages 输入说明](https://github.com/actions/configure-pages/blob/v5/action.yml)注明：自动启用 Pages 需另行提供具有管理能力的凭证，工作流默认的 `GITHUB_TOKEN` 不足以启用；不能用代码推送权限代替设置权限。

仓库有源码不等于网页已上线。无需向聊天发送私钥、密码或 Token；启用 Pages 可直接在仓库设置内完成。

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

133 项 Chromium 实际浏览器检查通过，无运行时异常；覆盖正式页精简、独立 Demo 成功／撤销／失败与隔离、三站原创文案、URL 入口、模糊显影、正式歌名、同步翻面、编号幂等与重试、PNG 下载、刷新、存储拒绝、多标签页和减少动态效果。

编号后端另有 33 项本地 Worker / SQLite 检查通过；没有接入生产计数。

静态门禁 P0=0、P1=1。唯一提示为编号请求辅助文件未单独呈现 loading／empty 页面状态；这些状态由正式页结果弹窗呈现并通过浏览器交互验证，不为消除提示增加无意义界面。

后端测试使用实际 Worker 处理函数和本地 SQLite 事务；浏览器测试的编号来自隔离测试服务，不写入生产计数，也不是 Cloudflare 部署验收。

未在真机 Safari／微信验收；未完成 GitHub Pages 实际上线或 Cloudflare D1 绑定验证。线下使用前还需真机、二维码/NFC、浏览器跳转与核销验收。

## 内容依据与边界

图像、指定指令、黑绿凹凸艺术方向、曲名目录和创作背景来自用户提供的材料，未声称独立核验访谈。凹／凸是创作心态解读视角，不是官方分篇。

九格对应：02 超级电脑、05 时空对讲机、21 真空地带、12 月亮、09 水泥墙、10 天破了个窟窿、17 城市的嘴脸、04 耶、19 天际线。电脑格不显示「暖色调」副标题；「兽化」为《耶》的歌词意象，不是歌名。

三站名与新文案为基于上述元素的原创应援创作，不是实际场地名称，暂无城市或物理地址配置。交互节奏参考 [Nyx](https://github.com/StarFold146/nyx)，未运行该仓库代码或接入其服务。正式页与 Demo 均不修改原版杭州站的进度、计数或线上代码。
