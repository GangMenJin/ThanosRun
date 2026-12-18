/* 灭霸快跑 · 全局配置 / 角色数据 / 关卡调参 */
(function (global) {
  "use strict";

  var CFG = {
    /* ---- 伪 3D 投影（角色缩小 + 镜头抬高，避免挡住路面） ---- */
    camH: 3.55,         /* 摄像机高度：落地点更靠屏幕下方，前方路面留白更多 */
    focalK: { portrait: 0.95, square: 1.06, wide: 1.10, ultra: 1.42 },
    horizonK: 0.27,     /* 地平线位置（越小路面越多） */
    playerZ: 7.8,       /* 角色深度：越大角色越小 */
    laneX: 1.45,
    roadHalf: 2.5,
    zNear: 2.4,
    zFar: 150,
    bakeUnit: 200,      /* 烘焙精灵：200px = 1 世界单位 */

    /* 绘制缩放（只影响画面，不影响判定） */
    playerVis: 0.78,
    chaserVis: 0.78,

    /* ---- 纵向 / 物理 ---- */
    speed0: 24,
    speedMax: 62,
    speedRamp: 0.0022,
    gravity: 46,
    jumpV: 13.2,        /* 跳跃顶点 1.89，跳不过石墩 */
    jumpTime: 0.57,
    slideTime: 0.55,
    laneTime: 0.11,
    hitSlow: 0.55,

    /* ---- 追兵 / 危险度 ---- */
    dangerHit: 0.2,       /* 单次撞击：逼近条上涨 */
    dangerDecay: 0.032,     /* 每秒自动拉开（跑得顺就会回落） */
    dangerBoost: 0.16,      /* 吃星星 / 技能拉开 */
    chaserFar: 3.25,      /* 危险度 0：几乎掉出画面底边，只露一个头 */
    chaserLoom: 5.05,     /* 危险度 1：完全现身，在玩家脚边抓人 */
    switchCooldown: 5.5,
    switchDangerRelief: 0.3,

    /* ---- 生成 ---- */
    spawnZ: 120,
    coinValue: 25,

    /* ---- 技能 ---- */
    skillPeriod: 0.2,       /* 技能开启后每秒释放 5 次；作弊模式始终开启 */
    skillFxGap: 0.9,        /* 高频释放时，演出/音效至少间隔这么久 */
    skillGainDist: 0.55,
    snapRadius: 46,
    fartTime: 1.5,
    fartBoost: 1.45,

    /* ---- 星星充能 ---- */
    maxEnergy: 100,
    starCharge: 20,         /* 每颗星星增加 20% 充能 */
    fullChargeScore: 300,   /* 充满时自动开启技能并释放一次充能冲击 */
    chargeDrain: 20         /* 普通模式开启技能后每秒消耗 20% 充能 */
  };

  CFG.laneWorldX = function (lane) { return (lane - 1) * CFG.laneX; };

  var PALETTE = {
    sky1: "#1b2a5e", sky2: "#6c4a8a", sky3: "#e8926a", sky4: "#ffd9a0",
    road: "#3a3f52", roadEdge: "#2a2e3c", line: "#f2d24b",
    ground: "#2b2f3e", side: "#232739",
    gem: "#b48cff", gemCore: "#f0e6ff",
    neonA: "#ff4fa3", neonB: "#39e6ff", hud: "#ffd45e"
  };

  /* ---- 可切换角色 ---- */
  var CHARS = {
    thanos: {
      id: "thanos",
      name: "灭霸",
      title: "紫薯精 · 一个响指",
      chaser: "jianguo",
      height: 2.05,
      skill: { name: "无限响指", hint: "清空前方障碍并变成星星", verb: "啪！" },
      colors: { skin: "#8f7ad6", suit: "#5b3f9d", armor: "#c9a24a", dark: "#3a2a63", accent: "#f4d67a" },
      quip: "均衡才是真理。"
    },
    aomenjin: {
      id: "aomenjin",
      name: "肛门紧",
      title: "括约肌战士 · 越跑越紧",
      chaser: "furry",
      height: 1.62,
      skill: { name: "螺旋屁冲", hint: "毒气遮蔽追兵并猛冲一段", verb: "噗——！" },
      colors: { skin: "#ffcf9e", suit: "#ff5f8d", armor: "#ffe08a", dark: "#b8324f", accent: "#7ce7ff" },
      quip: "别追了，我真的憋不住。"
    }
  };

  /* ---- 追兵 ---- */
  var CHASERS = {
    jianguo: {
      id: "jianguo", name: "灭建国", role: "保安队长",
      colors: { skin: "#e8b48a", suit: "#2f4a7a", armor: "#f2c14a", dark: "#1d2c4a", accent: "#ff4b4b" },
      taunt: ["灭霸！你给我站住！", "赔我的绿化带！", "响指乱打是吧！"]
    },
    furry: {
      id: "furry", name: "扫福瑞", role: "扫地兽装",
      colors: { skin: "#ffb7d5", suit: "#7a5cff", armor: "#ffe6f4", dark: "#3c2a78", accent: "#4be3c8" },
      taunt: ["肛门紧！扫到你了！", "别跑，我扫帚不认人！", "今天的地还没拖！"]
    }
  };

  /* ---- 障碍 & 拾取（bottom=离地，h=本体高，vh=贴图总高，topAbs=判定顶） ---- */
  var OBSTACLES = {
    barrier: { name: "路障", action: "jump", w: 1.5, h: 0.85, bottom: 0 },
    cone:    { name: "雪糕筒", action: "jump", w: 0.95, h: 0.7, bottom: 0 },
    box:     { name: "石墩", action: "lane", w: 1.6, h: 2.1, bottom: 0 },
    cart:    { name: "摊贩推车", action: "lane", w: 1.9, h: 2.05, bottom: 0 },
    bin:     { name: "垃圾桶", action: "lane", w: 1.3, h: 2.0, bottom: 0 },
    bar:     { name: "限高杆", action: "slide", w: 3.4, h: 0.45, bottom: 1.0, vh: 2.2, topAbs: 99, wide: true },
    banner:  { name: "横幅", action: "slide", w: 1.5, h: 0.55, bottom: 1.0, vh: 2.1, topAbs: 99 },
    drone:   { name: "无人机", action: "slide", w: 1.1, h: 0.6, bottom: 1.05, vh: 2.2, topAbs: 99 }
  };

  var PICKUPS = {
    gem: { name: "充能星星", value: "charge" },
    power: { name: "能量电池", value: "full" },
    bubble: { name: "护盾泡泡", value: "shield" }
  };

  global.GAME = { CFG: CFG, PALETTE: PALETTE, CHARS: CHARS, CHASERS: CHASERS, OBSTACLES: OBSTACLES, PICKUPS: PICKUPS };
})(window);
