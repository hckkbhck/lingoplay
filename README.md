# LingoPlay · 故事混合阅读

在本站目录运行 `node server.mjs`，打开 http://127.0.0.1:4173 。零依赖，可用 PORT 环境变量调整端口。

首页可以粘贴中文故事，或导入 TXT、EPUB、Markdown、HTML、DOCX 文件直接阅读。支持最多 30 本书，每个文件最大 32 MB，粘贴文本上限为 100,000 字符。点击英文词可查看原词、收藏或标记掌握，也可以随时切换原文。

阅读器按章节和段落分页。EPUB 依据 spine 顺序读取正文，支持 EPUB 3 导航目录和 EPUB 2 NCX 的章节锚点。纯文本识别中英文章节标题，Markdown、HTML 和 DOCX 也会利用标题建目录。没有可识别标题时按正文分页。仅提取文字，支持未加密的书籍。TXT 可读取 UTF-8、带 BOM 的 UTF-16，以及常见简体中文 GBK 编码。

导入时建立目录并在 IndexedDB 分页缓存原文。混合阅读优先处理当前页，空闲时逐页预读后面四页。切换词汇范围、替换强度或标记掌握后会按新设置重算。翻页和跳章自动保存页码，旧书库与收藏仍可使用。存储空间不足时会提示仅供本次阅读。清理站点数据会删除本机缓存。

分区：`dist/providers.js` 管理词典与 `registerProvider` 接口；`engine.js` 纯函数最长词优先、一次扫描替换；`store.js` 数据校验及持久化；`app.js` 界面；样式独立。未来词典提供方实现 `{id,name,sourceLanguage,targetLanguage,async getDictionary()}`，注册后自动出现在词典选项中。词条格式 `{source,target,meaning}`。

`dist/` 是静态站点发布目录；`server.mjs` 为只监听127.0.0.1的本地预览。`.openai/hosting.json` 由主 agent 管理。

## 词汇范围

导航栏、导入页和阅读页都可以进入「词汇范围」。故事基础保留原内置词库；四级、六级、雅思、托福使用社区词典筛选后的参考词汇（偏常用名词，并非官方全量词表）。范围选定后即时生效并保存在本机，原文、收藏、已掌握词、替换强度都不受切换影响。同一英文词可属于多个标签。所有词汇范围都使用中文分词边界匹配完整词汇。浏览器缺少分词支持时展示原文。

词汇无需联网加载。来源、许可、版本和处理规则见 [派生词库说明](dist/data/vocabulary-sources.txt)。站点依然不做上下文翻译。重建数据需 Python 3，在项目根目录用 `python scripts/build-vocabulary.py ECDICT_CSV CC_CEDICT_TXT`（输入版本及校验值见说明）。运行测试：`npm test`。如需使用 4174 端口，PowerShell 运行 `$env:PORT=4174; npm start`。
