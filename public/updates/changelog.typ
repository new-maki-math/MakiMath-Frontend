= v1.4.0-beta
Kayson 2026-12-25 15:51

== 功能改进

- 首页由「我的书架」改为 Today，可查看最近阅读、图书推荐和日程。已保存的图书仍可在「本地图书」中打开（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/eaee970c5fa0ffea271d544eb19a23a5e57af738", "eaee970")）。
- 讲义和题目册会自动保存阅读进度。在 Today 或图书详情页点击「继续阅读」，即可回到上次读到的位置（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/eaee970c5fa0ffea271d544eb19a23a5e57af738", "eaee970")）。
- 新增今日、近 7 天和累计阅读时长统计，支持在日历中按天查看。阅读记录保存在当前浏览器，可随用户数据一起导出和恢复（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/eaee970c5fa0ffea271d544eb19a23a5e57af738", "eaee970")）。
- AI Lab 向所有访客开放。可以配置自己的 API Key，也可以将 Key 加密保存在当前浏览器，下次访问时用 6 位 PIN 解锁（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/565f8895fb06726c5545800e8bab737ee2a2c154", "565f889")）。
- AI Lab 支持在收起对话列表后查看当前对话标题和新建对话。消息定位标记移到聊天区右侧，知识点和题目卡片的 AI 入口也更醒目（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/565f8895fb06726c5545800e8bab737ee2a2c154", "565f889")）。
- 图书工作台增加图书、章节和小节的分层导航，知识库与题库工作台的侧栏支持收起（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/7a12d9a59c6e440e9c210908cc70fda1338b6887", "7a12d9a")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/9b9f327d13e288eba6ce4ec35c0f5b37f92d0ef3", "9b9f327")）。
- 讲义支持 `mm-diagram` 绘图块，可在网页中显示线段、箭头、虚线和数学标注。已有的静态投影图也能直接渲染（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/f4b0945e97d1520d89b8001edb26d99c24bd8972", "f4b0945")）。

== 问题修复

- 调整讲义阅读页的滚动区域和目录抽屉，章节与小节标题统一左对齐（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/b8765622797c85bd868309e84e8151f42aae156f", "b876562")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/f3ac4efe0b40385a241d6ba7731e6f4989cee8f8", "f3ac4ef")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/7664c3ae0978e73ab14006f0eefb45bd0d13adab", "7664c3a")）。
- 修复手机端「仅桌面端」标签换行的问题（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/3fcfa38778cf9416bface92b0effabc9eb9c305e", "3fcfa38")）。
- 分开显示资源中心 PDF 的文件名和预览窗口标题（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/856734142819c5192cdfdba6520f856a09efffdd", "8567341")）。

= v1.3.3-beta
Kayson 2026-11-28 10:14

== 功能改进

- 界面支持简体中文、繁体中文、日语和英语，可跟随系统语言（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/9f29e1096c718cecc0289fce5f35d55039b69fc0", "9f29e10")）。
- AI Lab 开始灰度测试，支持模型配置、会话管理、图片和内容引用（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/146c99306688371272f804e068ac1e7331f84fa9", "146c993")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/e5041590274d9cefb1beecc988f8841302c2f576", "e504159")）。
- 编辑器支持 LaTeX 与 Typst 公式实时互转，并调整了编辑区排版（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/26ee75cac6aac722857e3863dafa92e6532ad913", "26ee75c")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/8950652308841bbd39ebc8686cace1acbada9c9b", "8950652")）。
- 讲义动画新增页码选择，可直接跳到任意一页（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/155352bafba0f863772153e0aae8d9691ffa2437", "155352b")）。
- 四季主题新增插画横幅和面板式布局，切换页面时先呈现目标页，再加载内容（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/ce640de5da36b87ce160e680cd1506d9eceabf43", "ce640de")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/3b32e904ac1eda77f94ee1fb2f51451914bdb307", "3b32e90")）。
- 精简移动端顶栏，调整导航抽屉并加入数据管理入口（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/792081b2b4ab51231a2744366f1094ca9d451dd6", "792081b")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/18aa4de90ee66821a8ff0282a37430bca590d337", "18aa4de")）。
- 书架页脚新增备案和开源入口，构建时间可点击查看部署记录（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/e57f008045912d2a332f96d1f85e1addd1d00a4e", "e57f008")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/cd186a31876af099960ec80e857c53a193c59211", "cd186a3")）。
- 移除书架上引导去「图书推荐」添加讲义的提示（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/6b0b5d0b762c277c8e28a30d7d6d9769a1d8b763", "6b0b5d0")）。

== 问题修复

