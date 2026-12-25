# 星港逃逸　接口约定

浏览器模拟实时移动与 AI。Java 服务在开局校验地图，结算复核数字和事件，不能证明真实轨迹。双人协作的开局、二维码、房间消息和重连约定见[双人协作](双人协作.md)。

## MVC 页面

| GET | 模型与视图 |
|---|---|
| / | levels 关卡列表，index 主菜单 |
| /game/{levelId} | level、nextId、settings、coop，game 对局页。页面准备时创建对局，按开始后计时 |
| /nav | navigator 导航页，允许局域网手机访问 |
| /records | records，按结束时间倒序展示已结算的对局 |
| /settings | settings，读取本地演示档案 |

## JSON 接口

请求和响应类型均为 application/json。请求字段均必填。响应使用 {code, message, data}，下表列出 data。所有编号、数量、百分数和时间均为整数。

| 方法与路径 | 请求 | 成功返回 |
|---|---|---|
| POST /api/runs | levelId | runId、levelId、map（字符串数组）、total、speedPct、spawn（x、y） |
| POST /api/runs/coop | levelId | 响应字段同单人开局，speedPct 固定为 70 |
| POST /api/runs/{runId}/finish | event（EXIT 或 CAUGHT）、collected、elapsedMs | result（ESCAPED、PERFECT 或 CAUGHT）、collected、total |
| PUT /api/settings | speedPct（50 至 120，默认 85）、volume（0 至 100，默认 35） | speedPct、volume |

成功为 HTTP 200、code 0。格式和范围错误为 400/1001，资源不存在为 404/3004，结算冲突或地图配置不合法为 409/3009。结算按开局时的总球数判断，必须满足 10 × collected ≥ 7 × total 才允许 EXIT。被捕优先于完美收集。相同请求重试返回已有结果。游戏内耗时不含暂停，以毫秒为单位。
