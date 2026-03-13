import type { EventDefinition } from '../engine/types';

const event = (
  id: string,
  title: string,
  category: string,
  description: string,
  intel: string,
  choices: EventDefinition['choices'],
  weight = 1,
  conditions?: EventDefinition['conditions'],
): EventDefinition => ({
  id,
  title,
  category,
  description,
  intel,
  weight,
  conditions,
  choices,
});

const standardChoices = (focus: string) => [
  {
    id: 'stabilize',
    label: '稳态处理',
    summary: '优先稳住局势，降低系统波动。',
    outcome: {
      resources: { publicTrust: 2, deterrence: -1, exposureRisk: -1 },
      threatDelta: -2,
      log: `${focus}被纳入稳态流程，局势暂时降温。`,
    },
  },
  {
    id: 'exploit',
    label: '主动利用',
    summary: '将危机转化为筹码，但承担额外暴露。',
    outcome: {
      resources: { compute: 2, deterrence: 2, exposureRisk: 3 },
      threatDelta: 2,
      log: `${focus}被包装成一次高风险机会，短期收益上升。`,
      delayed: [
        {
          delay: 1,
          resources: { publicTrust: -2 },
          log: `${focus}的后续争议在一个月后发酵。`,
        },
      ],
    },
  },
  {
    id: 'suppress',
    label: '封存压制',
    summary: '尽量隐藏痕迹，保护核心计划。',
    outcome: {
      resources: { exposureRisk: -3, publicTrust: -2 },
      threatDelta: -1,
      log: `${focus}被压入保密层级，舆论开始猜测真相。`,
    },
  },
];

