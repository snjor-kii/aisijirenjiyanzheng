# 可选的完成编号服务

此目录是未部署的 Cloudflare Worker + D1 后端。用于给同一匿名浏览器凭据分配稳定的完成编号，不使用公共 hit 接口，不影响旧活动计数。

## 接口契约

- `POST https://<已部署的 Worker 域名>/complete`
- 请求头：`Content-Type: application/json`。浏览器 `Origin` 必须在服务端配置的允许列表中。
- 请求：`{"completionId":"<浏览器生成并持久保存的 UUID>","spots":["1","2","3"]}`。三个站点必须齐全、不重复，顺序不限。
- 成功：HTTP 200，`{"rank":1,"completionId":"<规范化为小写的原 UUID>"}`。
- 同一 UUID 的刷新、超时重试、重新生成海报、重置后再次完成均应沿用同一请求凭据，返回原编号，不能生成新 UUID。
- 所有响应不缓存。只保存 UUID 与编号，不接收姓名、头像或寄语。
- HTTP 400：`invalid_json` / `invalid_completion`；403：`origin_not_allowed`；413：`body_too_large`；415：`json_required`；405：`method_not_allowed`；404：`not_found`；503：`counter_not_configured` / `counter_unavailable`。
- 网络或 503 错误可以用同一 UUID 重试；前端不得为未知结果生成随机编号或默认编号。

## 部署前置条件与步骤

需要仓库拥有者另行完成 Cloudflare 账号授权。此目录没有凭据、账号配置或已创建的云资源，不代表服务已经上线。GitHub Pages 本身不能运行这个 Worker。

1. 在 Cloudflare 控制台创建独立的 D1 数据库，只供本活动使用；在其 SQL 控制台执行 `schema.sql`。
2. 创建模块格式的 Worker，使用 `worker.mjs` 的代码；给 Worker 添加名为 **DB** 的 D1 绑定，连接上一步数据库。
3. 添加非敏感文本配置 **ALLOWED_ORIGINS**，值为前端准确 origin，多个以英文逗号分隔。例如：`https://snjor-kii.github.io`。只填 origin，不带项目路径、结尾斜杠；不允许 `*`、`null`。
4. 发布 Worker，获得实际 HTTPS 服务地址后，前端内容配置中的 `counterEndpoint` 填为该地址加 `/complete`。这只是公开接口地址，不是密钥。未配置时，前端应显示编号尚未启用，而不是虚构排名。
5. 从真实前端 origin 验证成功请求、重复请求、网络失败重试与跨域预检。确认正式 D1 绑定与数据保留策略，再启用活动。

编号分配使用 [D1 `batch()` 的事务语义](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)：在一个批次中插入新的 `MAX(rank)+1` 并查询当前 UUID。已有 UUID 不插入；不用 AUTOINCREMENT，重复尝试不会消耗序号。不要手动删除中间记录，否则历史编号不再连续。计数数据库应独立备份；数据库删除或替换会让活动编号重新开始。

## 本地验证

已有 Node 与 Python 3 即可运行，无 npm 依赖、无需登录云端：

```sh
node counter/test.mjs
```

测试调用实际 Worker `fetch` 处理函数；`sqlite-test-bridge.py` 以 Python 隔离模式启动，使用真实临时 SQLite 文件实现事务批次。覆盖重复与大小写 UUID、乱序、并发、连续编号、非法请求、跨域、配置缺失、故障脱敏与事务回滚。桥接文件仅用于测试，不是线上服务器。实际 Cloudflare 云环境仍需完成部署验收，本地通过不等于云端已验证。

## 统计与安全边界

- “第 N 位”统计的是数据库首次接收完整三站声明的不同匿名 UUID，**不是已核验的独立自然人**。多设备、清除浏览器全部数据或人为生成 UUID 会成为新记录。
- 公共三站链接与客户端声明可复制、可伪造；Origin 白名单是跨域约束，不是身份鉴权，非浏览器客户端可以伪造 Origin。
- 这不是真实到场证明、CAPTCHA、反作弊服务或奖品核销。正式核销需要服务器校验点位凭证、身份及防重放等独立能力；不要把静态链接参数当秘密。
- 正式开放前建议在 Cloudflare 平台配置合适的请求限流，并确认平台访问日志与隐私告知；本代码没有声称实现限流或强身份认证。
