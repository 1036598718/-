(() => {
  const HB = window.HB;

  /* ==========================================================================
     12 大药理章节 · 药物机制全景图（矢量 SVG · Morandi 色盲友好 · 深浅色自适应）
     所有 drug.id 严格对应 content/drugs/ch01..ch12.json
     ========================================================================== */
  const CHAPTER_MECH_MAPS = {
    ch01: {
      title: '传出神经与血管活性药 · 受体作用全景图',
      subtitle: '按 α₁ / β₁ / β₂ / M 受体亲和力选择升压、强心或提升心率',
      flow: ['休克 / 低心排 / 心动过缓', '受体靶点精准匹配', '血管收缩 / 正性肌力 / 解阻滞'],
      lanes: [
        {
          title: 'α₁ 收缩血管（升压为主）',
          site: '外周小动脉 / 静脉平滑肌',
          tone: 'blue',
          mechanism: '激动 α₁ 受体 → IP₃/DAG ↑ → 血管收缩、SVR ↑、MAP ↑',
          drugs: [
            { id: 'norepinephrine', label: '去甲肾上腺素', tag: '脓毒首选' },
            { id: 'metaraminol', label: '间羟胺', tag: '外周过渡' },
          ],
          pearl: '脓毒性休克一线首选去甲肾；外周静脉短时过渡优先间羟胺，严防外渗坏死。',
        },
        {
          title: 'α + β 复合激动（急救强心升压）',
          site: '心肌 β₁ + 外周 α₁ / β₂',
          tone: 'red',
          mechanism: '全面提升收缩力、心率与外周阻力，兼具支气管舒张',
          drugs: [
            { id: 'epinephrine', label: '肾上腺素', tag: 'ACLS/过敏' },
            { id: 'dopamine', label: '多巴胺', tag: '剂量依赖' },
          ],
          pearl: '心脏骤停与过敏性休克首推肾上腺素；多巴胺易致心律失常，不再作脓毒症一线。',
        },
        {
          title: 'β₁ 选择性正性肌力（心源性低心排）',
          site: '心肌 β₁（轻度 β₂ 扩血管）',
          tone: 'amber',
          mechanism: 'cAMP ↑ → 心肌收缩力与 CO ↑，后负荷轻度下降',
          drugs: [
            { id: 'dobutamine', label: '多巴酚丁胺', tag: '低心排' },
          ],
          pearl: '适用于 SBP 尚稳但灌注不足的心源性休克；警惕低血压与快速房颤恶化。',
        },
        {
          title: 'M 胆碱受体阻断（解除迷走抑制）',
          site: '窦房结 / 房室结 / 腺体',
          tone: 'teal',
          mechanism: '竞争拮抗 ACh → 提升窦房结自律性、加速房室传导',
          drugs: [
            { id: 'atropine', label: '阿托品', tag: '缓脉/有机磷' },
          ],
          pearl: '症状性窦缓首选 1mg iv；对高度 AVB 结下阻滞及心脏移植者无效。',
        },
      ],
    },

    ch02: {
      title: '心血管系统药物 · 神经体液与血流动力学全景图',
      subtitle: '围绕 RAAS / 交感 / 钙通道 / 前后负荷 / 血脂稳斑五条核心轴协同控病',
      flow: ['高血压 / 心衰 / 冠心病', '多通路靶点干预', '降负荷 · 抗重构 · 稳斑块'],
      lanes: [
        {
          title: 'RAAS 与脑啡肽酶通路',
          site: '小动脉 / 肾小球出球端 / 心肌',
          tone: 'blue',
          mechanism: '阻断 Ang II 缩血管促重构；ARNI 同步抑制 BNP 降解',
          drugs: [
            { id: 'sacubitril_valsartan', label: '沙库巴曲缬沙坦', tag: 'ARNI' },
            { id: 'perindopril_acei', label: '培哚普利/依那普利', tag: 'ACEI' },
            { id: 'irbesartan_arb', label: '厄贝沙坦/缬沙坦', tag: 'ARB' },
          ],
          pearl: 'ACEI 切 ARNI 务必停药 ≥36h；用药 1–2 周复查血钾与血肌酐。',
        },
        {
          title: 'β 受体阻滞（控率抗重构）',
          site: '心脏 β₁ / 肾小球旁器',
          tone: 'teal',
          mechanism: '阻断交感过度激活 → HR ↓、耗氧 ↓、肾素分泌 ↓',
          drugs: [
            { id: 'metoprolol_succinate', label: '美托洛尔缓释', tag: '心衰四联' },
            { id: 'carvedilol_bisoprolol', label: '比索洛尔/卡维地洛', tag: '长效' },
            { id: 'esmolol', label: '艾司洛尔', tag: '超短效IV' },
          ],
          pearl: 'HFrEF 须干体重平稳后小量起滴；急性肺水肿、哮喘重度发作及阻滞禁用。',
        },
        {
          title: 'L 型钙通道阻滞 (CCB)',
          site: '动脉平滑肌细胞膜',
          tone: 'amber',
          mechanism: '抑制 Ca²⁺ 内流 → 舒张外周及冠脉阻力血管',
          drugs: [
            { id: 'amlodipine', label: '氨氯地平', tag: '长效口服' },
            { id: 'nifedipine_gits', label: '硝苯地平控释', tag: 'GITS' },
            { id: 'nicardipine', label: '尼卡地平', tag: '静脉泵' },
          ],
          pearl: '尼卡地平适合脑卒中/主动脉夹层/嗜铬危象精准控压；控释片禁掰碎嚼服。',
        },
        {
          title: '抗心律失常与正性肌力',
          site: '心肌动作电位 / 房室结 / Na⁺-K⁺ 泵',
          tone: 'red',
          mechanism: '胺碘酮延长动作电位(III类)；地高辛抑制泵增强肌力并减慢房室传导',
          drugs: [
            { id: 'amiodarone', label: '胺碘酮', tag: '广谱III类' },
            { id: 'digoxin', label: '地高辛', tag: '强心苷' },
          ],
          pearl: '胺碘酮警惕 QTc 延长、甲功及肺纤维化；地高辛在低钾与肾损时极易中毒。',
        },
        {
          title: '硝酸酯 · 扩血管 · 心肌代谢优化',
          site: '静脉容量血管 / 动脉平滑肌 / 线粒体',
          tone: 'teal',
          mechanism: '释放 NO 激活 cGMP 降前后负荷；曲美他嗪减少脂肪酸氧化省氧',
          drugs: [
            { id: 'nitroglycerin', label: '硝酸甘油', tag: '降前负荷' },
            { id: 'sodium_nitroprusside', label: '硝普钠', tag: '动静脉双扩' },
            { id: 'isosorbide_mononitrate', label: '单硝酸异山梨酯', tag: '缓释预防' },
            { id: 'trimetazidine', label: '曲美他嗪', tag: '代谢优化' },
          ],
          pearl: '硝酸酯禁与 PDE5i 合用防致命低血压；硝普钠长期高量谨防氰化物中毒。',
        },
        {
          title: '调脂稳斑通路',
          site: '肝 HMG-CoA 还原酶 / 小肠 NPC1L1 / PPARα',
          tone: 'blue',
          mechanism: '抑制胆固醇合成与吸收大幅降 LDL-C；贝特类激活 PPARα 降 TG',
          drugs: [
            { id: 'atorvastatin', label: '阿托伐/瑞舒伐他汀', tag: '一线基石' },
            { id: 'ezetimibe', label: '依折麦布', tag: '联合降LDL' },
            { id: 'fenofibrate', label: '非诺贝特', tag: '高TG防胰炎' },
          ],
          pearl: 'TG ≥5.6 mmol/L 优先贝特类防急性胰腺炎；监测肝酶与肌痛/CK。',
        },
      ],
    },

    ch03: {
      title: '血液与抗栓系统药物 · 凝血瀑布与纤溶全景图',
      subtitle: '覆盖血小板聚集、内/外源凝血因子 (IIa/Xa)、纤溶与造血止血逆转',
      flow: ['血管内皮损伤', '血小板黏附 → 凝血瀑布 → 纤维蛋白网', '抗板 · 抗凝 · 溶栓 / 止血'],
      lanes: [
        {
          title: '抗血小板聚集',
          site: 'COX-1 / P2Y₁₂ 受体 / PDE3',
          tone: 'red',
          mechanism: '抑制 TXA₂ 生成或阻断 ADP/P2Y₁₂ 激活，阻止血小板白色血栓形成',
          drugs: [
            { id: 'aspirin', label: '阿司匹林', tag: 'COX-1' },
            { id: 'clopidogrel', label: '氯吡格雷', tag: 'P2Y₁₂' },
            { id: 'ticagrelor', label: '替格瑞洛', tag: '强效可逆' },
            { id: 'cilostazol', label: '西洛他唑', tag: 'PAD扩管' },
          ],
          pearl: '双抗需评估消化道出血风险并合理联用 PPI（氯吡格雷避奥美拉唑）。',
        },
        {
          title: '口服抗凝（VitK 依赖 / 直接抑制）',
          site: 'II/VII/IX/X 合成 · Xa · IIa',
          tone: 'blue',
          mechanism: '华法林拮抗 VitK 环氧化物；DOAC 精准靶向抑制游离及结合态 Xa / IIa',
          drugs: [
            { id: 'warfarin', label: '华法林', tag: '监INR 2–3' },
            { id: 'rivaroxaban', label: '利伐沙班', tag: 'Xa抑制' },
            { id: 'apixaban_edoxaban', label: '阿哌沙班/艾多沙班', tag: 'Xa抑制' },
            { id: 'dabigatran', label: '达比加群酯', tag: 'IIa抑制' },
          ],
          pearl: '瓣膜机械瓣/重度二狭仅限华法林；DOAC 严格按 eGFR / CrCl 分档调量。',
        },
        {
          title: '肠外抗凝（抗凝血酶 III 激活）',
          site: 'AT-III → 主要灭活 Xa 因子',
          tone: 'teal',
          mechanism: '增强 AT-III 活性约千倍，快速阻断凝血酶生成，起效迅速',
          drugs: [
            { id: 'enoxaparin', label: '依诺肝素', tag: 'LMWH' },
          ],
          pearl: 'CrCl <30 mL/min 改 qd 或换普通肝素；监测血小板防 HIT。',
        },
        {
          title: '溶栓 · 抗纤溶 · 造血支持',
          site: '纤溶酶原 ↔ 纤溶酶 / 骨髓造血',
          tone: 'amber',
          mechanism: 'rt-PA 激活纤维蛋白结合型纤溶酶原溶栓；氨甲环酸逆向阻断止血',
          drugs: [
            { id: 'alteplase', label: '阿替普酶', tag: 'rt-PA时间窗' },
            { id: 'tranexamic_acid', label: '氨甲环酸', tag: '抗纤溶止血' },
            { id: 'iron_sucrose', label: '蔗糖铁/ESA', tag: '肾性/缺铁贫' },
          ],
          pearl: '溶栓严格卡死出血禁忌与时间窗；ESA 维持 Hb 100–115 g/L 忌过度升红。',
        },
      ],
    },

    ch04: {
      title: '内分泌与代谢系统药物 · 多腺体轴靶点全景图',
      subtitle: '血糖控制（胰岛素+九大类）· 甲状腺 · 激素 · 垂体 · 骨代谢与尿酸',
      flow: ['激素缺乏 / 过量 / 代谢失衡', '腺体轴与细胞受体干预', '稳态重建 · 器官保护'],
      lanes: [
        {
          title: '胰岛素全品系（起效曲线）',
          site: '胰岛素受体（肝/肌/脂肪）',
          tone: 'blue',
          mechanism: '促进 GLUT4 易位入胞降糖、抑酮症与脂肪分解',
          drugs: [
            { id: 'insulin_aspart', label: '门冬/赖脯', tag: '速效餐时' },
            { id: 'insulin_regular', label: '常规 RI', tag: 'DKA/静脉' },
            { id: 'insulin_nph', label: '中效 NPH', tag: '激素高糖' },
            { id: 'insulin_glargine', label: '甘精/德谷', tag: '基础长效' },
            { id: 'insulin_premix_coform', label: '德谷门冬/预混', tag: '双相' },
          ],
          pearl: 'DKA/HHS 仅用短效常规 RI 静脉泵入；警惕 K⁺ <3.3 先补钾再启胰岛素。',
        },
        {
          title: '胰岛素增敏 · 延缓吸收 · 排糖护肾',
          site: '肝 AMPK / 肾小管 SGLT2 / 刷状缘 / PPARγ',
          tone: 'teal',
          mechanism: '抑制肝糖输出、阻断葡萄糖重吸收（心肾获益）、延缓碳水吸收',
          drugs: [
            { id: 'metformin', label: '二甲双胍', tag: '一线基石' },
            { id: 'empagliflozin_sglt2i', label: '达格/恩格列净', tag: 'SGLT2i' },
            { id: 'acarbose', label: '阿卡波糖', tag: '降餐后糖' },
            { id: 'pioglitazone', label: '吡格列酮', tag: 'TZD增敏' },
          ],
          pearl: 'eGFR <30 停二甲双胍；SGLT2i 注意生殖道感染与正常血糖 DKA（术前/病假停）。',
        },
        {
          title: '肠促胰素与促泌剂',
          site: 'GLP-1/GIP 受体 · DPP-4 · 胰岛 β 细胞 K_ATP',
          tone: 'amber',
          mechanism: '葡萄糖依赖促泌并减重；磺脲/格列奈直接关 K_ATP 通道易低血糖',
          drugs: [
            { id: 'semaglutide_glp1', label: '司美格鲁肽', tag: 'GLP-1RA' },
            { id: 'tirzepatide', label: '替尔泊肽', tag: '双激动剂' },
            { id: 'linagliptin_dpp4i', label: '利格/西格列汀', tag: 'DPP-4i' },
            { id: 'glimepiride_su', label: '格列美脲/齐特', tag: '磺脲类' },
            { id: 'repaglinide', label: '瑞格列奈', tag: '餐时促泌' },
          ],
          pearl: '利格列汀不经肾排免调量；磺脲类与瑞格列奈高龄/肾损严防夜间低血糖。',
        },
        {
          title: '糖尿病神经病变（DPN）靶向支持',
          site: '髓鞘 / 氧化应激 / 多元醇通路',
          tone: 'teal',
          mechanism: '促进轴索修复、清除自由基、抑制醛糖还原酶减少山梨醇蓄积',
          drugs: [
            { id: 'mecobalamin', label: '甲钴胺', tag: '营养神经' },
            { id: 'alpha_lipoic_acid', label: 'α-硫辛酸', tag: '抗氧化' },
            { id: 'epalrestat', label: '依帕司他', tag: '醛糖还原酶' },
          ],
          pearl: '长期服用二甲双胍需排查 VitB₁₂ 缺乏；痛性 DPN 联用 ch09 普瑞巴林/度洛西汀。',
        },
        {
          title: '甲状腺轴（合成 / 释放 / 外周转换）',
          site: 'TPO 过氧化物酶 · 甲状腺球蛋白 · 外周 T₄→T₃',
          tone: 'red',
          mechanism: 'MMI/PTU 抑合成；碘剂抑释放；普萘洛尔控症并阻断 T₄→T₃ 转换',
          drugs: [
            { id: 'levothyroxine', label: '左甲状腺素', tag: '甲减替代' },
            { id: 'methimazole_atd', label: '甲巯咪唑', tag: '甲亢一线' },
            { id: 'propylthiouracil', label: '丙硫氧嘧啶', tag: '孕早/危象' },
            { id: 'propranolol', label: '普萘洛尔', tag: '控症/危象' },
            { id: 'lugol_iodine', label: '复方碘溶液', tag: '后于ATD1h' },
            { id: 'cholestyramine', label: '考来烯胺', tag: '阻肠肝循环' },
          ],
          pearl: '甲亢危象务必先给 PTU ≥1 小时再滴复方碘！ATD 发热咽痛立即查 WBC 防粒缺。',
        },
        {
          title: '糖皮质激素与下丘脑-垂体轴',
          site: '核内 GR 受体 · 肾 V₂ 受体 · 垂体 D₂ 受体',
          tone: 'blue',
          mechanism: '抗炎免疫抑制与应激替代；DDAVP 抗利尿；多巴胺激动剂抑泌乳素',
          drugs: [
            { id: 'methylprednisolone_iv', label: '甲泼尼龙 IV', tag: '冲击/抗炎' },
            { id: 'hydrocortisone_steroids', label: '氢化可的松', tag: '危象/替代' },
            { id: 'desmopressin', label: '去氨加压素', tag: '尿崩/DDAVP' },
            { id: 'cabergoline_bromocriptine', label: '卡麦角林/溴隐亭', tag: '泌乳素瘤' },
          ],
          pearl: '肾上腺危象先抽血留样再即推氢化可的松 100mg；用 DDAVP 严密防低钠。',
        },
        {
          title: '骨代谢与钙磷稳态',
          site: '破骨细胞 · 肠道/肾小管 Ca²⁺ 吸收',
          tone: 'amber',
          mechanism: '双膦酸盐抑制破骨重吸收降钙稳骨；活性 VitD 促肠钙吸收',
          drugs: [
            { id: 'zoledronic_acid', label: '唑来膦酸', tag: '静脉/高钙' },
            { id: 'alendronate', label: '阿仑膦酸钠', tag: '口服周剂' },
            { id: 'calcitriol', label: '骨化三醇', tag: '活性VitD' },
            { id: 'calcium_vitd3', label: '碳酸钙 D3', tag: '基础补充' },
          ],
          pearl: '唑来膦酸 eGFR <35 禁用；口服双膦酸盐需空腹整片直立 30 分钟防食管炎。',
        },
        {
          title: '尿酸代谢与痛风抗炎',
          site: '黄嘌呤氧化酶 · URAT1 · 炎性小体',
          tone: 'teal',
          mechanism: '抑尿酸生成或促排泄；秋水仙碱阻断中性粒微管聚合扑灭急性发作',
          drugs: [
            { id: 'febuxostat', label: '非布司他/别嘌醇', tag: '抑生成' },
            { id: 'benzbromarone', label: '苯溴马隆', tag: '促排泄' },
            { id: 'colchicine', label: '秋水仙碱', tag: '急性一线' },
          ],
          pearl: '别嘌醇用药前建议查 HLA-B*5801 防重症药疹；痛风发作期不急启或骤停降尿酸药。',
        },
      ],
    },

    ch05: {
      title: '抗菌与抗微生物药物 · 靶点与抗菌谱全景图',
      subtitle: '细胞壁 · 蛋白质合成 · 核酸 · 抗真菌 / 抗病毒四维定位',
      flow: ['病原菌 / 真菌 / 病毒', '按靶点与组织渗透选药', '覆盖目标谱 + 依肾功调量'],
      lanes: [
        {
          title: '细胞壁 · β-内酰胺类（时间依赖）',
          site: '青霉素结合蛋白 (PBP)',
          tone: 'blue',
          mechanism: '抑制肽聚糖交联致菌体裂解，酶抑制剂保护免受 ESBL 水解',
          drugs: [
            { id: 'pip_tazo', label: '哌拉西林他唑巴坦', tag: '抗假单胞' },
            { id: 'amox_clav', label: '阿莫西林克拉维酸', tag: 'CAP/软组织' },
            { id: 'cefuroxime', label: '头孢呋辛', tag: '二代' },
            { id: 'ceftriaxone', label: '头孢曲松', tag: '肝肾双排' },
            { id: 'ceftazidime', label: '头孢他啶', tag: '三代抗铜绿' },
            { id: 'cefoperazone_sulbactam', label: '头孢哌酮舒巴坦', tag: '舒普深' },
            { id: 'meropenem', label: '美罗培南', tag: '碳青霉烯' },
          ],
          pearl: '时间依赖杀菌药重在 %T>MIC（重症可延长滴注）；头孢哌酮警惕双硫仑与低凝血酶原。',
        },
        {
          title: '抗耐药 G⁺ 菌（糖肽 / 噁唑烷酮）',
          site: 'D-Ala-D-Ala 肽聚糖 / 50S 核糖体',
          tone: 'red',
          mechanism: '精准覆盖 MRSA / VRE / 耐药肠球菌等革兰阳性耐药菌',
          drugs: [
            { id: 'vancomycin', label: '万古霉素', tag: '监谷浓度/AUC' },
            { id: 'linezolid', label: '利奈唑胺', tag: '肺渗透佳' },
          ],
          pearl: '万古霉素注意肾毒性与红人综合征；利奈唑胺 >14 天紧盯血小板减少及 5-HT 综合征。',
        },
        {
          title: '核糖体 50S/30S 与核酸复制',
          site: '非典型病原 / DNA 促旋酶',
          tone: 'amber',
          mechanism: '阻断蛋白质合成或抑制细菌 DNA 解旋复制，组织穿透力强',
          drugs: [
            { id: 'azithromycin_doxy', label: '阿奇霉素/多西环素', tag: '非典型菌' },
            { id: 'levofloxacin', label: '左氧/莫西沙星', tag: '呼吸喹诺酮' },
          ],
          pearl: '喹诺酮警惕肌腱炎、QTc 延长、血糖波动与低血糖；社区 CAP 疑似非典型必覆。',
        },
        {
          title: '抗真菌与抗病毒靶点',
          site: '麦角固醇合成 / 神经氨酸酶',
          tone: 'teal',
          mechanism: '氟康唑抑 CYP 依赖羊毛固醇去甲基；奥司他韦阻断流感病毒释放',
          drugs: [
            { id: 'fluconazole', label: '氟康唑', tag: '念珠菌' },
            { id: 'oseltamivir', label: '奥司他韦/玛巴', tag: '48h内启' },
          ],
          pearl: '氟康唑强效抑制 CYP 酶并延长 QTc，eGFR ≤50 减半；抗流感越早给药获益越大。',
        },
      ],
    },

    ch06: {
      title: '利尿剂与水电解质酸碱药 · 肾单位分段全景图',
      subtitle: '从髓袢升支 → 远曲小管 → 集合管精准定位排钠、排水与调钾',
      flow: ['滤过原尿进入肾小管', '分段靶点阻断转运体', '负平衡 · 排水 · 稳钾酸碱'],
      lanes: [
        {
          title: '髓袢升支粗段（NKCC2）',
          site: '最强利尿节段（排钠 ~25%）',
          tone: 'blue',
          mechanism: '抑制 Na⁺-K⁺-2Cl⁻ 同向转运体 → 强效排钠排水降前负荷',
          drugs: [
            { id: 'furosemide', label: '呋塞米', tag: '首选/微泵' },
            { id: 'torasemide', label: '托拉塞米', tag: '长效高生物利用' },
          ],
          pearl: '监测低钾低镁低氯代碱与耳毒性；利尿抵抗可静脉微泵或联用噻嗪序贯阻断。',
        },
        {
          title: '远曲小管与集合管（NCC / MR）',
          site: '排钠 ~5% / 醛固酮靶点保钾',
          tone: 'teal',
          mechanism: '噻嗪抑 Na⁺-Cl⁻；MRA 拮抗醛固酮保钾抗纤维化（心衰与 DKD 基石）',
          drugs: [
            { id: 'hydrochlorothiazide_indapamide', label: '氢氯噻嗪/吲达帕胺', tag: '降压/联利' },
            { id: 'spironolactone_finerenone', label: '螺内酯/非奈利酮', tag: 'MRA保钾' },
          ],
          pearl: 'MRA 启动前严查血钾 <5.0 及 eGFR；噻嗪类谨防低钠、高尿酸与糖耐量异常。',
        },
        {
          title: '集合管主细胞（V₂ 受体）',
          site: '水通道蛋白 AQP2',
          tone: 'amber',
          mechanism: '选择性拮抗 ADH V₂ 受体 → 只排自由水而不排钠钾',
          drugs: [
            { id: 'tolvaptan', label: '托伐普坦', tag: '低钠/心衰' },
          ],
          pearl: '24h 血钠升幅严控 ≤8 mmol/L 防渗透性脱髓鞘；允许口渴饮水并监测肝酶。',
        },
        {
          title: '电解质纠正与酸碱缓冲',
          site: '胃肠道 K⁺ 交换 · 心肌膜电位 · 血液缓冲',
          tone: 'red',
          mechanism: '降钾树脂经肠道换出 K⁺；葡酸钙稳定心肌；碳酸氢钠纠正重度酸中毒',
          drugs: [
            { id: 'kcl_szc', label: '氯化钾/环硅酸锆钠', tag: '补钾/降钾' },
            { id: 'calcium_polystyrene', label: '聚苯乙烯磺酸钙', tag: '肠道排钾' },
            { id: 'sodium_bicarb_ca_gluconate', label: '碳酸氢钠/葡酸钙/高盐', tag: '急救纠正' },
          ],
          pearl: '高钾伴 ECG 改变第 1 步必推 10% 葡酸钙！补钾严守见尿补钾与浓度 ≤0.3% 外周红线。',
        },
      ],
    },

    ch07: {
      title: '呼吸系统药物 · 气道平滑肌与炎症全景图',
      subtitle: 'β₂ 舒张 · M₃ 阻断 · 抗炎 · 祛痰四条主线协同畅通气道',
      flow: ['支气管痉挛 / 黏膜水肿 / 痰栓', '受体舒张 + 抗炎化痰', '解除气道梗阻 · 防急性加重'],
      lanes: [
        {
          title: 'β₂ 受体激动与吸入激素',
          site: '气道平滑肌 β₂ / 核内 GR',
          tone: 'teal',
          mechanism: 'SABA 迅速升 cAMP 扩气管；ICS/LABA 协同抑气道慢性嗜酸炎症',
          drugs: [
            { id: 'salbutamol_terbutaline', label: '沙丁胺醇/特布他林', tag: 'SABA急救' },
            { id: 'budesonide_formoterol', label: '布地奈德福莫特罗', tag: 'ICS/LABA' },
          ],
          pearl: '吸入 ICS 后务必漱口防念珠菌口炎；哮喘严禁单用 LABA 而无 ICS。',
        },
        {
          title: 'M₃ 胆碱受体阻断（LAMA/SAMA）',
          site: '大气道与平滑肌毒蕈碱受体',
          tone: 'blue',
          mechanism: '阻断迷走缩支气管张力并减少黏液高分泌',
          drugs: [
            { id: 'tiotropium', label: '噻托/异丙托溴铵', tag: 'COPD基石' },
          ],
          pearl: '雾化防药液入眼诱发急性青光眼；慎用于前列腺增生排尿困难者。',
        },
        {
          title: '抗炎调节与磷酸二酯酶抑制',
          site: 'PDE / 白三烯 CysLT₁ 受体',
          tone: 'amber',
          mechanism: '茶碱松弛平滑肌并轻度兴奋呼吸中枢；孟鲁司特拮抗白三烯收缩',
          drugs: [
            { id: 'aminophylline', label: '氨茶碱/多索茶碱', tag: '窄治疗窗' },
            { id: 'montelukast', label: '孟鲁司特钠', tag: '过敏/夜间哮喘' },
          ],
          pearl: '氨茶碱严控速度防心律失常与抽搐；注意与喹诺酮、大环内酯相互作用。',
        },
        {
          title: '祛痰与黏液溶解',
          site: '痰液黏蛋白二硫键',
          tone: 'teal',
          mechanism: '断裂黏蛋白二硫键降低痰液黏稠度并抗氧化护上皮',
          drugs: [
            { id: 'acetylcysteine', label: '乙酰半胱氨酸/氨溴索', tag: '化痰排痰' },
          ],
          pearl: '雾化/口服配合翻身拍背排痰；极弱咳患者谨防痰液稀化后窒息。',
        },
      ],
    },

    ch08: {
      title: '消化系统药物 · 酸保护 / 动力 / 门脉与肝胆全景图',
      subtitle: '上消化道出血、胃轻瘫、肝硬化腹水与肝性脑病核心用药路径',
      flow: ['酸损伤 / 门脉高压 / 动力障碍 / 肝损', '多器官节点拦截', '止血 · 护膜 · 降氨抗病毒'],
      lanes: [
        {
          title: '抑酸与黏膜保护',
          site: '壁细胞 H⁺/K⁺-ATP 酶 / 胃黏膜表面',
          tone: 'blue',
          mechanism: 'PPI 不可逆闭质子泵强效抑酸；铝碳酸镁直接中和酸并结合胆盐',
          drugs: [
            { id: 'pantoprazole', label: '泮托/艾司奥美拉唑', tag: 'PPI首选' },
            { id: 'hydrotalcite', label: '铝碳酸镁', tag: '护膜中和' },
          ],
          pearl: '上消化道大出血 PPI 首剂 80mg iv + 8mg/h 持续泵入；与氯吡格雷联用优选泮托拉唑。',
        },
        {
          title: '止吐与促胃肠动力',
          site: 'CTZ 5-HT₃ / D₂ / 肌间神经丛 5-HT₄',
          tone: 'teal',
          mechanism: '阻断呕吐化学感受区受体止吐；5-HT₄ 激动促进胃排空与蠕动',
          drugs: [
            { id: 'metoclopramide_ondansetron', label: '昂丹司琼/甲氧氯普胺', tag: '止吐' },
            { id: 'mosapride', label: '莫沙必利', tag: '胃轻瘫' },
          ],
          pearl: '机械性肠梗阻禁促动力；昂丹司琼警惕 QTc 延长，胃复安防锥体外系反应。',
        },
        {
          title: '降门脉压与内脏止血',
          site: '内脏小动脉 V₁ / 生长抑素受体',
          tone: 'red',
          mechanism: '收缩内脏血管减少门静脉血流，迅速降低曲张静脉破裂出血压力',
          drugs: [
            { id: 'terlipressin_somatostatin', label: '特利加压素/生长抑素', tag: '曲张出血' },
          ],
          pearl: '冠心病/外周缺血者慎用特利加压素；肝肾综合征常配合白蛋白扩容。',
        },
        {
          title: '降血氨 · 利胆 · 抗乙肝病毒',
          site: '结肠 pH / 胆汁酸池 / HBV 逆转录酶',
          tone: 'amber',
          mechanism: '乳果糖酸化肠腔离子阱排 NH₃；UDCA 改善淤胆；NA 强效抑 HBV DNA',
          drugs: [
            { id: 'lactulose', label: '乳果糖', tag: '目标2–3次便' },
            { id: 'ursodeoxycholic_acid', label: '熊去氧胆酸', tag: 'UDCA利胆' },
            { id: 'entecavir_taf', label: '恩替卡韦/TAF', tag: '防肝衰/再激活' },
          ],
          pearl: '免疫抑制/激素大剂量启动前务必排查 HBV 并预防性抗病毒！',
        },
      ],
    },

    ch09: {
      title: '中枢神经与镇痛镇静药 · 突触与疼痛通路全景图',
      subtitle: '镇静止惊 · 三阶梯与神经痛 · 渗透性降颅压',
      flow: ['癫痫 / 谵妄 / 急慢性疼痛 / 颅内高压', '中枢受体与渗透调节', '稳脑护气道 · 精准镇痛'],
      lanes: [
        {
          title: '抗癫痫与镇静催眠',
          site: 'GABA_A 通道 · α₂ 受体 · Na⁺ 通道',
          tone: 'blue',
          mechanism: '增强 GABA 抑制性传导止惊镇静；右美托咪定保留呼吸与可唤醒镇静',
          drugs: [
            { id: 'diazepam_valproate', label: '地西泮/丙戊酸/左乙', tag: '止惊稳态' },
            { id: 'dexmedetomidine_midazolam', label: '右美托咪定/咪达唑仑', tag: 'ICU镇静' },
          ],
          pearl: '癫痫持续状态一线地西泮 iv 后迅速接续丙戊酸/左乙拉西坦维持；右美防心动过缓。',
        },
        {
          title: '外周抗炎与神经病理性疼痛',
          site: 'COX-2 / Ca²⁺ α₂δ 亚基 / 5-HT-NE',
          tone: 'amber',
          mechanism: 'COX-2 抑制前列腺素减炎痛；α₂δ 配体与 SNRI 下行抑制痛性 DPN 放电',
          drugs: [
            { id: 'celecoxib_etoricoxib', label: '塞来昔布/依托考昔', tag: 'COX-2' },
            { id: 'pregabalin_gabapentin', label: '普瑞巴林/加巴喷丁', tag: 'DPN一线' },
            { id: 'duloxetine', label: '度洛西汀', tag: 'DPN一线' },
          ],
          pearl: 'CKD/心衰/活动性溃疡避 NSAIDs；普瑞巴林与加巴喷丁需按 eGFR 严格减量。',
        },
        {
          title: '强阿片镇痛（μ 受体）',
          site: '脊髓背角与脑干 μ 阿片受体',
          tone: 'red',
          mechanism: '阻断痛觉上行传导并降低急性心衰患者交感兴奋与呼吸窘迫',
          drugs: [
            { id: 'morphine_oxycodone', label: '吗啡/羟考酮', tag: '强阿片' },
          ],
          pearl: '严密防呼吸抑制、过度镇静及便秘；备纳洛酮应急逆转，肾衰避用吗啡。',
        },
        {
          title: '高渗脱水降颅压',
          site: '血脑屏障血管内渗透压梯度',
          tone: 'teal',
          mechanism: '提高血浆晶体渗透压将脑组织水分拉入血管再经肾排出',
          drugs: [
            { id: 'mannitol', label: '甘露醇', tag: '快速静滴' },
          ],
          pearl: '监测血浆渗透压与肾功防急性肾损；活动性颅内大出血或心衰肺水肿慎用。',
        },
      ],
    },

    ch10: {
      title: '免疫调节与抗风湿/肿瘤支持 · 免疫细胞全景图',
      subtitle: 'T/B 淋巴细胞抑制 · 骨髓造血刺激 · RANKL 抗骨吸收',
      flow: ['自身免疫 / 化疗骨髓抑制 / 骨相关事件', '靶向细胞与因子调控', '控病缓解 · 预防感染骨折'],
      lanes: [
        {
          title: '传统 DMARDs 与免疫抑制剂',
          site: '叶酸 / 嘌呤 / 嘧啶从头合成',
          tone: 'blue',
          mechanism: '抑制异常增殖的 T/B 淋巴细胞与免疫复合物致炎',
          drugs: [
            { id: 'hcq_mtx', label: '羟氯喹/甲氨蝶呤', tag: '风湿基石' },
            { id: 'mycophenolate', label: '吗替麦考酚酯', tag: '狼疮肾炎' },
            { id: 'leflunomide', label: '来氟米特', tag: 'RA口服' },
          ],
          pearl: '甲氨蝶呤牢记「每周 1 次」绝非每日，必补叶酸！羟氯喹定期查眼底视野。',
        },
        {
          title: '肿瘤支持 · 升白与护骨',
          site: '骨髓粒系祖细胞 · 破骨前体 RANKL',
          tone: 'teal',
          mechanism: 'G-CSF 加速粒细胞分化释放；地舒单抗精准中和 RANKL 阻断破骨',
          drugs: [
            { id: 'gcsf_filgrastim', label: 'G-CSF 升白针', tag: 'FN预防' },
            { id: 'denosumab', label: '地舒单抗', tag: '骨松/骨转' },
          ],
          pearl: '地舒单抗可安全用于重度 CKD，但务必先补足钙与 VitD 防致命低钙血症！',
        },
      ],
    },

    ch11: {
      title: '急救解毒与特效拮抗药 · 逆转靶点全景图',
      subtitle: '针对阿片、苯二氮卓与抗凝过量的分钟级特效拮抗剂',
      flow: ['药物过量 / 中毒 / 抗凝大出血', '受体竞争或因子逆转', '快速恢复呼吸 / 止血'],
      lanes: [
        {
          title: '中枢受体竞争性拮抗',
          site: 'μ 阿片受体 / GABA_A 苯二氮卓位点',
          tone: 'red',
          mechanism: '高亲和力置换激动剂，数分钟内逆转呼吸抑制与深度昏迷',
          drugs: [
            { id: 'naloxone', label: '纳洛酮', tag: '逆转阿片' },
            { id: 'flumazenil', label: '氟马西尼', tag: '慎用防惊厥' },
          ],
          pearl: '纳洛酮半衰期短于长效阿片需防二次昏迷；合并三环类或癫痫史禁用氟马西尼！',
        },
        {
          title: '抗凝出血特效逆转',
          site: 'VitK 环氧化物 / 带正电中和肝素',
          tone: 'amber',
          mechanism: 'VitK₁ 恢复凝血因子合成；鱼精蛋白 1:1 中和普通肝素（部分中和 LMWH）',
          drugs: [
            { id: 'vitamin_k1_protamine', label: '维生素K₁/鱼精蛋白', tag: '华法林/肝素' },
          ],
          pearl: '华法林致危及生命大出血须同步上 PCC/FFP + VitK₁ 静滴（勿等数小时起效）。',
        },
      ],
    },

    ch12: {
      title: '液体治疗与临床营养 · 体液间隔分布全景图',
      subtitle: '区分晶体液（血管内仅留 ~25%）与胶体液（维持血管内胶体渗透压）',
      flow: ['容量缺失 / 低蛋白 / 休克', '按液体分布容积精准选择', '恢复有效循环 · 防肺水肿'],
      lanes: [
        {
          title: '等渗晶体液（细胞外液扩容）',
          site: '血浆 1/4 + 组织间液 3/4',
          tone: 'blue',
          mechanism: '快速补充血管内外丢失液；平衡盐氯含量近生理，减少高氯代酸',
          drugs: [
            { id: 'crystalloids_ns_rl', label: '0.9% NS / 乳酸林格', tag: '复苏一线' },
          ],
          pearl: '脓毒症复苏优选平衡盐防高氯性 AKI；但高钙危象、重度高钾及输血通路避林格。',
        },
        {
          title: '胶体液（维持血浆胶体渗透压）',
          site: '血管内留存率高',
          tone: 'teal',
          mechanism: '提高血管内胶体渗透压、回吸组织间液并结合转运胆红素与药物',
          drugs: [
            { id: 'human_albumin', label: '人血白蛋白', tag: '20%/25%' },
          ],
          pearl: '用于肝硬化大量放腹水、SBP、肝肾综合征或严重低白蛋白休克，不作普通营养液。',
        },
      ],
    },
  };

  function esc(s) {
    return HB.escapeHtml ? HB.escapeHtml(s) : String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function visualLen(str) {
    let n = 0;
    for (const ch of String(str || '')) n += /[\u4e00-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.56;
    return n;
  }

  function wrapLines(text, maxUnits = 24, maxLines = 2) {
    const s = String(text || '').trim();
    if (!s) return [];
    const lines = [];
    let cur = '';
    let curLen = 0;
    for (const ch of s) {
      const w = /[\u4e00-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.56;
      if (curLen + w > maxUnits && cur) {
        lines.push(cur);
        if (lines.length >= maxLines) break;
        cur = ch;
        curLen = w;
      } else {
        cur += ch;
        curLen += w;
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    return lines;
  }

  function tonePalette(tone) {
    if (tone === 'red') return { bg: 'var(--hb-danger-bg)', stroke: 'var(--hb-red)', title: 'var(--hb-danger-title)' };
    if (tone === 'amber') return { bg: 'var(--hb-warn-bg)', stroke: 'var(--hb-amber)', title: 'var(--hb-warn-title)' };
    if (tone === 'teal') return { bg: 'var(--hb-tip-bg)', stroke: 'var(--hb-teal)', title: 'var(--hb-tip-title)' };
    return { bg: 'var(--hb-blue-soft)', stroke: 'var(--hb-blue)', title: 'var(--hb-blue-deep)' };
  }

  HB.drugMechMaps = CHAPTER_MECH_MAPS;

  HB.renderChapterMechSvg = function renderChapterMechSvg(chapterId, opts = {}) {
    const data = CHAPTER_MECH_MAPS[chapterId];
    if (!data) return '';

    const narrow = opts.narrow !== undefined
      ? Boolean(opts.narrow)
      : (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 560);

    const W = narrow ? 360 : 760;
    const M = narrow ? 10 : 14;
    const GAP = 10;
    const FULL_W = W - M * 2;
    const COL_W = narrow ? FULL_W : Math.floor((FULL_W - GAP) / 2);

    const titleLines = narrow ? wrapLines(data.title, 22, 2) : [data.title];
    const subText = narrow ? `${data.subtitle}（点击药物看专论）` : `${data.subtitle}（点击任意药物节点查看专论与调量）`;
    const subLines = narrow ? wrapLines(subText, 29, 2) : [subText];
    const titleY0 = narrow ? 21 : 26;
    const titleStep = 17;
    const subY0 = titleY0 + (titleLines.length - 1) * titleStep + 16;
    const subStep = 13.5;
    const flowY = subY0 + (subLines.length - 1) * subStep + 11;

    const headerTxtSvg = [
      ...titleLines.map((ln, i) => `<text x="${M}" y="${titleY0 + i * titleStep}" font-size="${narrow ? '13.5' : '15'}" font-weight="700" fill="var(--hb-ink-strong)">${esc(ln)}</text>`),
      ...subLines.map((ln, i) => `<text x="${M}" y="${subY0 + i * subStep}" font-size="${narrow ? '9.8' : '10.8'}" fill="var(--hb-muted)">${esc(ln)}</text>`),
    ].join('');

    const flow = data.flow || [];
    const flowCount = flow.length || 1;
    const flowGap = narrow ? 12 : 24;
    const flowW = Math.floor((FULL_W - flowGap * (flowCount - 1)) / flowCount);
    const wrappedFlow = narrow ? flow.map((s) => wrapLines(s, 8.5, 2)) : flow.map((s) => [s]);
    const flowMaxLines = Math.max(1, ...wrappedFlow.map((ls) => ls.length));
    const flowH = narrow ? (flowMaxLines > 1 ? 36 : 28) : 32;
    const flowSvg = wrappedFlow.map((lines, i) => {
      const fx = M + i * (flowW + flowGap);
      const isLast = i === flowCount - 1;
      const boxFill = isLast ? 'var(--hb-blue-soft)' : 'var(--hb-zebra)';
      const boxStroke = isLast ? 'var(--hb-blue-border)' : 'var(--hb-border)';
      const txtCol = isLast ? 'var(--hb-blue-deep)' : 'var(--hb-text)';
      const arrow = !isLast
        ? `<line x1="${fx + flowW + 2}" y1="${flowY + flowH / 2}" x2="${fx + flowW + flowGap - 4}" y2="${flowY + flowH / 2}" stroke="var(--hb-muted)" stroke-width="1.3"/>
           <polygon points="${fx + flowW + flowGap - 5},${flowY + flowH / 2 - 3.5} ${fx + flowW + flowGap - 1},${flowY + flowH / 2} ${fx + flowW + flowGap - 5},${flowY + flowH / 2 + 3.5}" fill="var(--hb-muted)"/>`
        : '';
      const lineStep = 11.5;
      const textStartY = flowY + flowH / 2 - ((lines.length - 1) * lineStep) / 2 + 3.5;
      const textSvg = lines.map((ln, li) =>
        `<text x="${fx + flowW / 2}" y="${textStartY + li * lineStep}" text-anchor="middle" font-size="${narrow ? '9.2' : '11.5'}" font-weight="600" fill="${txtCol}">${esc(ln)}</text>`
      ).join('');
      return `
        <rect x="${fx}" y="${flowY}" width="${flowW}" height="${flowH}" rx="8" fill="${boxFill}" stroke="${boxStroke}" stroke-width="1"/>
        ${textSvg}
        ${arrow}
      `;
    }).join('');

    // Build rows (1 lane per row on narrow phones, 2 lanes per row on wide/fullscreen)
    const lanes = data.lanes || [];
    const rows = [];
    if (narrow) {
      for (const ln of lanes) rows.push([ln]);
    } else {
      for (let i = 0; i < lanes.length; i += 2) {
        if (i + 1 < lanes.length) rows.push([lanes[i], lanes[i + 1]]);
        else rows.push([lanes[i]]);
      }
    }

    const measureLane = (lane, w) => {
      const innerW = w - 22;
      const perRow = w > 500 ? 4 : 2;
      const chipH = 30;
      const chipGapY = 6;
      const siteLines = narrow ? wrapLines(`靶点：${lane.site}`, 28, 2) : [`靶点：${lane.site}`];
      const mechLines = wrapLines(lane.mechanism, w > 500 ? 52 : (narrow ? 24 : 25), narrow ? 3 : 2);
      const pearlLines = wrapLines(lane.pearl, w > 500 ? 54 : (narrow ? 25 : 26), narrow ? 3 : 2);
      const drugRows = Math.ceil((lane.drugs || []).length / perRow);
      const drugsH = drugRows * chipH + Math.max(0, drugRows - 1) * chipGapY;
      const topH = 27 + siteLines.length * 13 + 5;
      const h = topH + mechLines.length * 14 + 8 + drugsH + 9 + pearlLines.length * 13.5 + 11;
      return { w, innerW, perRow, chipH, chipGapY, siteLines, mechLines, pearlLines, drugsH, topH, h };
    };

    let yCursor = flowY + flowH + (narrow ? 14 : 22);
    const laneBlocksSvg = [];

    // Vertical connector line from flow bar into lane grid
    laneBlocksSvg.push(`<line x1="${W / 2}" y1="${flowY + flowH}" x2="${W / 2}" y2="${narrow ? yCursor : yCursor - 8}" stroke="var(--hb-border)" stroke-width="1.5"/>`);
    if (!narrow && rows.length) {
      laneBlocksSvg.push(`<line x1="${M + COL_W / 2}" y1="${yCursor - 8}" x2="${W - M - COL_W / 2}" y2="${yCursor - 8}" stroke="var(--hb-border)" stroke-width="1.5"/>`);
      laneBlocksSvg.push(`<line x1="${M + COL_W / 2}" y1="${yCursor - 8}" x2="${M + COL_W / 2}" y2="${yCursor}" stroke="var(--hb-border)" stroke-width="1.5"/>`);
      if (rows[0].length === 2) {
        laneBlocksSvg.push(`<line x1="${W - M - COL_W / 2}" y1="${yCursor - 8}" x2="${W - M - COL_W / 2}" y2="${yCursor}" stroke="var(--hb-border)" stroke-width="1.5"/>`);
      }
    }

    for (const row of rows) {
      const isFull = row.length === 1;
      const measured = row.map((ln) => measureLane(ln, isFull ? FULL_W : COL_W));
      const rowH = Math.max(...measured.map((m) => m.h));

      row.forEach((lane, cIdx) => {
        const m = measured[cIdx];
        const x = M + (isFull ? 0 : cIdx * (COL_W + GAP));
        const y = yCursor;
        const pal = tonePalette(lane.tone);

        const siteY0 = y + 33;
        const siteSvg = m.siteLines.map((ln, li) =>
          `<text x="${x + 12}" y="${siteY0 + li * 13}" font-size="9.6" fill="var(--hb-muted)">${esc(ln)}</text>`
        ).join('');

        const mechY0 = y + m.topH + 4;
        const mechSvg = m.mechLines.map((ln, li) =>
          `<text x="${x + 12}" y="${mechY0 + li * 14}" font-size="10.5" fill="var(--hb-text)">${esc(ln)}</text>`
        ).join('');

        const chipGapX = 7;
        const chipW = Math.floor((m.innerW - chipGapX * (m.perRow - 1)) / m.perRow);
        const chipsY0 = mechY0 + m.mechLines.length * 14 + 4;
        const chipsSvg = (lane.drugs || []).map((dr, di) => {
          const gr = Math.floor(di / m.perRow);
          const gc = di % m.perRow;
          const cx = x + 11 + gc * (chipW + chipGapX);
          const cy = chipsY0 + gr * (m.chipH + m.chipGapY);
          const maxLabelLen = chipW > 170 ? 11.5 : (chipW > 145 ? 10 : 8.5);
          const labelTxt = visualLen(dr.label) > maxLabelLen ? dr.label.slice(0, Math.floor(maxLabelLen)) + '…' : dr.label;
          return `
            <g class="mech-drug-node" data-mech-drug="${esc(dr.id)}" role="button" tabindex="0">
              <rect x="${cx}" y="${cy}" width="${chipW}" height="${m.chipH}" rx="7" fill="var(--hb-surface)" stroke="${pal.stroke}" stroke-width="1"/>
              <text x="${cx + chipW / 2}" y="${cy + (dr.tag ? 13 : 19)}" text-anchor="middle" font-size="10.6" font-weight="700" fill="var(--hb-ink-strong)">${esc(labelTxt)}</text>
              ${dr.tag ? `<text x="${cx + chipW / 2}" y="${cy + 24.5}" text-anchor="middle" font-size="8.6" fill="${pal.title}">${esc(dr.tag)}</text>` : ''}
            </g>
          `;
        }).join('');

        const pearlY0 = y + rowH - m.pearlLines.length * 13.5 + 1;
        const pearlSvg = m.pearlLines.map((ln, li) =>
          `<text x="${x + 12}" y="${pearlY0 + li * 13.5}" font-size="9.6" fill="var(--hb-muted)">${li === 0 ? '▸ ' : ''}${esc(ln)}</text>`
        ).join('');

        laneBlocksSvg.push(`
          <rect x="${x}" y="${y}" width="${m.w}" height="${rowH}" rx="12" fill="${pal.bg}" stroke="${pal.stroke}" stroke-opacity="0.38" stroke-width="1.2"/>
          <rect x="${x}" y="${y}" width="4" height="${rowH}" rx="2" fill="${pal.stroke}"/>
          <text x="${x + 12}" y="${y + 19}" font-size="${narrow ? '11.8' : '12.5'}" font-weight="700" fill="${pal.title}">${esc(lane.title)}</text>
          ${siteSvg}
          ${mechSvg}
          ${chipsSvg}
          ${pearlSvg}
        `);
      });

      yCursor += rowH + 10;
    }

    const totalH = yCursor + 10;
    return `
      <svg class="mech-svg ${narrow ? 'is-narrow' : 'is-wide'}" viewBox="0 0 ${W} ${totalH}" width="${W}" height="${totalH}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(data.title)}">
        <rect x="0" y="0" width="${W}" height="${totalH}" rx="14" fill="var(--hb-surface)"/>
        ${headerTxtSvg}
        ${flowSvg}
        ${laneBlocksSvg.join('')}
      </svg>
    `;
  };

  HB.openDrugMechFullscreen = function openDrugMechFullscreen(initialChapterId = 'ch01') {
    const chaps = HB.pharmChaptersDoc?.chapters || [];
    let curChapId = CHAPTER_MECH_MAPS[initialChapterId] ? initialChapterId : (chaps[0]?.id || 'ch01');
    let rotated = false;

    document.querySelectorAll('.fc-fs-overlay').forEach((el) => el.remove());
    HB.haptic('light');
    const ov = document.createElement('div');
    ov.className = 'fc-fs-overlay';

    const draw = () => {
      const chapMeta = chaps.find((c) => c.id === curChapId);
      const titleTxt = chapMeta ? `${chapMeta.number} · ${chapMeta.title}` : (CHAPTER_MECH_MAPS[curChapId]?.title || '药物机制全景图');
      ov.innerHTML = `
        <div class="fc-fs-shell ${rotated ? 'is-rotated' : ''}">
          <div class="fc-fs-bar">
            <div class="fc-fs-title">${esc(titleTxt)}</div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
              <button class="fc-act-btn primary" id="btnMechRot" type="button">${HB.ico('rotate', 12)} <span>${rotated ? '切回竖屏' : '90°横屏'}</span></button>
              <button class="fc-act-btn" id="btnMechClose" type="button">关闭</button>
            </div>
          </div>
          <div class="mech-fs-chaps">
            ${chaps.map((c) => `<button class="chip ${c.id === curChapId ? 'active' : ''}" data-mech-ch="${c.id}" type="button">${esc(c.number)} ${esc(c.title.slice(0, 4))}</button>`).join('')}
          </div>
          <div class="mech-fs-body">
            ${HB.renderChapterMechSvg(curChapId, { narrow: false })}
          </div>
        </div>
      `;

      ov.querySelector('#btnMechRot').onclick = () => { rotated = !rotated; draw(); };
      ov.querySelector('#btnMechClose').onclick = () => ov.remove();
      ov.querySelectorAll('[data-mech-ch]').forEach((b) => {
        b.onclick = () => { curChapId = b.dataset.mechCh; draw(); };
      });
      ov.querySelectorAll('[data-mech-drug]').forEach((node) => {
        node.onclick = () => {
          const did = node.dataset.mechDrug;
          ov.remove();
          HB.openQuickDrugModal(did);
        };
      });
      const activeChip = ov.querySelector('[data-mech-ch].active');
      if (activeChip) activeChip.scrollIntoView({ inline: 'center', block: 'nearest' });
    };

    document.body.appendChild(ov);
    draw();
  };
})();
