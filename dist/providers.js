import { examVocabulary } from './data/exam-vocabulary.js';
// Curated Chinese → English vocabulary for narrative reading. Multi-character
// entries reduce accidental substitutions inside unrelated Chinese words.
export const dictionary = [
 ['图书馆','library','收藏和借阅书籍的地方'],['咖啡馆','café','供应咖啡和饮品的小店'],['好朋友','close friend','关系亲近的朋友'],
 ['月光','moonlight','月亮照来的光'],['阳光','sunlight','太阳照来的光'],['星星','star','夜空中的发光天体'],['森林','forest','大片树木生长的地方'],
 ['城市','city','人口集中的城镇'],['故事','story','讲述的一段经历'],['秘密','secret','暂时不让别人知道的事情'],['冒险','adventure','带着未知与挑战的经历'],
 ['世界','world','我们生活的天地'],['窗户','window','墙上通风采光的开口'],['微笑','smile','轻轻露出的笑容'],['声音','sound','耳朵能听见的声响'],
 ['房间','room','屋内独立的空间'],['花园','garden','种植花草的地方'],['时间','time','事情发生和持续的尺度'],['梦想','dream','心中想实现的愿望'],
 ['朋友','friend','互相关心的伙伴'],['夜晚','night','天黑后的时段'],['早晨','morning','一天开始不久的时段'],['天空','sky','头顶展开的天穹'],
 ['雨水','rainwater','从云中落下的水'],['大海','sea','宽广的咸水水域'],['小船','boat','在水面行驶的小型船只'],['道路','road','供人或车辆通行的路'],
 ['书包','schoolbag','上学时装书的包'],['书本','book','装订成册的文字读物'],['书架','bookshelf','摆放书籍的架子'],['书店','bookshop','出售书籍的商店'],
 ['家人','family','与自己有亲属关系的人'],['家乡','hometown','自己成长或来自的地方'],['家门','front door','住宅的入口'],['家园','homeland','共同生活和眷恋的地方'],
 ['灯光','lamplight','灯发出的光'],['目光','gaze','看向某处的视线'],['光芒','radiance','向外散发的明亮光辉'],['梦境','dream','睡梦中经历的景象'],
 ['微风','breeze','轻轻吹来的风'],['大风','strong wind','力量较强的风'],['树木','trees','有木质树干的植物'],['树叶','leaves','树枝上生长的叶片'],
 ['树枝','branch','从树干分出的枝条'],['小猫','kitten','年幼的猫'],['小狗','puppy','年幼的狗'],['房门','door','房间的出入口'],
 ['清晨','early morning','太阳刚升起前后的时段'],['黄昏','dusk','天将黑时的暮色'],['午夜','midnight','夜里十二点前后'],['傍晚','evening','日落前后的时段'],
 ['太阳','sun','给地球带来光和热的恒星'],['月亮','moon','夜空中可见的地球卫星'],['云朵','cloud','天空中漂浮的水滴或冰晶团'],['彩虹','rainbow','雨后有时出现的彩色弧线'],
 ['山谷','valley','群山之间较低的地带'],['山峰','peak','山的最高部分'],['河流','river','沿河道流动的水'],['湖泊','lake','陆地上的大片积水'],
 ['海岸','coast','陆地与海洋相接的地带'],['沙滩','beach','岸边铺着沙子的地带'],['草地','grassland','长满青草的地面'],['花朵','flower','植物开放的花'],
 ['石头','stone','坚硬的天然矿物块'],['泥土','soil','地表供植物生长的土壤'],['脚步','footsteps','走路时迈步或发出的声音'],['影子','shadow','物体遮住光线形成的暗影'],
 ['小镇','town','规模不大的城镇'],['村庄','village','乡村中人们聚居的地方'],['街道','street','城镇中两旁有建筑的道路'],['桥梁','bridge','跨越河流或道路的通道'],
 ['车站','station','车辆停靠和乘客上下车的地方'],['火车','train','沿铁轨行驶的车辆'],['马车','carriage','由马拉着行驶的车'],['城堡','castle','带有防御设施的大型建筑'],
 ['宫殿','palace','君主等居住的大型建筑'],['屋顶','roof','建筑最上方遮风雨的部分'],['楼梯','stairs','连接不同楼层的阶梯'],['走廊','corridor','连接房间的长通道'],
 ['桌子','table','放置物品或用餐的家具'],['椅子','chair','供人坐下的家具'],['蜡烛','candle','点燃后照明的蜡制品'],['镜子','mirror','能映出影像的物品'],
 ['钥匙','key','打开锁具的工具'],['信封','envelope','装信件的纸袋'],['信件','letter','写给他人的书面消息'],['地图','map','表示地理位置的图'],
 ['背包','backpack','背在身上携带物品的包'],['行李','luggage','旅行时携带的物品'],['面包','bread','用面粉烘烤的食物'],['牛奶','milk','常见的乳制饮品'],
 ['咖啡','coffee','由咖啡豆制成的饮品'],['苹果','apple','一种常见的圆形水果'],['晚餐','dinner','晚上吃的一餐'],['早餐','breakfast','一天开始时吃的一餐'],
 ['少年','young person','年纪较轻的人'],['女孩','girl','年轻的女性'],['男孩','boy','年轻的男性'],['老人','elderly person','年纪较大的人'],
 ['旅人','traveler','正在旅行的人'],['客人','guest','前来拜访的人'],['邻居','neighbor','住在附近的人'],['伙伴','companion','一起活动或同行的人'],
 ['勇气','courage','面对困难时行动的力量'],['希望','hope','对未来好结果的期待'],['回忆','memory','想起过去的经历'],['约定','promise','彼此商定的承诺'],
 ['礼物','gift','赠送给他人的物品'],['惊喜','surprise','意料之外带来的欣喜'],['危险','danger','可能造成伤害的情况'],['奇迹','miracle','令人惊叹的非凡事件'],
 ['旅程','journey','从出发到到达的经历'],['方向','direction','前进或面向的方位'],['远方','distance','离这里很远的地方'],['入口','entrance','进入某处的位置'],
 ['出口','exit','离开某处的位置'],['答案','answer','对问题的回应'],['问题','question','需要回答或解决的事情'],['名字','name','称呼人或事物的用词'],
 ['笑容','smile','面部显露出的笑意'],['眼睛','eyes','用来看东西的器官'],['眼泪','tears','从眼睛流出的泪水'],['心跳','heartbeat','心脏有节律的跳动'],
 ['拥抱','hug','用双臂抱住对方的动作'],['歌声','singing','唱歌时发出的声音'],['音乐','music','有节奏和旋律的声音'],['安静','quiet','没有明显喧闹声的状态'],
 ['温暖','warm','让人感到舒适的暖意'],['寒冷','cold','温度很低的状态'],['快乐','happy','心里愉快的状态'],['孤独','lonely','缺少陪伴时的感受']
].map(([source,target,meaning])=>({source,target,meaning}));
export const localProvider={id:'local-zh-en',name:'内置词典 · 中文 → 英语',sourceLanguage:'zh',targetLanguage:'en',async getDictionary(){return dictionary}};
export const providers=new Map([[localProvider.id,localProvider]]);
// Extension contract: registerProvider({ id, name, sourceLanguage, targetLanguage, async getDictionary() => [{source,target,meaning}] }).
export function registerProvider(provider){if(!provider?.id||typeof provider.getDictionary!=='function')throw new TypeError('Invalid dictionary provider');providers.set(provider.id,provider)}


