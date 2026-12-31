// 示例设定。year 是建议出现年份，cost 是研究点数。前置关系使用稳定的 id，改名无需改连线。
window.TECH_SEED = {
  title: '从世界工厂到轨道工厂',
  techs: [
    // 2000—2019　世界工厂
    {
      id: 'wafer-fab', name: '晶圆代工', year: 2000, branch: 'industry', cost: 500,
      description: '让多家芯片设计商共用一座晶圆厂。集中订单能摊薄设备成本，一次停电也会波及更多下游工厂。',
      unlocks: ['晶圆厂', '芯片代工订单'], requires: []
    },
    {
      id: 'flexible-assembly', name: '柔性装配', year: 2005, branch: 'industry', cost: 650,
      description: '工人更换夹具、调用新程序，就能在同一条产线上改装另一款电子产品。小批量出口订单也有利可图。',
      unlocks: ['电子装配厂', '快速换线'], requires: ['wafer-fab']
    },
    {
      id: 'regional-grid', name: '跨区输电', year: 2009, branch: 'industry', cost: 800,
      description: '内陆电站可以把富余电力送往沿海工业区。长距离输电需要额外的换流设备和检修人员。',
      unlocks: ['高压直流输电', '跨区调度中心'], requires: []
    },
    {
      id: 'vocational-training', name: '现代学徒制', year: 2000, branch: 'society', cost: 400,
      description: '学校负责基础课程，企业提供带薪实习。熟练工要分出一部分工时带徒弟，新厂投产时更容易招满人。',
      unlocks: ['企业实训中心', '带薪学徒岗位'], requires: []
    },
    {
      id: 'digital-customs', name: '电子通关', year: 2004, branch: 'society', cost: 450,
      description: '货船抵港前，海关就能核对舱单和原产地证明。进口零件在码头停留的时间缩短，装配厂可以降低库存。',
      unlocks: ['电子报关单', '保税物流园'], requires: []
    },
    {
      id: 'portable-benefits', name: '社保跨区接续', year: 2013, branch: 'society', cost: 700,
      description: '外出务工者换一座城市工作，也能保留已缴的养老和医疗权益。地方财政要定期结算跨区费用。',
      unlocks: ['异地医保结算', '养老金转移'], requires: []
    },
    {
      id: 'earth-observation', name: '商业遥感', year: 2000, branch: 'space', cost: 500,
      description: '把同一张卫星影像卖给农场、保险公司和测绘局。民用订单开始分担卫星制造与发射费用。',
      unlocks: ['遥感运营中心', '卫星估产服务'], requires: []
    },
    {
      id: 'satellite-bus', name: '通用卫星平台', year: 2007, branch: 'space', cost: 700,
      description: '不同载荷共用电源、姿控和通信接口。厂商可以批量生产卫星平台，交货前再安装客户订购的仪器。',
      unlocks: ['航天器制造厂', '标准卫星平台'], requires: ['earth-observation']
    },
    {
      id: 'commercial-launch', name: '商业发射', year: 2012, branch: 'space', cost: 900,
      description: '多家客户拼单购买火箭的剩余载荷。发射场靠出售入轨运力获得收入，客户则要适应统一的发射窗口。',
      unlocks: ['商业发射场', '拼单发射合同'], requires: []
    },

    // 2020—2049　机器换人
    {
      id: 'chiplets', name: '先进封装', year: 2021, branch: 'industry', cost: 1050,
      description: '将不同工艺制造的芯片组合在同一封装内。计算设备厂商可以保留成熟部件，只升级最吃算力的部分。',
      unlocks: ['先进封装线', '高密度计算模组'], requires: ['wafer-fab']
    },
    {
      id: 'machine-vision', name: '机器视觉', year: 2026, branch: 'industry', cost: 1200,
      description: '相机和推理芯片接手焊点检查。自动线节省普通工时，也增加了对电力、芯片和维护技师的需求。',
      unlocks: ['自动装配线', '智能质检站'], requires: ['flexible-assembly', 'chiplets']
    },
    {
      id: 'grid-storage', name: '长时储能', year: 2033, branch: 'industry', cost: 1450,
      description: '把午间富余的电力留给晚班工厂。储能站需要占用土地和材料，电价差太小时难以回本。',
      unlocks: ['电网储能站', '错峰供电'], requires: ['regional-grid']
    },
    {
      id: 'retraining', name: '转岗培训', year: 2028, branch: 'society', cost: 950,
      description: '让离开装配线的工人带薪进修设备维护。若当地缺少技术岗位，培训结束后他们可能迁往其他州。',
      unlocks: ['转岗津贴', '维修技师课程'], requires: ['vocational-training', 'machine-vision']
    },
    {
      id: 'supply-tracing', name: '供应链追溯', year: 2024, branch: 'society', cost: 850,
      description: '订单保留每批零件的来源和替代供应商。发生断供时，采购部门能迅速找到受影响的生产线。',
      unlocks: ['关键物资清单', '多源采购合同'], requires: ['digital-customs']
    },
    {
      id: 'work-sharing', name: '工时共享', year: 2036, branch: 'society', cost: 1150,
      description: '生产线减少排班时，企业可选择全员缩短工时，社保基金补贴部分工资差额。长时间低迷会耗尽基金储备。',
      unlocks: ['缩短标准工时', '短工津贴'], requires: ['portable-benefits']
    },
    {
      id: 'broadband-constellation', name: '低轨通信星座', year: 2025, branch: 'space', cost: 1250,
      description: '成批发射通信卫星，为远洋船舶和偏远地区提供宽带。每年都要采购替换卫星，才能维持覆盖。',
      unlocks: ['星座运营商', '卫星宽带服务'], requires: ['satellite-bus', 'commercial-launch']
    },
    {
      id: 'docking', name: '自主交会对接', year: 2032, branch: 'space', cost: 1500,
      description: '货运飞船自主测量相对速度并接近目标。无人维修器可以更换故障模块，延长昂贵卫星的使用寿命。',
      unlocks: ['在轨维修服务', '无人货运飞船'], requires: ['satellite-bus']
    },
    {
      id: 'reusable-launch', name: '全复用火箭', year: 2041, branch: 'space', cost: 1850,
      description: '回收并翻修全部火箭级段。发射次数足够多时，节省的硬件成本才抵得过回收设施和检修班组的开支。',
      unlocks: ['火箭翻修厂', '高频发射班次'], requires: ['commercial-launch']
    },

    // 2050—2089　轨道施工
    {
      id: 'rad-hard', name: '抗辐射计算', year: 2052, branch: 'industry', cost: 1900,
      description: '关键电路用冗余计算和纠错存储抵御高能粒子干扰。每台设备需要更多芯片，远程设施却能减少停机。',
      unlocks: ['深空计算机', '耐辐射控制器'], requires: ['chiplets']
    },
    {
      id: 'robotic-factory', name: '无人车间', year: 2058, branch: 'industry', cost: 2250,
      description: '机器人负责搬运、装配和巡检，工程师远程处理异常。工厂可以连续运行，对稳定供电的要求也更高。',
      unlocks: ['无人生产线', '远程运维中心'], requires: ['machine-vision']
    },
    {
      id: 'fusion-grid', name: '商用聚变发电', year: 2077, branch: 'industry', cost: 3100,
      description: '聚变机组承担工业区的基础负荷，储能站填补机组检修时的短时缺口。首批电站需要长期购电合同。',
      unlocks: ['聚变电站', '增殖包层制造'], requires: ['grid-storage']
    },
    {
      id: 'remote-apprenticeship', name: '远程实训', year: 2055, branch: 'society', cost: 1600,
      description: '学员在本地操纵模拟设备，异地导师可重放每次失误。小城也能培养维护大型工程的技师。',
      unlocks: ['工程仿真教室', '跨区技能认证'], requires: ['retraining']
    },
    {
      id: 'anchor-contracts', name: '运力长期采购', year: 2051, branch: 'society', cost: 1650,
      description: '政府提前预订数年的发射班次，承包商据此融资扩建。即使工程延期，财政仍要为闲置舱位付费。',
      unlocks: ['运力包销协议', '跨国联合招标'], requires: ['supply-tracing', 'reusable-launch']
    },
    {
      id: 'crew-protection', name: '驻轨劳动保障', year: 2064, branch: 'society', cost: 1800,
      description: '把辐射剂量、返航名额和连续驻留期限写进劳动合同。承包商必须预留替班人员和紧急返航运力。',
      unlocks: ['驻轨轮班制', '返航保障金'], requires: ['work-sharing']
    },
    {
      id: 'lunar-survey', name: '月面资源勘探', year: 2056, branch: 'space', cost: 2050,
      description: '依靠环月通信星座中继数据，测绘卫星和无人钻探车联合标注冰层与富矿区。选址时需要权衡采掘条件和日照时长。',
      unlocks: ['月球矿区勘测', '极区钻探站'], requires: ['broadband-constellation', 'rad-hard']
    },
    {
      id: 'orbital-yard', name: '轨道船坞', year: 2067, branch: 'space', cost: 2650,
      description: '将地面运来的标准舱段拼成大型飞船。订单不足时，船坞可以缩减班组，转做卫星维修。',
      unlocks: ['轨道装配平台', '在轨船体大修'], requires: ['docking', 'reusable-launch']
    },
    {
      id: 'orbital-depot', name: '在轨加注', year: 2072, branch: 'space', cost: 2500,
      description: '运输船抵达轨道后再补足推进剂，让同一艘船多次往返地月。低温储罐需要持续供电，等待也有成本。',
      unlocks: ['轨道推进剂库', '低温货运舱'], requires: ['docking']
    },

    // 2090—2139　地月分工
    {
      id: 'vacuum-fab', name: '真空精密制造', year: 2095, branch: 'industry', cost: 3250,
      description: '在轨道工厂沉积高纯薄膜。当地的真空环境节省了部分设备，精密仪器和原料仍要从地球进口。',
      unlocks: ['轨道薄膜厂', '高纯光学镀膜'], requires: ['rad-hard', 'orbital-yard']
    },
    {
      id: 'regolith-smelting', name: '月壤电解', year: 2107, branch: 'industry', cost: 3600,
      description: '无人冶炼炉从熔融月壤中分离氧气和金属。月面工地可以少买地球重货，却要为冶炼增建电源。',
      unlocks: ['月面制氧厂', '月壤冶炼炉'], requires: ['robotic-factory', 'lunar-survey']
    },
    {
      id: 'compact-fusion', name: '紧凑型聚变堆', year: 2126, branch: 'industry', cost: 4250,
      description: '把反应堆拆成可分批运输的模块，为缺少日照的矿区供电。散热器和屏蔽层仍占用大批货运舱位。',
      unlocks: ['月面聚变电站', '移动工业电源'], requires: ['fusion-grid']
    },
    {
      id: 'lunar-college', name: '地外职业教育', year: 2100, branch: 'society', cost: 2600,
      description: '把技师培养和资格考试搬到基地内部。居民可以在当地取得维修执照，减少等待地球派员的时间。',
      unlocks: ['基地技术学院', '本地执业许可'], requires: ['remote-apprenticeship']
    },
    {
      id: 'transit-tariffs', name: '地月运费结算', year: 2112, branch: 'society', cost: 2900,
      description: '采购合同逐段列出发射、转运、仓储和保险费用。船坞可以按送达价格比较地球与月球的结构材料。',
      unlocks: ['地月运价表', '跨轨道采购合同'], requires: ['anchor-contracts']
    },
    {
      id: 'residency', name: '地外居留权', year: 2122, branch: 'society', cost: 3050,
      description: '驻站雇员离职后仍能保留住所，也可以申请家属团聚。基地需要长期负担教育、医疗和公共安全开支。',
      unlocks: ['永久居留许可', '家属随迁政策'], requires: ['crew-protection']
    },
    {
      id: 'lunar-base', name: '月面工业基地', year: 2092, branch: 'space', cost: 3200,
      description: '将采掘设备、生活舱和备件库部署在同一处着陆场。先建科研前哨可以节省首期投资，扩产时却要重新规划。',
      unlocks: ['月球工业区', '月面重载车辆'], requires: ['lunar-survey']
    },
    {
      id: 'closed-habitat', name: '闭环生命保障', year: 2118, branch: 'space', cost: 3850,
      description: '回收居民呼出的二氧化碳和生活废水。每人每年的补给量下降，基地仍需储备滤芯、营养盐和应急氧气。',
      unlocks: ['水循环系统', '封闭式农场'], requires: ['orbital-yard']
    },
    {
      id: 'cislunar-tugs', name: '地月货运船队', year: 2132, branch: 'space', cost: 4300,
      description: '拖船定期往返月球锚地与轨道船坞。回程装载月面出产的氧气和金属，可以降低空驶成本。',
      unlocks: ['地月定期货运', '轨道集装箱港'], requires: ['orbital-depot', 'regolith-smelting']
    },

    // 2140—2199　第二故乡
    {
      id: 'orbital-chips', name: '轨道芯片制造', year: 2148, branch: 'industry', cost: 4700,
      description: '将关键制程转移到轨道工业区。基地可以自行生产控制芯片，仍要定期进口光刻设备和高纯试剂。',
      unlocks: ['轨道晶圆厂', '本地芯片封装'], requires: ['vacuum-fab']
    },
    {
      id: 'local-spares', name: '原位增材制造', year: 2163, branch: 'industry', cost: 5050,
      description: '用当地金属粉末逐层打印备件。偏远殖民地可以少存几百种零件，关键承压件仍需逐件检测。',
      unlocks: ['金属粉末工厂', '基地备件打印站'], requires: ['regolith-smelting']
    },
    {
      id: 'fusion-propulsion', name: '聚变推进', year: 2175, branch: 'industry', cost: 6300,
      description: '利用聚变反应释放的能量加速工质。重型货船能承担更频繁的行星间运输，每次出航前都要检修磁体。',
      unlocks: ['聚变推进器', '深空动力检修厂'], requires: ['compact-fusion']
    },
    {
      id: 'settlement-schools', name: '定居点公学', year: 2144, branch: 'society', cost: 3650,
      description: '基地设立从基础教育到技术预科的公立学校。家庭可以长期居住，地方预算也要承担教师和校舍费用。',
      unlocks: ['地外公立学校', '殖民地师资计划'], requires: ['lunar-college', 'residency']
    },
    {
      id: 'revenue-sharing', name: '星际税收分成', year: 2166, branch: 'society', cost: 4250,
      description: '将企业税收在注册地、采矿地和加工地之间分配。地方能用自己的税款维护生命保障设施，母国财政收入随之减少。',
      unlocks: ['地方留成税', '跨星球财政协定'], requires: ['transit-tariffs']
    },
    {
      id: 'local-charter', name: '殖民地自治', year: 2184, branch: 'society', cost: 4900,
      description: '常住居民选出议会，决定本地预算和劳动法规。出资国可以保留外交权，也可以协商进一步移交权力。',
      unlocks: ['自治议会', '地方预算权'], requires: ['residency', 'revenue-sharing']
    },
    {
      id: 'mass-driver', name: '月面电磁弹射', year: 2153, branch: 'space', cost: 5100,
      description: '用月面长轨道将耐冲击的货箱加速发射，由轨道拖船捕获。只有稳定的大宗订单才能收回建设成本。',
      unlocks: ['月面弹射港', '大宗矿料发运'], requires: ['lunar-base', 'cislunar-tugs']
    },
    {
      id: 'orbital-city', name: '旋转轨道城', year: 2170, branch: 'space', cost: 5800,
      description: '旋转居住环提供人工重力，中央港口保留微重力环境。迁入第一批家庭之前，市政部门必须备好空气、水和学校。',
      unlocks: ['旋转居住环', '轨道城市特区'], requires: ['closed-habitat', 'settlement-schools']
    },
    {
      id: 'mars-settlement', name: '火星永久定居', year: 2199, branch: 'space', cost: 7200,
      description: '定居者利用地下冰和当地材料扩建居住区。下一批货物抵达之前，基地要靠库存和本地生产度过漫长的补给间隔。',
      unlocks: ['火星定居点', '地下冰开采站'], requires: ['closed-habitat', 'local-spares', 'fusion-propulsion']
    }
  ]
};
