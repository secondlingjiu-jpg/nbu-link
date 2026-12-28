export const NBU_COLLEGES = [
  "人工智能学院",
  "集成电路学院",
  "机械工程与智能制造学院",
  "力学与工程科学学院",
  "土木工程与未来城市学院",
  "地理科学与遥感技术学院",
  "商学院",
  "潘天寿建筑与艺术设计学院",
  "海洋学院",
  "数学与统计学院",
  "医学院",
  "法学院",
  "食品科学与工程学院",
  "材料科学与化学工程学院",
  "物理科学与技术学院",
  "阳明学院",
  "外国语学院",
  "教师教育学院",
] as const;

export type NbuCollege = (typeof NBU_COLLEGES)[number];

export const COMPETITION_TRACKS = [
  "中国国际大学生创新大赛",
  "挑战杯",
  "国家级大创",
  "数学建模",
  "蓝桥杯 / ACM",
  "工业与交互设计大赛",
  "创业孵化项目",
  "跨学科科研合作",
] as const;

export type CompetitionTrack = (typeof COMPETITION_TRACKS)[number];

export const ROLE_CATEGORIES = [
  "前端 / 全栈开发",
  "算法 / AI / 数据",
  "UI / 工业 / 视觉设计",
  "商业分析 / 财务建模",
  "产品策划 / 增长运营",
  "机械 / 硬件 / 嵌入式",
  "文案 / PPT / 路演答辩",
  "海洋 / 生物 / 医学实验",
  "法律 / 知识产权合规",
] as const;

export type RoleCategory = (typeof ROLE_CATEGORIES)[number];

export const GRADE_OPTIONS = [
  "大一",
  "大二",
  "大三",
  "大四",
  "研一",
  "研二",
  "研三",
  "博士生",
] as const;

export const COMMON_SKILLS = [
  "React / Next.js",
  "Python / PyTorch",
  "计算机视觉",
  "大模型应用",
  "Figma / UI设计",
  "工业造型 / Rhino",
  "商业计划书",
  "财务估值建模",
  "数学建模 / MATLAB",
  "嵌入式 / STM32",
  "ROS / 机器人控制",
  "专利检索 / 知识产权",
  "视频剪辑 / 品牌视觉",
  "路演答辩",
  "海洋生物实验",
  "医学数据分析",
] as const;

export interface CoverTheme {
  id: string;
  label: string;
  gradient: string;
  accent: string;
  badgeBg: string;
}

export const COVER_THEMES: CoverTheme[] = [
  {
    id: "aurora-blue",
    label: "宁大澄蓝",
    gradient: "linear-gradient(135deg, rgba(10,132,255,0.28) 0%, rgba(94,92,230,0.24) 55%, rgba(100,210,255,0.26) 100%)",
    accent: "#0A84FF",
    badgeBg: "rgba(10, 132, 255, 0.16)",
  },
  {
    id: "mint-glass",
    label: "白鹭青岚",
    gradient: "linear-gradient(135deg, rgba(48,209,88,0.24) 0%, rgba(100,210,255,0.24) 55%, rgba(10,132,255,0.18) 100%)",
    accent: "#30D158",
    badgeBg: "rgba(48, 209, 88, 0.16)",
  },
  {
    id: "sunset-coral",
    label: "甬江暮霞",
    gradient: "linear-gradient(135deg, rgba(255,159,10,0.26) 0%, rgba(255,55,95,0.22) 55%, rgba(191,90,242,0.22) 100%)",
    accent: "#FF9F0A",
    badgeBg: "rgba(255, 159, 10, 0.16)",
  },
  {
    id: "prism-violet",
    label: "星云虹彩",
    gradient: "linear-gradient(135deg, rgba(191,90,242,0.26) 0%, rgba(94,92,230,0.24) 50%, rgba(255,55,95,0.18) 100%)",
    accent: "#BF5AF2",
    badgeBg: "rgba(191, 90, 242, 0.16)",
  },
  {
    id: "ocean-teal",
    label: "东海深潜",
    gradient: "linear-gradient(135deg, rgba(64,200,224,0.28) 0%, rgba(10,132,255,0.22) 55%, rgba(48,209,88,0.20) 100%)",
    accent: "#40C8E0",
    badgeBg: "rgba(64, 200, 224, 0.16)",
  },
];

export function getCoverTheme(id: string): CoverTheme {
  return COVER_THEMES.find((theme) => theme.id === id) ?? COVER_THEMES[0];
}
