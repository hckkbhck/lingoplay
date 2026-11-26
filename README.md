# LingoPlay · 故事混合阅读

在本站目录运行 `node server.mjs`，打开 http://127.0.0.1:4173 。零依赖，可用 PORT 环境变量调整端口。

核心流程：粘贴中文小说或导入 TXT → 内置中文/英语词典局部替换 → 调节密度、原文对照 → 点击词汇看释义、收藏或掌握 → 书库/学习记录本机保存。提供示例文本。最多 100,000 字符/篇、400KB TXT、30篇书库。

边界：不是 AI 翻译，词典仅覆盖少量基本词，无法理解上下文、词性或调整语法；未匹配内容保持原文。全部处理在浏览器中，无账号、云同步、联网模型。清理浏览器数据会移除进度。当前阅读位置不保存，原文和已读状态保存。

分区：`dist/providers.js` 管理词典与 `registerProvider` 接口；`engine.js` 纯函数最长词优先、一次扫描替换；`store.js` 数据校验及持久化；`app.js` 界面；样式独立。未来词典提供方实现 `{id,name,sourceLanguage,targetLanguage,async getDictionary()}`，注册后自动出现在词典选项中。词条格式 `{source,target,meaning}`。

`dist/` 是静态站点发布目录；`server.mjs` 为只监听127.0.0.1的本地预览。`.openai/hosting.json` 由主 agent 管理。

## 词汇范围

导航栏、导入页和阅读页都可以进入「词汇范围」。故事基础保留原内置词库；四级、六级、雅思、托福使用社区词典筛选后的参考词汇（偏常用名词，并非官方全量词表）。范围选定后即时生效并保存在本机，原文、收藏、已掌握词、替换强度都不受切换影响。同一英文词可属于多个标签。现代浏览器通过中文分词边界避免在其他词的中间替换考试词；不支持分词时，新词范围保守地不替换，原版词库不受影响。

词汇无需联网加载。来源、许可、版本和处理规则见 [派生词库说明](dist/data/vocabulary-sources.txt)。站点依然不做上下文翻译。重建数据需 Python 3，在项目根目录用 `python scripts/build-vocabulary.py ECDICT_CSV CC_CEDICT_TXT`（输入版本及校验值见说明）。运行测试：`npm test`。如需使用 4174 端口，PowerShell 运行 `$env:PORT=4174; npm start`。
