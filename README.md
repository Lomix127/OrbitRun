# 星港逃逸　Orbit Run

JavaWeb 迷宫追逃游戏，支持单人逃脱和电脑＋手机双人协作。玩家收集金色能量球，借助双门安全屋和道具躲避巡查机，最后进入出口。默认使用浏览器实时模拟和本地文件数据库。

## 在 Windows 上运行

1. 先完整解压压缩包，进入 OrbitRun 文件夹。建议解压到有写入权限的位置。使用 JDK 17 或 21，开发验证使用 JDK 21。
2. 双击 start.cmd，等待浏览器打开。保持终端窗口开启。若浏览器没有自动打开，请手动访问 [本地首页](http://127.0.0.1:18628/)。
3. 在主菜单用左右箭头选择关卡，点击“单人逃脱”或“双人协作”，在准备页点击“开始挑战”。按 Esc 暂停，结束运行时在终端按 Ctrl+C。

双人试玩时，手机和电脑连接同一可信局域网。电脑选择“双人协作”，手机用浏览器扫码或输入房间号。手机看到全图后，由电脑开始游戏。电脑只能看到角色所在格和周围八格，手机通过方向标记、共享全图和紧急冻结支援。详见[双人协作与联机说明](docs/双人协作.md)。

为支持手机，服务默认监听全部 IPv4 网卡。游戏、战绩、设置和创建房间仅供本机访问。若只玩单人且希望仅监听本机，可使用 `java -jar orbit-run.jar --server.address=127.0.0.1`。

也可以直接在本目录的终端执行以下命令。演示所需依赖和资源已放入 JAR，无需 Maven、Node.js 或外部数据库。

```shell
java -jar orbit-run.jar
```

若端口被占用，先检查是否已经开着一份游戏，再决定是否另用端口。换端口后应手动打开新地址。不要让两个进程共用同一个文件数据库。

```shell
java -jar orbit-run.jar --server.port=18630
```

## 游戏规则

| 操作 | 效果 |
|---|---|
| WASD | 四向平滑移动，松开即停。遇墙不缓存转向，接近路口中心时再换方向 |
| 空格 | 使用持有的道具。隐身 5 秒，加速 50% 持续 3 秒，或者让追捕者冻结 3 秒 |
| E | 槽满时，在道具点主动交换。原道具留在房内，空点 15 秒后补货 |
| Esc | 暂停或继续。切走窗口自动暂停 |
| 蓝色门 | 支付 5 点进入安全屋，离开免费。余额与累计收集独立。屋内不被感知、不会被捕 |
| 绿色出口 | 收集至少 70% 后开启。抵达出口才成功。收齐后逃脱记完美通关，被捕一律失败 |

首关“月环码头”共 55 颗，至少 39 颗开启出口。第二关“双子航站”共 98 颗，至少 69 颗。追捕者随机生成在距离玩家至少 8 步的公共地格。开局等待 3 秒，随后每 0.5 秒更新一次目标。安全屋和隐身保护可以重叠，冻结只让追捕者停止移动。

建议第一次演示将追捕速度设为 50%。从首关左上角向右走到墙边，向下两格，再向左绕回地图外圈。从下方进入中部蓝色房间拿隐身，出门前按空格。留意右上角的出口和追捕者位置，按实际路线绕行。

## 存档与资源

- H2 默认在启动目录下的 data/orbit.mv.db 保存关卡、速度、音量和战绩。演示采用一个本地档案，未结束的对局不列入战绩。重试会开启新局，刷新不会续玩。
- 结算请求失败时请留在当前页面，恢复服务后点“重新保存”。相同内容重发只保留一条成绩。服务器会复核数字、事件和开门条件，轨迹和碰撞由浏览器报告。
- 设置页可以更换双方形象和本地音乐。图片支持 PNG、JPEG、WebP，音乐需浏览器支持解码。素材只存入当前浏览器、当前地址的 IndexedDB，换浏览器或端口后需重新选择。点击“默认”后保存可恢复。
- 默认配乐为 Sound 生成的原创 32 秒纯音乐，绘图和角色像素图由本项目的 Canvas 代码绘制。提交包不包含个人导入的文件、密码或实测数据库。

## 课堂讲解与项目结构

先展示一次通关或被捕，再打开“战绩”。用对局编号关联浏览器网络面板的结算请求和数据库记录。

| 文件或目录 | 用途 |
|---|---|
| src/main/java/cn/orbit/controller | PageController 返回 MVC 模板，RunController 接收 JSON |
| src/main/java/cn/orbit/coop | RoomRelay 管理房间和消息转发，NavigatorAccessFilter 限制局域网访问 |
| src/main/java/cn/orbit/service | RunService 创建对局、校验设置、判定胜负和防止重复结算。MapRules 验证地图 |
| src/main/java/cn/orbit/mapper | MyBatis 注解 SQL，负责关卡、设置和历史的读写 |
| src/main/java/cn/orbit/model | Game 内的数据记录，区分请求、快照、成绩和历史视图 |
| src/main/resources/templates | Thymeleaf 页面模板 |
| src/main/resources/static/js | world.js 管理游戏状态，search.js 实现 A*，draw.js 绘制地图，game.js 管理按键和页面 |
| src/main/resources/schema.sql、data.sql | 表结构和初始关卡。已有数据不会在重启时被覆盖 |

继续阅读 [一天版任务与边界](docs/一日交付计划.md)、[接口约定](docs/API.md)、[请求示例](docs/接口示例.md)、[系统设计与测试](docs/系统设计与测试.md)。

## 源码开发与复测

用 IntelliJ IDEA 打开 pom.xml，选择 JDK 21，运行 cn.orbit.OrbitApplication。也可在装有 Maven 的环境中执行下列命令。首次构建需要 Maven 仓库依赖。

```shell
mvn test
mvn package
java -jar target/orbit-run.jar
```

前端逻辑测试另用 Node.js 运行，测试无需安装 npm 包。

```shell
node --test tests/world.test.js tests/assist.test.js
```

浏览器联调测试使用 Node.js、Playwright 和 Edge。可通过 PLAYWRIGHT_PATH 指定 Playwright 模块路径，EDGE_PATH 指定浏览器路径。用临时目录保存独立数据库和截图。

```shell
node tests/e2e.cjs target/orbit-run.jar
node tests/coop.cjs target/orbit-run.jar
```

修改源码后请运行 target 目录中新构建的 JAR。start.cmd 运行的是根目录的交付快照。

## 可选 MySQL 配置

默认 H2 已经可以运行。若课堂需要 MySQL，在独立空库 orbit_run 中操作。先创建 utf8mb4 数据库并给专用账户对应库的建表和读写权限。设置环境变量 ORBIT_DB_USER、ORBIT_DB_PASSWORD。自定义连接地址可设置 ORBIT_DB_URL，缺省地址指向 127.0.0.1 的 3306 端口。

```shell
java -jar orbit-run.jar --spring.profiles.active=mysql
```

此配置使用相同的初始化 SQL，独立于 H2 存档，本次交付未连接真实 MySQL 验证。
