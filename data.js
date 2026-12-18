/* 棱镜 MBTI · v2 题库与基础类型文案
 * 5 维（EI / SN / TF / JP / AT）、22 个 facet、70 题：
 *   - 66 道计分题：每个 facet 3 题，其中恰好 1 道反向题（reversed: true）
 *   - 4 道一致性配对题：consistencyPair 1 / 2，不设 facet、不计入任何维度
 * 每页 5 题，共 14 页；同一 facet 的 3 题分散在不同页，配对题不相邻。
 * 作答为 5 级量表（1 非常不同意 … 5 非常同意），计分规则见 app.js 与 docs/methodology.md。
 */

const DIMENSIONS = [
  { key: 'EI', title: '能量方向', left: 'E', right: 'I', leftName: '外向', rightName: '内向', leftHint: '在人群与交流里充电', rightHint: '在独处与沉淀里充电' },
  { key: 'SN', title: '信息获取', left: 'S', right: 'N', leftName: '实感', rightName: '直觉', leftHint: '相信具体的事实与经验', rightHint: '留意可能性与言外之意' },
  { key: 'TF', title: '决策方式', left: 'T', right: 'F', leftName: '思考', rightName: '情感', leftHint: '先看逻辑和结果是否成立', rightHint: '先看人的感受与关系' },
  { key: 'JP', title: '生活方式', left: 'J', right: 'P', leftName: '判断', rightName: '感知', leftHint: '喜欢清楚的结构与收尾', rightHint: '喜欢开放的空间与弹性' },
  { key: 'AT', title: '心态韧性', left: 'A', right: 'T', leftName: '坚定', rightName: '敏感', leftHint: '面对压力更稳，相信自己的判断', rightHint: '对情绪与评价更敏锐，容易反复思量' }
];

const FACETS = [
  { id: 'social_initiative', dim: 'EI', name: '社交主动', pole: 'E' },
  { id: 'expressiveness', dim: 'EI', name: '表达互动', pole: 'E' },
  { id: 'solitude_need', dim: 'EI', name: '独处充电', pole: 'I' },
  { id: 'stimulation_seek', dim: 'EI', name: '新鲜刺激', pole: 'E' },
  { id: 'social_battery', dim: 'EI', name: '人群续航', pole: 'E' },
  { id: 'concrete_practical', dim: 'SN', name: '具体务实', pole: 'S' },
  { id: 'imagination', dim: 'SN', name: '想象联想', pole: 'N' },
  { id: 'abstract_thinking', dim: 'SN', name: '抽象思考', pole: 'N' },
  { id: 'experience_reliance', dim: 'SN', name: '经验依赖', pole: 'S' },
  { id: 'possibility_focus', dim: 'SN', name: '可能性关注', pole: 'N' },
  { id: 'logic_analysis', dim: 'TF', name: '逻辑分析', pole: 'T' },
  { id: 'fairness_principles', dim: 'TF', name: '原则公正', pole: 'T' },
  { id: 'empathy_care', dim: 'TF', name: '共情关怀', pole: 'F' },
  { id: 'values_alignment', dim: 'TF', name: '价值取向', pole: 'F' },
  { id: 'conflict_directness', dim: 'TF', name: '直接坦率', pole: 'T' },
  { id: 'planning', dim: 'JP', name: '计划性', pole: 'J' },
  { id: 'orderliness', dim: 'JP', name: '条理性', pole: 'J' },
  { id: 'closure_need', dim: 'JP', name: '确定需求', pole: 'J' },
  { id: 'flexibility', dim: 'JP', name: '灵活性', pole: 'P' },
  { id: 'spontaneity', dim: 'JP', name: '临场应变', pole: 'P' },
  { id: 'confidence_resilience', dim: 'AT', name: '自信抗压', pole: 'A' },
  { id: 'emotional_sensitivity', dim: 'AT', name: '情绪敏感', pole: 'T' }
];

