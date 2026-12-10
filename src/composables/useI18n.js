import { ref, computed } from 'vue';

const messages = {
  zh: {
    brandSubtitle: 'PHANTOM MONITOR',
    totalNodes: '总节点',
    onlineNodes: '在线',
    offlineNodes: '离线',
    allGroups: '全部',
    ungrouped: '未分组',
    searchPlaceholder: '搜索节点名称、地区、标签...',
    statusOnline: '在线',
    statusOffline: '离线',
    cpu: 'CPU',
    ram: '内存',
    swap: 'SWAP',
    disk: '磁盘',
    netSpeed: '实时网速',
    traffic: '总流量',
    load: '负载',
    uptime: '运行时间',
    processes: '进程',
    connections: '连接',
    gpu: 'GPU',
    diskIo: '磁盘 IO',
    read: '读',
    write: '写',
    ping: '延迟',
    loss: '丢包',
    timeout: '超时',
    free: '免费',
    backToDashboard: '返回总览',
    adminPanel: '后台管理',
    themeSettings: '主题设置',
    wsLive: '实时链接',
    wsConnecting: '链接中',
    wsPaused: '已暂停',
    wsDisconnected: '已断开',
    wsTimeoutTitle: '实时链接已暂停',
    wsTimeoutDesc: '已达到站点设定的实时连接时长上限（{minutes} 分钟），为节省资源已主动断开连接。',
    wsTimeoutContinue: '继续监控',
    wsTimeoutStayPaused: '保持静态展示',
    turnstileTitle: '安全人机验证',
    turnstileDesc: '请完成下方验证以继续访问监控数据（验证凭证将缓存复用）。',
    turnstileLoading: '正在加载验证组件...',
    turnstileError: '验证组件加载失败，请检查网络或刷新重试。',
    noServers: '暂无可展示的服务器节点',
    noMatchingServers: '没有匹配当前筛选条件的节点',
    loading: '正在潜入监控网络...',
    loadError: '数据加载失败',
    retry: '重试',
    corsHint: '如为跨域部署，请确认 Worker 已配置 CORS_ALLOWED_ORIGINS 环境变量。',
    timeRanges: {
      '0.167': '10分钟',
      '0.5': '30分钟',
      '1': '1小时',
      '6': '6小时',
      '12': '12小时',
      '24': '24小时',
      '48': '48小时',
      '96': '96小时',
      '168': '7天',
    },
    charts: {
      computeTitle: 'CPU / 内存 / SWAP 曲线',
      networkTitle: '实时网络吞吐 (B/s)',
      diskIoTitle: '磁盘 IO 曲线',
      pingTitle: '三网与节点延迟 (ms)',
      lossTitle: '三网与节点丢包率 (%)',
      gpuTitle: 'GPU 监控信息',
      upload: '上行',
      download: '下行',
      noData: '该时间段暂无历史数据',
      noHistoryPoints: '暂无数据点',
    },
    detail: {
      specsTitle: '节点情报',
      os: '系统',
      arch: '架构',
      cpuModel: '处理器',
      region: '地区',
      networkStack: '网络协议',
      price: '费用',
      autoRenew: '自动续费',
      expireAt: '到期时间',
      lastUpdated: '最后更新',
      yes: '是',
      no: '否',
    },
    drawer: {
      title: 'PHANTOM 主题设置',
      subtitle: '配置通过 POST /api/theme_options 持久化到服务端',
      layoutMode: '列表布局',
      layoutGrid: '怪盗卡片',
      layoutCompact: '战术列表',
      accentColor: '主题强调色',
      accentCrimson: 'Joker 猩红',
      accentRoyal: 'Royal 曜金',
      accentVelvet: 'Velvet 天鹅绒蓝',
      accentCyber: 'Oracle 赛博青',
      cardDensity: '卡片密度',
      densityNormal: '标准',
      densityDense: '紧凑',
      showHalftone: '漫画网点纹理',
      showSparklines: '卡片延迟小图（需后台开启三网详情）',
      showGpuBadges: '卡片显示 GPU 徽章',
      save: '保存到服务端',
      saving: '保存中...',
      reset: '恢复默认',
      close: '关闭',
      saveSuccess: '主题配置已保存到服务端',
      saveNeedLogin: '保存主题配置需要管理员登录（401），请先前往后台管理登录。',
      saveError: '保存失败',
    },
    modeDark: '暗黑',
    modeLight: '亮色',
    modeAuto: '自动',
  },
  en: {
    brandSubtitle: 'PHANTOM MONITOR',
    totalNodes: 'TOTAL',
    onlineNodes: 'ONLINE',
    offlineNodes: 'OFFLINE',
    allGroups: 'ALL',
    ungrouped: 'UNGROUPED',
    searchPlaceholder: 'Search node, region, tags...',
    statusOnline: 'ONLINE',
    statusOffline: 'OFFLINE',
    cpu: 'CPU',
    ram: 'RAM',
    swap: 'SWAP',
    disk: 'DISK',
    netSpeed: 'NET SPEED',
    traffic: 'TRAFFIC',
    load: 'LOAD',
    uptime: 'UPTIME',
    processes: 'PROCS',
    connections: 'CONNS',
    gpu: 'GPU',
    diskIo: 'DISK IO',
    read: 'READ',
    write: 'WRITE',
    ping: 'PING',
    loss: 'LOSS',
    timeout: 'Timeout',
    free: 'FREE',
    backToDashboard: 'BACK TO TARGETS',
    adminPanel: 'ADMIN',
    themeSettings: 'THEME',
    wsLive: 'LIVE LINK',
    wsConnecting: 'LINKING',
    wsPaused: 'PAUSED',
    wsDisconnected: 'OFFLINE',
    wsTimeoutTitle: 'PHANTOM LINK PAUSED',
    wsTimeoutDesc: 'Live session limit ({minutes} min) reached. WebSocket disconnected to conserve resources.',
    wsTimeoutContinue: 'RESUME LINK',
    wsTimeoutStayPaused: 'STAY STATIC',
    turnstileTitle: 'SECURITY CHECK',
    turnstileDesc: 'Complete the verification below to access telemetry (cached for subsequent visits).',
    turnstileLoading: 'Loading Turnstile challenge...',
    turnstileError: 'Failed to load Turnstile script. Please check network and retry.',
    noServers: 'No servers available.',
    noMatchingServers: 'No servers match current filters.',
    loading: 'INFILTRATING TELEMETRY...',
    loadError: 'SIGNAL FAILED',
    retry: 'RETRY',
    corsHint: 'For cross-origin deployment, ensure CORS_ALLOWED_ORIGINS is configured on each Worker.',
    timeRanges: {
      '0.167': '10m',
      '0.5': '30m',
      '1': '1h',
      '6': '6h',
      '12': '12h',
      '24': '24h',
      '48': '48h',
      '96': '96h',
      '168': '7d',
    },
    charts: {
      computeTitle: 'CPU / RAM / SWAP HISTORY',
      networkTitle: 'NETWORK THROUGHPUT (B/s)',
      diskIoTitle: 'DISK IO ACTIVITY',
      pingTitle: 'NETWORK LATENCY (ms)',
      lossTitle: 'PACKET LOSS (%)',
      gpuTitle: 'GPU TELEMETRY',
      upload: 'TX / UP',
      download: 'RX / DOWN',
      noData: 'No history records for this time window',
      noHistoryPoints: 'No data points',
    },
    detail: {
      specsTitle: 'NODE DOSSIER',
      os: 'OS',
      arch: 'ARCH',
      cpuModel: 'PROCESSOR',
      region: 'REGION',
      networkStack: 'IP STACK',
      price: 'COST',
      autoRenew: 'AUTO RENEW',
      expireAt: 'EXPIRES',
      lastUpdated: 'LAST SIGNAL',
      yes: 'YES',
      no: 'NO',
    },
    drawer: {
      title: 'PHANTOM THEME OPTIONS',
      subtitle: 'Persisted to server via POST /api/theme_options',
      layoutMode: 'LAYOUT MODE',
      layoutGrid: 'Phantom Cards',
      layoutCompact: 'Tactical Rows',
      accentColor: 'ACCENT PALETTE',
      accentCrimson: 'Joker Crimson',
      accentRoyal: 'Royal Gold',
      accentVelvet: 'Velvet Blue',
      accentCyber: 'Oracle Cyan',
      cardDensity: 'CARD DENSITY',
      densityNormal: 'Standard',
      densityDense: 'Compact',
      showHalftone: 'Comic Halftone Texture',
      showSparklines: 'Card Latency Sparklines (requires 3-net enabled)',
      showGpuBadges: 'Show GPU Badges on Cards',
      save: 'SAVE TO SERVER',
      saving: 'SAVING...',
      reset: 'RESET DEFAULTS',
      close: 'CLOSE',
      saveSuccess: 'Theme options saved to server.',
      saveNeedLogin: 'Admin login required (401). Please sign in at Admin panel first.',
      saveError: 'Save failed',
    },
    modeDark: 'DARK',
    modeLight: 'LIGHT',
    modeAuto: 'AUTO',
  },
};

const currentLang = ref('zh');

function normalizeLang(raw) {
  if (!raw || typeof raw !== 'string') return 'zh';
  return raw.toLowerCase().startsWith('en') ? 'en' : 'zh';
}

export function initLanguageFromConfig(defaultLanguage) {
  currentLang.value = normalizeLang(defaultLanguage);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLang.value === 'en' ? 'en' : 'zh-CN';
  }
}

export function setLanguage(lang) {
  currentLang.value = normalizeLang(lang);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLang.value === 'en' ? 'en' : 'zh-CN';
  }
}

export function useI18n() {
  const dict = computed(() => messages[currentLang.value] || messages.zh);

  function t(path, params = {}) {
    const parts = path.split('.');
    let node = dict.value;
    for (const part of parts) {
      if (node && typeof node === 'object' && part in node) {
        node = node[part];
      } else {
        return path;
      }
    }
    if (typeof node !== 'string') return String(node);
    return node.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
  }

  return {
    lang: currentLang,
    t,
    setLanguage,
    initLanguageFromConfig,
  };
}