const seedBySource = new Map(dictionary.map(entry => [entry.source, entry]));
const examEntries = examVocabulary.map(([source, target, mask, pinyin, alternatives]) => {
  const seed = seedBySource.get(source);
  return { mask, entry: { source, target, pinyin, wholeWord: true,
    meaning: seed?.meaning ?? (alternatives.length ? '其他词典释义：' + alternatives.join('；') : source)
  }};
});
const allEntries = new Map([...examEntries.map(({entry}) => [entry.source, entry]), ...seedBySource]);

export const vocabularyRanges = [
  { id: localProvider.id, name: '故事基础', label: 'STARTER', description: '保留原版内置词，适合轻松读故事。', entries: dictionary },
  { id: 'cet4', name: '大学英语四级', label: 'CET-4', description: '先练四级相关的常见名词。', bit: 1 },
  { id: 'cet6', name: '大学英语六级', label: 'CET-6', description: '面向六级的名词练习，部分词与四级重叠。', bit: 2 },
  { id: 'ielts', name: '雅思', label: 'IELTS', description: '用故事遇见雅思相关词汇。', bit: 4 },
  { id: 'toefl', name: '托福', label: 'TOEFL', description: '用故事遇见托福相关词汇。', bit: 8 },
];
for (const range of vocabularyRanges) {
  range.entries ??= examEntries.filter(({mask}) => mask & range.bit).map(({entry}) => entry);
  range.wordCount = new Set(range.entries.map(entry => entry.target)).size;
  if (range.bit) registerProvider({ id: range.id, name: range.name, sourceLanguage: 'zh',
    targetLanguage: 'en', async getDictionary() { return range.entries; } });
}
export const normalizeRange = id =>
  vocabularyRanges.some(range => range.id === id) ? id : localProvider.id;
export const getRange = id => vocabularyRanges.find(range => range.id === normalizeRange(id));
export const getEntry = source => allEntries.get(source);