const QUESTIONS = [
  { id: 'q1', text: '我常常拖到最后一刻才开始安排。', facet: 'planning', reversed: true },
  { id: 'q2', text: '为了不伤和气，我通常会把自己的反对意见咽回去。', facet: 'conflict_directness', reversed: true },
  { id: 'q3', text: '面对不确定的局面，我相信自己能应付得来。', facet: 'confidence_resilience', reversed: false },
  { id: 'q4', text: '我喜欢提前把周末的安排定下来。', consistencyPair: 1, reversed: false },
  { id: 'q5', text: '做什么事我都希望提前安排得明明白白。', facet: 'spontaneity', reversed: true },
  { id: 'q6', text: '处理事情时，我会先确认标准是否统一、是否公平。', facet: 'fairness_principles', reversed: false },
  { id: 'q7', text: '做重要的事之前，我会先列好计划再动手。', facet: 'planning', reversed: false },
  { id: 'q8', text: '做决定时，感受和直觉往往比逻辑分析更能说服我。', facet: 'logic_analysis', reversed: true },
  { id: 'q9', text: '我更关注事情现在是什么样，而不是它可能变成什么样。', facet: 'possibility_focus', reversed: true },
  { id: 'q10', text: '计划有变时，我能很快调整，不会太介意。', facet: 'flexibility', reversed: false },
  { id: 'q11', text: '我喜欢尝试没去过的地方、没做过的事。', facet: 'stimulation_seek', reversed: false },
  { id: 'q12', text: '我容易被“还有别的可能”这种想法吸引。', facet: 'possibility_focus', reversed: false },
  { id: 'q13', text: '解决问题时，我更相信具体可行的办法。', facet: 'concrete_practical', reversed: false },
  { id: 'q14', text: '我很少去想那些还没发生的事。', facet: 'imagination', reversed: true },
  { id: 'q15', text: '面对别人的烦恼，我常常先想怎么解决，而不是先安慰。', facet: 'empathy_care', reversed: true },
  { id: 'q16', text: '比起理论，我更愿意聊眼前具体的事情。', facet: 'abstract_thinking', reversed: true },
  { id: 'q17', text: '只要结果划算，事情是否合乎我的价值观并不重要。', facet: 'values_alignment', reversed: true },
  { id: 'q18', text: '在陌生的场合，我愿意主动开口认识新朋友。', consistencyPair: 2, reversed: false },
  { id: 'q19', text: '我很少因为小事而产生明显的情绪波动。', facet: 'emotional_sensitivity', reversed: true },
  { id: 'q20', text: '聊天时，我的表情和肢体语言比较丰富。', facet: 'expressiveness', reversed: false },
  { id: 'q21', text: '我习惯追问事情背后的原理和规律。', facet: 'abstract_thinking', reversed: false },
  { id: 'q22', text: '做选择时，我很在意它是否符合我内心看重的价值。', facet: 'values_alignment', reversed: false },
  { id: 'q23', text: '在聚会里，我常常是那个先发起话题的人。', facet: 'social_initiative', reversed: false },
  { id: 'q24', text: '事情没有定论时，我会觉得不太安心。', facet: 'closure_need', reversed: false },
  { id: 'q25', text: '我常常忽略眼前的细节，只关注脑子里的大方向。', facet: 'concrete_practical', reversed: true },
  { id: 'q26', text: '我的物品和文件一般都放在固定的位置。', facet: 'orderliness', reversed: false },
  { id: 'q27', text: '只要出发点是好意，偶尔通融一下规则也无妨。', facet: 'fairness_principles', reversed: true },
  { id: 'q28', text: '比起热闹新鲜的安排，我更偏爱熟悉安稳的节奏。', facet: 'stimulation_seek', reversed: true },
  { id: 'q29', text: '我会留意身边人状态的变化，并主动关心。', facet: 'empathy_care', reversed: false },
  { id: 'q30', text: '我很少在别人面前表露自己的情绪。', facet: 'expressiveness', reversed: true },
  { id: 'q31', text: '我能长期忍受事情悬而未决的状态。', facet: 'closure_need', reversed: true },
  { id: 'q32', text: '我喜欢把要做的事整理成清单。', facet: 'orderliness', reversed: false },
  { id: 'q33', text: '遇到分歧时，我会先分析双方的逻辑是否站得住脚。', facet: 'logic_analysis', reversed: false },
  { id: 'q34', text: '别人的一句评价，可能会让我反复琢磨很久。', facet: 'emotional_sensitivity', reversed: false },
  { id: 'q35', text: '社交活动结束回家后，我通常还有余力做点自己的事。', facet: 'social_battery', reversed: false },
  { id: 'q36', text: '我对自己的情绪变化非常敏感。', facet: 'emotional_sensitivity', reversed: false },
  { id: 'q37', text: '忙完一天后，我需要一段独处的时间来恢复精力。', facet: 'solitude_need', reversed: false },
  { id: 'q38', text: '讨论一件事时，我常会想到它未来可能带来的变化。', facet: 'possibility_focus', reversed: false },
  { id: 'q39', text: '看到平常的东西，我常会联想到别的用途或故事。', facet: 'imagination', reversed: false },
  { id: 'q40', text: '我不太喜欢临时改变已经定好的安排。', facet: 'flexibility', reversed: true },
  { id: 'q41', text: '我觉得把问题当面说清楚，比绕弯子更有效。', facet: 'conflict_directness', reversed: false },
  { id: 'q42', text: '生活里有点变化和新鲜感，会让我更有精神。', facet: 'stimulation_seek', reversed: false },
  { id: 'q43', text: '我习惯把复杂问题拆开，逐条分析利弊。', facet: 'logic_analysis', reversed: false },
  { id: 'q44', text: '我的桌面或房间常常比较杂乱。', facet: 'orderliness', reversed: true },
  { id: 'q45', text: '我习惯提前想好接下来几步怎么走。', facet: 'planning', reversed: false },
  { id: 'q46', text: '我更愿意到了周末当天再看情况决定做什么。', consistencyPair: 1, reversed: true },
  { id: 'q47', text: '需要和陌生人打交道时，我更愿意等对方先开口。', facet: 'social_initiative', reversed: true },
  { id: 'q48', text: '人多的场合待久了，我会想找个安静的角落待一会儿。', facet: 'solitude_need', reversed: false },
  { id: 'q49', text: '和很多人相处一段时间后，我很快就觉得累，想赶紧离开。', facet: 'social_battery', reversed: true },
  { id: 'q50', text: '突然空出一段时间，我会很享受随性安排。', facet: 'spontaneity', reversed: false },
  { id: 'q51', text: '我经常在脑海里设想各种画面和情节。', facet: 'imagination', reversed: false },
  { id: 'q52', text: '有想法时，我习惯马上说出来和大家讨论。', facet: 'expressiveness', reversed: false },
  { id: 'q53', text: '我常凭当下的感觉决定接下来做什么。', facet: 'spontaneity', reversed: false },
  { id: 'q54', text: '我希望能尽快给一件事一个明确的结论。', facet: 'closure_need', reversed: false },
  { id: 'q55', text: '连续参加几场社交活动，我依然觉得有精力。', facet: 'social_battery', reversed: false },
  { id: 'q56', text: '我享受讨论抽象的概念和理论。', facet: 'abstract_thinking', reversed: false },
  { id: 'q57', text: '只要有人陪着，我就能一直保持状态，不太需要独处。', facet: 'solitude_need', reversed: true },
  { id: 'q58', text: '遇到类似的问题，我通常会参考以前成功过的做法。', facet: 'experience_reliance', reversed: false },
  { id: 'q59', text: '遇到突发情况，我往往能顺势换一种做法。', facet: 'flexibility', reversed: false },
  { id: 'q60', text: '意见不同时，我会直接说出自己的看法。', facet: 'conflict_directness', reversed: false },
  { id: 'q61', text: '相比过来人的经验，我更相信尚未被验证的新想法。', facet: 'experience_reliance', reversed: true },
  { id: 'q62', text: '别人情绪不好时，我很容易感同身受。', facet: 'empathy_care', reversed: false },
  { id: 'q63', text: '学一样新东西，我喜欢先看实际的操作步骤。', facet: 'concrete_practical', reversed: false },
  { id: 'q64', text: '遇到挫折后，我通常能比较快地恢复状态。', facet: 'confidence_resilience', reversed: false },
  { id: 'q65', text: '我认为规则一旦定下，就应该对所有人一视同仁。', facet: 'fairness_principles', reversed: false },
  { id: 'q66', text: '做判断时，我更依赖过去亲身验证过的经验。', facet: 'experience_reliance', reversed: false },
  { id: 'q67', text: '一次失败会让我很长时间怀疑自己。', facet: 'confidence_resilience', reversed: true },
  { id: 'q68', text: '在陌生的场合，我通常会保持安静，等别人先开口。', consistencyPair: 2, reversed: true },
  { id: 'q69', text: '到了一个新环境，我通常会主动和身边的人打招呼。', facet: 'social_initiative', reversed: false },
  { id: 'q70', text: '我更看重一件事对自己的意义，而不只是利益。', facet: 'values_alignment', reversed: false }
];