- 调整桌面顶部搜索的遮罩层级，让搜索框和结果显示在遮罩上方（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/200d63a7aee91172bc4a18d63aad698ea8d9d8b6", "200d63a")）。
- 恢复移动端原生页面滚动，并修复 Safari 上的视口和遮罩问题（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/540482a23fedbb49a7bb6ecc6c3627c01dbbc9d8", "540482a")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/675835f9e17544a5fe23c7bc4e1920cd539b4087", "675835f")）。
- 修复进入子页面后侧栏丢失选中状态的问题（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/a9cf1b10f3e42f733b50ddf7f6c68c2b2e8fd4bb", "a9cf1b1")）。
- 修复题目选项公式被裁切、编辑器右键菜单未跟随主题的问题（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/789d118912a2f93f918efcbb05f7e70b78c9de1b", "789d118")、#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/da76c115ca750df405bc5bd032abd6b5ab1fd727", "da76c11")）。
- 修复备份恢复范围，只恢复备份中实际存在且受支持的数据库（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/45c64e5227ea750a183508ea8c01a014d0f56d9d", "45c64e5")）。
- 审计日志改用服务端分页，修复历史记录翻页问题（#link("https://github.com/new-maki-math/MakiMath-Frontend/commit/0810ea73369d9c166dfa708a69de64d749baf5b9", "0810ea7")）。

= v1.3.2-beta
Kayson 2026-11-11 02:45

- *平台变得多彩啦！* 新增春、夏、秋、冬四套主题，挑一个喜欢的季节，给学习换个心情。
- 我的书架有了新的层板、叠放图书和台历。书架上还挂了一张一言便签，偶尔停下来看看文学和哲学里的句子吧。
- 题目册现在有了自己的详情页，本地和在线题目册都可以查看目录、版本和封面，在线题目册也支持审核。
- 在题库查看题目时，可以直接切换同一个文件里的上一题和下一题，不用反复关闭窗口。
- 打开小节时，讲义和引用的知识点、题目会一起准备好再展示，阅读时少一些等待和闪动。
- 重新整理了左侧导航，也调整了下拉框、按钮和图书封面等界面细节。
- 修复了 Typst 表格底线和内容框图标的显示问题，并清理了一些不再使用的示例代码。

= v1.3.1-beta
Kayson 2026-11-10 22:28

- 讲义和题目册的小节支持分步动画，可在图书工作台导入共用基础包和小节动画资源。
- 动画播放器支持上一步、下一步，导入时会检查动画代码和资源引用，并支持通过 CDN 加载字体。
- 新增统一的本地资源缓存，复用讲义封面、小节内容、动画资源和 PDF 预览，减少重复加载。
- 开放题目册阅读，优化讲义详情页的移动端封面、简介和操作按钮排版。
- 本地讲义支持在编辑封面时替换或删除封面，并可从详情页删除讲义。
- 讲义目录结构图改用二维画布，统一界面的加载动画。

= v1.3.0-beta
Kayson 2026-11-08 14:41

- 新增题库与题库工作台，支持按分类浏览、管理题目，并在讲义中引用题目。
- 题目引用卡片支持星级难度，以及展开查看考点、解答、结论和易错点。
- 新增资源中心，支持浏览多级目录、预览和下载 PDF；管理员可以上传、整理和管理资源。
- 优化资源中心的手机端布局、排序和文件操作，大文件会提示下载后查看。
- 书架与图书工作台适配新的图书模型，优化本地和在线讲义的管理与阅读。
- 支持导出、导入和清理浏览器中的本地数据。
- 恢复讲义阅读页的浮动目录；打印时分批加载内容，并在发现问题时提示处理。
- 重新绘制界面图标，优化导航栏、弹窗动画、加载和空状态的显示。

= v1.2.0-beta
Kayson 2026-11-01 02:27

- 讲义详情支持打印本地和在线讲义，可选择小节、章节或整本讲义，以及浅色或深色主题。
- 打印内容增加封面、章节页和小节分页，支持隐藏自动添加的小节标题。
- 打印封面随机展示数学图形，正文页增加淡色水印，优化表格和内容框的分页显示。
- 优化知识库知识点窗口的展开动画。
- 整理前端模块和编辑状态处理，统一部署脚本。

= v1.1.1-beta
Kayson 2026-10-30 22:31

- 知识库地图改用二维画布渲染，优化缩放、拖动和知识点窗口动画。
- 讲义封面加载后平滑显示，修复知识库加载遮罩的居中问题。
- 优化移动端缩放体验，修复讲义目录图快速切换时可能显示旧数据的问题。
- 整理前端组件与旧代码，精简编辑器加载的语言资源。

= v1.1.0-beta
Kayson 2026-10-29 14:15

- 创意工坊与我的书架更新封面展示，支持查看讲义的草稿和历史版本。
- 讲义工作台支持为不同版本设置封面，未登录时也能管理本地讲义。
- 优化知识库筛选、搜索和移动端操作，让地图有更多显示空间。
- 编辑器跟随深浅主题切换，优化阅读页表格和标签显示。
- 修复课程名称与工作台列表不同步、阅读面包屑标识重复等问题。

= v1.0.0
Kayson 2026-10-29 01:47

- *原本知识库的讲义上架到了创意工坊！*
- 重构知识库，支持分类、搜索、JSON 导入与掌握情况展示。
- 完善在线与本地讲义工作台，支持章节、小节和版本管理。
- 提交审核生成只读快照，完善发布、归档、恢复及管理员删除流程。
- 支持整本讲义 JSON 导入导出，统一在线与本地格式。
- 重构 Typst 渲染器，适配内容框、标签、题目、选项和填空宏。
- 增加知识点引用、搜索填充、引用代码复制及掌握标记。
- 优化阅读布局、工作台侧栏与弹窗，修复渲染和编辑状态问题。
- 实在编不下去了...大改版就对了！
