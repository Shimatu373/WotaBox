# WotaBox FX v24

WotaBox 是给 WOTA 艺打师用的练习工具箱。可以用节拍器练习、对照两段视频拆动作，也可以从技库选技，在舞台时间轴上编排多人动作和步伐。

[视频对比](#视频对比)　|　[合集选集](#合集选集)　|　[离线技图鉴](#离线技图鉴)　|　[内音测速](#用后台音乐测试-bpm)　|　[本地运行](#本地运行)　|　[构建安卓应用](#android-调试版)

**版本说明**　[本仓库的 `fx-v16` 分支](https://github.com/Mitsubanya/WotaBox/tree/fx-v16) 提供 FX v24 源码。此前的 v19 已通过 [PR #1](https://github.com/Shimatu373/WotaBox/pull/1) 合入上游。[原版说明](https://github.com/Shimatu373/WotaBox/blob/ff7a943948f49d1614a191432fbc320e07504851/README.md) 里的在线站点和安装包由上游维护。

## v24 视频导入

安卓版已移除「下载器解析」和第三方应用跳转。**「选取下载结果」现在由 WotaBox 独立提供**，无需安装其他应用。

打开「练习 → 视频对比」，在 A 或 B 栏点「链接」。

| 手头的素材 | 操作 |
| --- | --- |
| 公开视频或合集链接 | 粘贴链接或分享文字，点「解析导入」。遇到合集，先[选集](#合集选集)再导入。 |
| 手机里已下载的视频 | 直接点「选取下载结果」，在系统文件选择器里选视频。链接栏可以留空。 |
| 合集中某一集导入失败 | 点报错旁的「选取下载结果」，手动选取对应视频。校验通过后保留该栏的集号和上下集导航。 |

取消选择或文件校验失败时，原视频和对齐位置都会保留。

## 从 v19 到 v24

| 功能 | 变化 |
| --- | --- |
| 视频导入 | 安卓版可粘贴分享链接，从合集里分别选片放入 A、B 栏。导入前检查视频轨道与画面，失败时保留原片。 |
| 同步播放 | 安卓导入的视频和本地文件共用混音输出。单栏保持原音量，双栏各用一半增益。小幅失步时微调 B 栏速度，减少反复跳转造成的断音。 |
| 页面切换 | 技图鉴只渲染可见区域及附近词条，搜索仍覆盖全部 1,048 条。全局搜索和编排选技按需加载，同一栏目切换子页时复用导航。 |

## 开始练习

- **首页**可以直接输入 30 到 400 之间的 BPM，最多保留三位小数。橙色播放键启动节拍器，底鼓音量和预备拍在「练习」里调节。
- **BPM 测试**支持导入音频、听取手机内音或手动点拍，结果显示两位小数。超过 200 BPM 时提示高速度风险。估计的非常规拍型占比超过 10% 时显示占比。强切分和变速段可能影响判断，可以用手动点拍复核。
- **编排**支持横竖屏切换。导入完整音频，新增打师，拖动轨道两端设置上下场时间。长按动作或步伐拖入轨道，选中后拖动边缘裁切。双指放大可细调，播放时人形上方显示当前事件和技的剩余拍点。
- **技库**保留技图鉴、收藏夹和个人技池。编排草稿与主轨音频单独保存在本机，清除应用数据或卸载前请留意。

## 视频对比

1. 在「练习 → 视频对比」中，把示范视频放入 A 栏，自己的练习录像放入 B 栏。可选择本地文件，也可点「链接」粘贴网址或分享文字。仅处理自己拥有或获准使用的视频。
2. 打开「分别微调」，把两段视频各自拖到同一个动作起点，例如光棒第一次举过头顶的那一帧。面对面练习时可以左右镜像。
3. 点「同步播放」。联动时间轴会保留两段视频的起点差。暂停后可逐帧对照，或降低速度反复看细节。

带有 `?t=75` 或 `#t=1m15s` 的链接会从指定位置开始。播放时以 A 栏为基准，缓冲和定位期间暂停校正。持续大幅失步时才重新定位 B 栏。网页版跨域直链保留浏览器原生音频输出。

- 安卓版点「解析导入」先在应用内读取公开视频。除 B 站 BV 号、分 P 和短链接外，可尝试抖音、快手、小红书、微博、TikTok、YouTube、Instagram、X、Facebook 和 Vimeo 作品链接。其他网页可通过公开的视频标签、Open Graph 或 VideoObject 提供视频地址。能否导入取决于页面是否给出可直接播放的单文件地址。
- 解析过程不执行远端脚本，不使用登录凭据。登录限制、分离的音视频、直播、加密流或站点页面变动都可能导致失败。此时可以用「本地」或「选取下载结果」导入设备中的视频。
- 安卓端通过链接或「选取下载结果」每次最多导入 300 MB。安卓先检查文件头、视频轨道和连续样本，所有入口还会试读画面并跳到片中验证。音频、图片、网页和无法解码的视频会被拒绝，原视频和对齐位置保留。推荐 H.264 MP4。网页端只支持可直接播放的 HTTPS 视频直链及本地文件。
- 切换栏目会取消尚未完成的导入。WotaBox 仅在本次对比中保留视频，不会删除设备上的原文件。

### 合集选集

1. 在 A 或 B 栏点「链接」，粘贴公开视频或合集的分享文字。识别到目录后只加载列表信息与封面，选中分集才读取对应视频。
2. 按名称搜索，或在「集数」中输入原站序号并跳转。链接带有 `p=3`、播放列表序号或明确视频编号时，面板会尽量定位到该集。时间参数只用于链接指定的分集。
3. 点一行右侧的橙色 A 或蓝色 B 分配分集。两栏可以用同一集，也可以各选一集。点「完成」返回，视频下方可打开选集或切换相邻分集。切换前会校验视频，取消或失败时保留原片及进度。
4. 「最近合集」在本次使用中保留最近四个目录，关闭应用后不保存。平台地址过期时请重新粘贴合集链接。

支持读取 B 站多 P、视频内的合集、个人空间合集和系列，以及 YouTube 播放列表首批公开条目。也可读取包含标准 ItemList 视频数据的公开页面，及部分 Instagram 和 X 混合媒体帖。已知的图片、纯音频及不可用条目会跳过，纯图文无法导入。每个目录最多显示 500 个视频。遇到后续分页无法读取时会提示目录不完整，可粘贴分集链接或选取已保存的分集。

## 离线技图鉴

在「技库 → 技图鉴」搜索原名、译名、别名或技连出处。「含技连」显示附有时间标注的技，「仅分段」只显示有视频分段记录但未找到独立词条的技。这些技同样可以收藏、标记熟练度和加入编排。点开技名即可查看出处和时间，只有访问外部链接才需要联网。

本版移除了 v18 的联网刷新和验证窗口。图鉴内置 1,048 条记录，其中 626 个独立词条、413 条仅分段记录、5 条关联技及 4 条原有补录。合并同页异名时保留同一收藏夹里较高的学习进度。旧下载记录仅在迁移收藏时用于匹配技名或标题。

数据核对范围包括[技分类](https://wotagei.huijiwiki.com/wiki/分类:技)、[技连](https://wotagei.huijiwiki.com/wiki/分类:技连)和[多人技连](https://wotagei.huijiwiki.com/wiki/分类:多人技连)。13 个解析页可读取分段表。白狐的《解体新書》及らて、はら、かえで的《My Favorite Skills》仅补入能从单技资料交叉确认的分段。部分期数的表格仍为空。仅有时间记录的技不推断难度、作者或八拍数。

## 用后台音乐测试 BPM

1. 在 Android 10 或更高版本的手机上，先用其他应用播放歌曲。最好选一个鼓点清楚的段落。
2. 打开「练习 → BPM 测试 → 手机内音」，点「开始听取」，按系统提示允许录音和共享。若系统要求选择应用，请选择正在播放音乐的应用。
3. 有声音后自动采样 20 秒。听满 8 秒即可点「立即分析」。结果可直接送到节拍器，拍型占比仅反映采样片段。
4. 点「取消」、切换测试方式、离开 BPM 页面或停止系统共享都能结束采集。若一直收不到内音，约 7 秒后自动结束。

Android 的[播放音频捕获](https://developer.android.com/media/platform/av-capture)需要录音权限和每次单独的共享授权。应用只接收其他应用允许共享的媒体、游戏和未标注类型的播放音频，排除自身的声音。不会启动麦克风、抓取屏幕画面或将音频写到文件。多个应用同时发声时可能混在一起。音乐应用禁止内录、设备策略限制或不同用户空间都可能导致静音，此时可改用文件或点拍。网页版和较旧的 Android 设备保留文件与点拍两种模式。

## 本地运行

使用 Node.js 22.12 或更新的受支持版本，在项目根目录执行以下命令。

```sh
git clone --branch fx-v16 https://github.com/Mitsubanya/WotaBox.git
cd WotaBox
npm ci
npm run dev
```

运行测试并构建网页，静态文件会生成到 `dist/`。

```sh
npm test
npm run test:fx
npm run build
npm run preview
```

如需验证移动端布局、旋转、缩放和吸附，可在构建后运行以下测试。脚本使用本地生成的节拍样本。内音测试用模拟的原生接口输入 PCM 数据。系统授权、跨应用采集和振动手感需要在 Android 设备上确认。

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/fx/ui-check.py dist
# 视频测试用 FFmpeg 生成本地无声样片和纯音频样本。安卓文件选择和在线导入使用模拟接口。
python tests/fx/video-links-check.py dist
python tests/fx/video-mix-check.py dist
python tests/fx/navigation-bench.py dist
python tests/fx/wiki-offline-check.py dist
python tests/fx/playback-check.py dist
python tests/fx/snap-check.py dist
python tests/fx/rotation-check.py dist
```

双视频测试需要 ffmpeg，使用合成测试音检查混音、时间差与暂停。切页基准统计点击至同步布局结束的耗时，不能代替真机帧率测试。

Android 的 `VideoCatalogTest`、`VideoPagesTest` 和 `VideoSourceTest` 使用离线模拟页面及文件样本，不访问真实作品。平台的实际可用性和系统文件选择器要在设备上另行确认。

## Android 调试版

安装 JDK 21 和 Android SDK 36，配置好 SDK 路径后在项目根目录运行。

```sh
npm run build
npx cap sync android
cd android
./gradlew testDebugUnitTest assembleDebug
```

Windows 下最后一步使用 `.\gradlew.bat testDebugUnitTest assembleDebug`。调试包输出到 `android/app/build/outputs/apk/debug/app-debug.apk`。

调试版使用 `com.shimatu.wotaui1.debug`，可与 FX 正式版独立安装，数据互相隔离。正式构建沿用 FX v16 的应用 ID `com.shimatu.wotaui1`。本版版本号为 `0.11.0-fx.24`，版本代码为 `40`。覆盖安装还需使用相同签名。仓库不包含签名密钥。

## 源码与致谢

| 路径 | 内容 |
| --- | --- |
| [src/components](src/components) 和 [src/composables](src/composables) | Vue 面板、共享播放状态与练习工具 |
| [src/fx](src/fx) | 导航、底鼓、音频律动、节拍分析与舞台时间轴 |
| [src/fx/wb-video](src/fx/wb-video) 和 [VideoComparePanel.vue](src/components/VideoComparePanel.vue) | 视频校验、选集、混音与时间轴同步 |
| [WotaVideo.java](android/app/src/main/java/com/shimatu/wotabox/WotaVideo.java) 和 [VideoCatalog.java](android/app/src/main/java/com/shimatu/wotabox/VideoCatalog.java) | Android 视频导入和合集解析 |
| [src/data/wiki/entries.js](src/data/wiki/entries.js) | 离线补录的技名、别名、解析出处和视频时间 |
| [public/wb-live](public/wb-live) | 开场光棒模型、绘制逻辑、报幕与音效 |
| [public/wb-type](public/wb-type) | 字标与字体，附带得意黑、Tomorrow 和 Noto Sans CJK JP 的 OFL 许可文本 |
| [WotaPlayback.java](android/app/src/main/java/com/shimatu/wotabox/WotaPlayback.java) 和 [PlaybackCaptureService.java](android/app/src/main/java/com/shimatu/wotabox/PlaybackCaptureService.java) | Android 内音授权、前台服务和音频采样 |
| [WotaSnap.java](android/app/src/main/java/com/shimatu/wotabox/WotaSnap.java) | Android 轨道吸附时的触觉反馈 |
| [tests/fx](tests/fx) | 编排、节拍与浏览器交互测试 |

感谢 Shimatu373 开发[原版 WotaBox](https://github.com/Shimatu373/WotaBox)。FX 由 Mitsubanya 基于 [0.11.0](https://github.com/Shimatu373/WotaBox/tree/ff7a943948f49d1614a191432fbc320e07504851) 继续开发。技名、译名、作成者、参考视频和要点等资料沿用上游整理的[中文 WOTA 艺 wiki](https://wotagei.huijiwiki.com/)数据。系列包含基于名称的归类，具体信息请以原词条为准。