const MBTI_TYPES = {
  ISTJ: {
    name: '物流师',
    nickname: '秩序的守夜人',
    desc: '你相信可靠比惊艳更重要。面对任务，你会先弄清规则与标准，再一步一步把细节做对；答应过的事，你几乎不会忘记。你的稳定让身边的人安心，也让混乱的局面有了可以依靠的骨架。你不太喜欢临时更改计划，对空泛的口号保持警惕。亲密关系里，你用行动而不是言语表达在意。你不需要热闹来证明自己，长期的可靠就是你的名片。需要留意的是，过度坚持既定做法会让你错过更好的可能；偶尔允许意外发生，把“必须正确”放松一点，你会活得更轻。'
  },
  ISFJ: {
    name: '守卫者',
    nickname: '温柔的记事本',
    desc: '你对他人的需要异常敏感，常在没有被要求时就默默补位。你记得朋友的忌口、家人的日程，也记得谁最近情绪不太好。你重视承诺与归属，愿意为在乎的人付出大量耐心。冲突会让你不安，所以你倾向于先照顾气氛，再表达自己。这份体贴是你的天赋，但也容易让你把委屈攒在心里。你常常先看见别人的辛苦，再看见自己的疲惫；这并不是理所当然，你的付出值得被认真回应。学会说“我也需要”，并不会让你变得自私；真正稳固的关系，容得下你的需求。'
  },
  INFJ: {
    name: '提倡者',
    nickname: '深海里的灯',
    desc: '你习惯透过表面看动机，对人和事有一种近乎直觉的洞察。你渴望有意义的生活，愿意为相信的价值长期投入。你温和，却不软弱；在原则问题上，你有惊人的坚定。你需要独处来整理内心，也需要少数几段足够深的关系。你对虚伪和敷衍格外敏感，因此宁缺毋滥。被你真正放进心里的人不多，但你会记得他们很久。你的难点在于理想与现实之间的落差——当你试图一次照亮所有人，容易把自己耗尽。先照顾好自己的灯，再去照别人。'
  },
  INTJ: {
    name: '建筑师',
    nickname: '远方的棋手',
    desc: '你习惯先在脑中搭好整张地图，再决定第一步落在哪里。你独立、克制，对低效和含糊的容忍度不高。你不太在意合群，更在意判断是否成立、系统是否自洽。你能在复杂信息里迅速抓住主线，并愿意为长期目标忍受短期的不适。你并不冷漠，只是把热情放在长期的建设里；真正懂你的人，会看见你沉默背后的投入。你的挑战是：人不是变量，关系也不总能被优化。把结论说慢一点，把感受听完整一点，你的远见会更容易被理解。'
  },
  ISTP: {
    name: '鉴赏家',
    nickname: '冷静的修理工',
    desc: '你相信手感胜过说明书。遇到问题，你倾向于先拆开看看，而不是先开会讨论。你适应力强，危机里反而冷静，能在有限条件下找到最直接的解法。你不喜欢被管束，也不爱解释自己；自由对你来说不是口号，是呼吸的方式。你表达感情克制，但行动很诚实。你相信实际问题要用实际办法解决，不喜欢把简单的事说复杂。这份务实让你在关键时刻格外可靠。需要小心的是，回避冲突可能被误解为不在乎；偶尔把想法说出口，会让关系少走很多弯路。'
  },
  ISFP: {
    name: '探险家',
    nickname: '此刻的画家',
    desc: '你活在具体的感受里：光线、气味、一段旋律，都比宏大的道理更能打动你。你温和、不争，却有清晰的审美与底线。你不喜欢被贴标签，也不愿为了合群改变自己。你擅长用手和眼去创造，常常在不经意间给周围带来美。你对善意和恶意都很敏感，却不常争辩；你更愿意用作品、行动和陪伴，慢慢表达自己的立场。你的难点是长期规划——当选择太多，你容易停在原地。凭本能给一个小小的截止日期，让感受落地成作品。'
  },
  INFP: {
    name: '调停者',
    nickname: '纸上的理想国',
    desc: '你心里有一套关于“应该怎样”的图景，并愿意为它保留柔软而固执的坚持。你共情力强，能从一句话里听出很多层意思；你也需要大量独处，来消化这些感受。你写下的东西往往比说出口的更诚实。你不擅长竞争，却愿意为在乎的人变得勇敢。你容易把别人的情绪背在自己身上，也因此更懂得温柔。请记得，你的敏感不是负担，而是一种稀有的能力。你的挑战是把理想变成可执行的步骤：不必一次完成整个故事，先写下第一段就好。'
  },
  INTP: {
    name: '逻辑学家',
    nickname: '概念的漫游者',
    desc: '你享受把问题想透的过程，甚至胜过得到答案。你对世界的运行机制好奇，喜欢质疑默认前提，常常在别人停下思考的地方继续往前。你独立、随性，对形式化的规则兴趣不大。你的脑内世界丰富，但把想法交付出去对你并不容易。你不轻易接受“向来如此”，也不轻易否定一个有趣的可能。和你聊天的人，常会被你带到没想到的地方。你容易同时开很多扇门，却迟迟不走进任何一间。给自己设一个“足够好”的标准，让思考有一个可以落地的出口。'
  },
  ESTP: {
    name: '企业家',
    nickname: '街头的行动派',
    desc: '你相信机会出现在行动里。你反应快，敢试，能在现场迅速读懂气氛并作出判断。你享受真实的挑战和即时的反馈，不喜欢冗长的准备和反复的假设。你大方、直接，常是人群里把气氛点燃的那个人。你的风险在于耐心不足：当新鲜感过去，你容易转向下一个目标。你在现场学得最快，也愿意为朋友两肋插刀。比起纸上的完美方案，你更相信一次真实的尝试。给自己留一点复盘的时间，你的直觉会更准。学会把一件事做到底，你的爆发力才会变成真正的成果。'
  },
  ESFP: {
    name: '表演者',
    nickname: '全场的发光体',
    desc: '你往往能读懂气氛，也愿意把快乐分给身边的人。你注重当下的体验，喜欢热闹、美感和真实的连接。你不太记仇，情绪来得快也去得快。你愿意尝试，常凭直觉抓住让人开心的机会。你在的地方很少冷场，也常第一个注意到谁被晾在一边。你对生活的热情不是浅薄，而是一种把人拉回此刻的能力。你的挑战在于长期承诺与延迟满足：当此刻太有趣，未来的计划容易被搁置。给自己留一点安静的时间，你会发现快乐之外，还有更稳的力量。'
  },
  ENFP: {
    name: '竞选者',
    nickname: '永远的下一个可能',
    desc: '你对人和世界保持旺盛的好奇，常常同时被好几件事点亮。你热情、共情，擅长看见别人身上还没被发现的部分。你需要自由与新鲜感，也渴望一段真正理解你的关系。你的想法很多，开始得很快，收尾却需要额外的力气。你容易对人产生真诚的兴趣，也容易在失望后重新燃起希望。这份弹性很珍贵。把想法写下来、找一个人一起推进，会让你的热情走得更远。你的挑战不是缺少热情，而是把热情聚焦。选一个此刻最重要的方向，允许自己暂时错过其他可能。'
  },
  ENTP: {
    name: '辩论家',
    nickname: '规则的拆解者',
    desc: '你享受思想碰撞的火花，喜欢从反方向提出问题，看看结论还站不站得住。你反应快、点子多，能在讨论中迅速重组信息，找到别人没注意到的角度。你不怕争论，因为对你来说，观点是可以被测试的工具。你并不是为了赢而争论，只是受不了未经检验的理所当然。和你相处的人会被你逗笑，也会被你逼着重新思考。你的弱点在于耐心与执行：当问题想明白了，兴趣也容易转向别处。把聪明用在收尾上，你会比大多数人走得更远。'
  },
  ESTJ: {
    name: '总经理',
    nickname: '秩序的推进者',
    desc: '你相信事情应该被清楚地组织起来。你目标明确，执行力强，擅长把混乱拆成任务、责任和时间表。你重视效率与承诺，也愿意为团队承担压力。你说话直接，不喜欢拐弯抹角，因此常被信赖，也偶尔被误解为强硬。你不怕承担责任，也不习惯把问题留到明天。你希望身边的人可靠，也同样要求自己。偶尔停下来听听过程里的情绪，不会削弱你的效率。你的挑战是听见不同的节奏：不是所有人都用你的方式靠近目标。把标准说清楚，也给人留出空间，你的领导力会更完整。'
  },
  ESFJ: {
    name: '执政官',
    nickname: '人群的黏合剂',
    desc: '你在意关系的温度，也擅长让一个群体顺畅地运转。你记得每个人的需要，愿意主动照顾、协调和提醒。你重视传统与归属，希望自己的付出被看见、被回应。你善于营造安全感，是朋友遇到事时最先想到的人。你愿意为一场聚会忙前忙后，也愿意在朋友低谷时守在旁边。你的照顾不是控制，而是你表达爱的方式。记得把同样的耐心留一点给自己。你的难点是过度在意评价：当别人不高兴，你会先怀疑自己。练习把“别人怎么想”和“我是谁”分开，你会更自在。'
  },
  ENFJ: {
    name: '主人公',
    nickname: '点亮他人的引路人',
    desc: '你对他人的潜力有天然的敏感，并愿意花力气把它激发出来。你善于表达、协调，能让一群不同的人朝同一个方向走。你重视意义与连接，常把集体的情绪扛在自己肩上。你温暖，却也需要被回应；长期付出而得不到反馈，会让你悄悄耗尽。你擅长看见别人还没说出口的梦想，并认真对待它。你的一句话，可能让人记很多年。别把所有人的期待都当成自己的责任。你的功课是设立边界：帮助别人之前，先确认自己还有余量。你不需要成为所有人的答案。'
  },
  ENTJ: {
    name: '指挥官',
    nickname: '目标的掌舵者',
    desc: '你看得见终点，也愿意为抵达它承担决定。你擅长整合资源、建立秩序，把模糊的愿景拆成清晰的路径。你自信、直接，对拖延和含糊缺乏耐心。你享受挑战，也习惯在压力下推进事情。你不害怕做不受欢迎的决定，也愿意为结果负责。你的雄心通常不是为自己，而是想让事情真正发生。找到能和你并肩的人，比一个人冲得更快更重要。你的力量容易变成压迫感：当你走得太快，同行的人可能跟不上，也不敢开口。放慢一点去确认方向，你的果断会赢得更多真正的追随。'
  }
};

const TYPE_ORDER = [
  'ISTJ', 'ISFJ', 'INFJ', 'INTJ',
  'ISTP', 'ISFP', 'INFP', 'INTP',
  'ESTP', 'ESFP', 'ENFP', 'ENTP',
  'ESTJ', 'ESFJ', 'ENFJ', 'ENTJ'
];