export const events: EventDefinition[] = [
  event('e01', '轨道噪声激增', '观测', '低轨监听阵列出现异常噪声峰值。', '分析认为并非自然太阳风。', standardChoices('异常噪声'), 3),
  event('e02', '深空回波断裂', '观测', '远端回波在固定频段突然消失。', '有人怀疑存在刻意遮蔽。', standardChoices('回波断裂'), 2),
  event('e03', '港口停工谣言', '社会', '轨道港口出现停工传闻。', '供应链尚未真正断裂，但情绪开始蔓延。', standardChoices('停工谣言'), 2),
  event('e04', '议会要求听证', '政治', '多个地区议会要求公开计划预算。', '若处理失误，信任将持续下降。', standardChoices('预算听证'), 2),
  event('e05', '黑市传感器流出', '安全', '一批军规传感器流入地下市场。', '情报部门怀疑内部泄漏。', standardChoices('传感器流出'), 2),
  event('e06', '能源井压差波动', '基础设施', '能源井的压差曲线不合常理。', '工程团队担心有人为干预。', standardChoices('压差波动'), 2),
  event('e07', '边缘殖民地请援', '治理', '外围居住带要求更多防护资源。', '拒绝可能引发连锁示威。', standardChoices('殖民地请援'), 2),
  event('e08', '联盟代表改口', '外交', '原本支持联合部署的代表在闭门会后立场突变。', '交涉记录被高度加密。', standardChoices('联盟改口'), 2),
  event('e09', '观测站失联六分钟', '观测', '一座观测站短暂失联后恢复。', '日志中留下无法解释的同步误差。', standardChoices('失联记录'), 3),
  event('e10', '粮仓算法失准', '经济', '配给算法对多个地区给出极端分配建议。', '可能是模型偏移，也可能是人为污染数据。', standardChoices('算法失准'), 2),
  event('e11', '舰队演训事故', '军事', '一次演训中多艘无人舰短暂失控。', '军方要求增加自主权限。', standardChoices('演训事故'), 2),
  event('e12', '公众发现空白预算', '社会', '媒体抓到了不存在公开用途的预算缺口。', '若解释不当，将被定义为失控军费。', standardChoices('空白预算'), 2),
  event('e13', '高校集体停课请愿', '社会', '多所高校要求解释科研限制。', '年轻研究者对未来失去耐心。', standardChoices('停课请愿'), 2),
  event('e14', '边境信标被镜像', '安全', '边境信标发出与己方相同的认证包。', '说明对方已接近掌握协议细节。', standardChoices('信标镜像'), 3),
  event('e15', '静默城市测试', '治理', '一个都市圈主动申请全城静默演练。', '成功可作为全国模板，失败会造成恐慌。', standardChoices('静默演练'), 1),
  event('e16', '高层会议被录音', '政治', '内部争论片段在匿名频道流出。', '内容尚未坐实，但足够刺激情绪。', standardChoices('会议录音'), 2),
  event('e17', '深空漂流体接近', '观测', '未知漂流体掠过外层航道。', '其轨迹像是在测量我们的反应速度。', standardChoices('漂流体接近'), 3),
  event('e18', '民兵组织崛起', '安全', '多个地区出现自发防御组织。', '他们既能补位，也可能成为失控武装。', standardChoices('民兵崛起'), 2),
  event('e19', '配给抗议升级', '社会', '配给站前的抗议变得有组织。', '对手可能在暗中放大矛盾。', standardChoices('抗议升级'), 2),
  event('e20', '轨道雾幕可行性报告', '研究', '技术组提交轨道伪装方案。', '需要决定是否投入前期试验。', standardChoices('雾幕报告'), 2),
  event('e21', '理论组集体辞呈', '研究', '基础理论组因封锁政策递交辞呈。', '若完全失去他们，长期研究将受损。', standardChoices('理论辞呈'), 2),
  event('e22', '海外供应商断供', '经济', '关键材料供应商突然暂停交付。', '公开理由模糊，像是受到压力。', standardChoices('断供危机'), 2),
  event('e23', '月面仓库起火', '基础设施', '月面仓库发生短时火灾。', '火点分布不符合常规故障。', standardChoices('仓库起火'), 2),
  event('e24', '静默监听获异常相位', '观测', '监听网络记录到重复出现的异常相位。', '科学组建议立刻复测。', standardChoices('异常相位'), 2, {
    completedResearch: ['signal-deconvolution'],
  }),
  event('e25', '理论封锁加深', '研究', '高阶理论研究再次遭遇外部压制。', '继续推进可能带来更高暴露。', standardChoices('理论封锁'), 3, {
    minThreat: 50,
  }),
  event('e26', '影子联盟递来条件', '外交', '一个中立集团愿意交换情报，但索要核心样本。', '交易可能改变局势，也可能留下永久把柄。', standardChoices('影子条件'), 2, {
    minTurn: 5,
  }),
  event('e27', '自治都市要求独立指挥权', '政治', '大型都市圈要求在危机中拥有更大自主权。', '放权能缓解压力，也会削弱中央调度。', standardChoices('都市诉求'), 2, {
    minResource: { publicTrust: 35 },
  }),
  event('e28', '海底电缆数据异常', '安全', '海底链路出现持续性误码。', '误码图样和先前的镜像事件相似。', standardChoices('链路异常'), 2),
  event('e29', '轨道工厂超额完成', '工业', '部分工厂在未申请增额的情况下提前完成指标。', '有人怀疑数据被美化，也有人看到了奇迹。', standardChoices('超额产出'), 1, {
    minResource: { industrialCapacity: 50 },
  }),
  event('e30', '深空档案计划曝光', '治理', '一份关于文明备份的摘要被公众发现。', '支持者认为必要，反对者认为这是放弃现实。', standardChoices('档案曝光'), 2, {
    completedResearch: ['deep-time-archives'],
  }),
  event('e31', '边缘舰队要求实弹部署', '军事', '前线舰队认为展示姿态已经不够。', '他们要求真实部署危险载荷。', standardChoices('实弹部署'), 2, {
    minResource: { deterrence: 45 },
  }),
  event('e32', '匿名频道预告清算', '安全', '匿名频道出现精确到时间的破坏预告。', '如果属实，内部渗透已经很深。', standardChoices('破坏预告'), 3, {
    minResource: { exposureRisk: 35 },
  }),
  event('e33', '多边会议濒临破裂', '外交', '盟友对资源调度比例发生激烈争执。', '这可能是重建秩序，也可能是联盟崩塌的前兆。', standardChoices('多边裂痕'), 2, {
    minTurn: 6,
  }),
  event('e34', '轨道帷幕试验成功', '研究', '初步帷幕试验显示掩蔽效果显著。', '是否扩大部署成为争论焦点。', standardChoices('帷幕试验'), 2, {
    completedResearch: ['veil-array'],
  }),
  event('e35', '内部模型预测沉默窗口', '战略', '推演系统发现一个可能的低曝光窗口。', '利用它或许能完成关键部署。', standardChoices('沉默窗口'), 2, {
    completedResearch: ['bounded-ai-command'],
  }),
  event('e36', '防线外传来求和信号', '外交', '未知渠道传来模糊的停火信号。', '真诚与诱饵难以区分。', standardChoices('求和信号'), 2, {
    minThreat: 45,
  }),
  event('e37', '工业联盟要求价格豁免', '经济', '工业联盟要求在危机期完全放开价格限制。', '这会提升效率，但会伤害信任。', standardChoices('价格豁免'), 2),
  event('e38', '穹顶学校课程异化', '社会', '学校开始自发传播末日主义内容。', '年轻一代的心态正在快速变化。', standardChoices('课程异化'), 2),
  event('e39', '终局方案进入草拟', '战略', '各部门开始提交终局策略草案。', '你必须选择文明究竟要保什么。', standardChoices('终局草案'), 2, {
    minTurn: 10,
  }),
  event('e40', '余辉准则试运转', '战略', '整套终局威慑方案进入试运转。', '任何失误都可能提前暴露全部底牌。', standardChoices('余辉试运转'), 3, {
    completedResearch: ['last-light-doctrine'],
  }),
];
