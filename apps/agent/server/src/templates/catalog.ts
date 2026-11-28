import type { Locale, OutputKind, Template, TemplateCategory, WorkType } from '../contract.js';
import { estimate } from '../credits/estimate.js';
import type { FontPaths } from '../render/fonts.js';
import type { PlannedStep } from '../agent/tools.js';
import { SAMPLE_CVS, SAMPLE_INVOICE_NOTES, SAMPLE_MESSY_CSV, SAMPLE_PIPELINE_CSV, samplePdf, sampleReceipts } from './samples.js';

/**
 * About 24 starter templates (ASK-05), each making a specific file. Server data, so they can
 * change without an app release. Templates with a fixed plan plan instantly when used as is
 * (the first task's plan sheet appears without a model call).
 */
type Text = { title: string; subtitle: string; prompt: string; sample?: string };
type Def = {
  id: string;
  category: TemplateCategory;
  icon: string;
  outputs: OutputKind[];
  workTypes: WorkType[];
  inputs?: Template['inputs'];
  en: Text;
  zh: Text;
  /** Fixed plan used when the template runs unchanged (instant plan). */
  plan?: { title: { en: string; zh: string }; steps: (Omit<PlannedStep, 'id' | 'title'> & { en: string; zh: string })[]; outputs: { kind: OutputKind; name: { en: string; zh: string } }[] };
  sample?: 'receipts' | 'pipeline' | 'messy_csv' | 'invoice_notes' | 'cvs' | 'pdf' | 'topic';
  /** For "topic" samples: the prompt with the sample topic filled in. */
  samplePrompt?: { en: string; zh: string };
  typical?: number;
};

const DEFS: Def[] = [
  {
    id: 'expense-sheet',
    category: 'spreadsheets',
    icon: 'receipt',
    outputs: ['xlsx', 'pdf'],
    workTypes: ['spreadsheets', 'other'],
    inputs: [{ key: 'receipts', label: 'Add receipts', kind: 'files' }],
    en: { title: 'Expense sheet from receipts', subtitle: 'Photos in, Excel + PDF summary out', prompt: 'Turn these receipts into an expense sheet with date, merchant, category, subtotal, tax and total, plus a one-page PDF summary by category.', sample: 'Use sample receipts' },
    zh: { title: '用收据生成报销表', subtitle: '拍照上传，输出 Excel 和 PDF 汇总', prompt: '把这些收据整理成报销表，包含日期、商家、类别、小计、税和合计，并按类别生成一页 PDF 汇总。', sample: '使用示例收据' },
    sample: 'receipts',
    plan: {
      title: { en: 'Expenses from 3 receipts', zh: '3 张收据的报销表' },
      steps: [
        { en: 'Read 3 receipts', zh: '读取 3 张收据', kind: 'read', count: 3, source: 'file' },
        { en: 'Pull date, merchant, amount and tax', zh: '提取日期、商家、金额和税', kind: 'analyze', count: 1 },
        { en: 'Build the spreadsheet', zh: '生成表格', kind: 'render', count: 1 },
        { en: 'Write a one-page summary', zh: '撰写一页汇总', kind: 'write', count: 0.4 },
      ],
      outputs: [
        { kind: 'xlsx', name: { en: 'Expenses.xlsx', zh: '报销表.xlsx' } },
        { kind: 'pdf', name: { en: 'Summary.pdf', zh: '汇总.pdf' } },
      ],
    },
  },
  {
    id: 'competitor-table',
    category: 'research',
    icon: 'table',
    outputs: ['xlsx', 'pdf'],
    workTypes: ['research', 'spreadsheets'],
    inputs: [{ key: 'competitors', label: 'Which products or companies?', kind: 'text' }],
    en: { title: 'Competitor comparison table', subtitle: 'Prices, features and positioning with sources', prompt: 'Compare these competitors on price, main features, target customer and strengths, with sources: ', sample: 'Try: project tools for small agencies' },
    zh: { title: '竞品对比表', subtitle: '价格、功能和定位，附来源', prompt: '从价格、主要功能、目标客户和优势对比这些竞品，并附来源：', sample: '试试：小型团队的项目管理工具' },
    sample: 'topic',
    samplePrompt: { en: 'Compare Notion, Asana, Linear, ClickUp and monday.com for a 12-person agency: price per seat, main features, target customer and strengths, with sources.', zh: '为 12 人的代理公司对比 Notion、Asana、Linear、ClickUp 和 monday.com：每席位价格、主要功能、目标客户和优势，并附来源。' },
    plan: {
      title: { en: 'Project tools for a 12-person agency', zh: '12 人团队的项目管理工具' },
      steps: [
        { en: 'Search current pricing for 5 tools', zh: '搜索 5 款工具的最新价格', kind: 'search', count: 5 },
        { en: 'Read the pricing pages', zh: '阅读价格页面', kind: 'read', count: 3, source: 'web' },
        { en: 'Compare price, features and fit', zh: '对比价格、功能和适用性', kind: 'analyze', count: 1 },
        { en: 'Build the comparison table', zh: '生成对比表', kind: 'render', count: 1 },
        { en: 'Write a one-page brief with sources', zh: '撰写附来源的一页简报', kind: 'write', count: 0.5 },
      ],
      outputs: [
        { kind: 'xlsx', name: { en: 'Comparison.xlsx', zh: '对比表.xlsx' } },
        { kind: 'pdf', name: { en: 'Brief.pdf', zh: '简报.pdf' } },
      ],
    },
  },
  {
    id: 'market-brief',
    category: 'research',
    icon: 'chart',
    outputs: ['pdf'],
    workTypes: ['research', 'other'],
    inputs: [{ key: 'topic', label: 'Market or topic', kind: 'text' }],
    en: { title: 'Market brief with sources', subtitle: 'Size, players and trends in 2 pages', prompt: 'Write a 2-page market brief with sources on: ', sample: 'Try: US home coffee equipment' },
    zh: { title: '附来源的市场简报', subtitle: '两页讲清规模、玩家和趋势', prompt: '撰写一份附来源的两页市场简报，主题：', sample: '试试：美国家用咖啡设备' },
    sample: 'topic',
    samplePrompt: { en: 'Write a 2-page market brief with sources on the US home coffee equipment market: size, growth, main brands and 2026 trends.', zh: '撰写一份附来源的两页市场简报：美国家用咖啡设备市场的规模、增长、主要品牌和 2026 年趋势。' },
    plan: {
      title: { en: 'US home coffee equipment market', zh: '美国家用咖啡设备市场' },
      steps: [
        { en: 'Search for market size and growth', zh: '搜索市场规模和增长', kind: 'search', count: 3 },
        { en: 'Search for leading brands and trends', zh: '搜索主要品牌和趋势', kind: 'search', count: 2 },
        { en: 'Read the best 3 sources', zh: '阅读最好的 3 个来源', kind: 'read', count: 3, source: 'web' },
        { en: 'Write the 2-page brief', zh: '撰写两页简报', kind: 'write', count: 1 },
        { en: 'Build Market-brief.pdf', zh: '生成 市场简报.pdf', kind: 'render', count: 1 },
      ],
      outputs: [{ kind: 'pdf', name: { en: 'Market-brief.pdf', zh: '市场简报.pdf' } }],
    },
  },
  {
    id: 'meeting-prep',
    category: 'research',
    icon: 'people',
    outputs: ['pdf'],
    workTypes: ['research'],
    inputs: [{ key: 'company', label: 'Company', kind: 'text' }],
    en: { title: 'Meeting prep on a company', subtitle: 'What they do, recent news, smart questions', prompt: 'Prepare a one-page brief for my meeting with this company: what they do, recent news, key people and 5 good questions to ask: ' },
    zh: { title: '会前公司调研', subtitle: '业务、近期新闻和值得问的问题', prompt: '为我与这家公司的会议准备一页简报：业务、近期新闻、关键人物和 5 个值得问的问题：' },
    typical: 30,
  },
  {
    id: 'pdf-one-pager',
    category: 'research',
    icon: 'doc',
    outputs: ['pdf'],
    workTypes: ['research', 'writing'],
    inputs: [{ key: 'pdf', label: 'Add a PDF', kind: 'files' }],
    en: { title: 'Summarise a PDF into a one-pager', subtitle: 'Key points, numbers and what to do next', prompt: 'Summarise this PDF into a one-page brief: key findings, the important numbers and what it means for us.', sample: 'Use a sample report' },
    zh: { title: '把 PDF 浓缩成一页', subtitle: '要点、关键数字和下一步', prompt: '把这份 PDF 总结成一页简报：主要发现、重要数字以及对我们的意义。', sample: '使用示例报告' },
    sample: 'pdf',
    plan: {
      title: { en: 'One-pager: Remote Work Survey 2026', zh: '一页摘要：2026 远程办公调查' },
      steps: [
        { en: 'Read the 2-page report', zh: '阅读 2 页报告', kind: 'read', count: 2, source: 'file' },
        { en: 'Pick the key findings and numbers', zh: '挑出主要发现和数字', kind: 'analyze', count: 1 },
        { en: 'Write the one-pager', zh: '撰写一页摘要', kind: 'write', count: 0.4 },
        { en: 'Build One-pager.pdf', zh: '生成 一页摘要.pdf', kind: 'render', count: 1 },
      ],
      outputs: [{ kind: 'pdf', name: { en: 'One-pager.pdf', zh: '一页摘要.pdf' } }],
    },
  },
  {
    id: 'clean-csv',
    category: 'spreadsheets',
    icon: 'sparkles',
    outputs: ['xlsx'],
    workTypes: ['spreadsheets'],
    inputs: [{ key: 'csv', label: 'Add a CSV or Excel file', kind: 'files' }],
    en: { title: 'Clean up a messy CSV', subtitle: 'Fix names, emails, phones, remove duplicates', prompt: 'Clean up this contact list: fix capitalisation, normalise emails and phone numbers, and remove duplicates. Note what you changed.', sample: 'Use a sample contact list' },
    zh: { title: '清理杂乱的 CSV', subtitle: '修正姓名、邮箱、电话并去重', prompt: '清理这份联系人列表：修正大小写，统一邮箱和电话格式，删除重复项，并说明改动。', sample: '使用示例联系人' },
    sample: 'messy_csv',
    plan: {
      title: { en: 'Clean contact list', zh: '清理联系人列表' },
      steps: [
        { en: 'Read the contact list', zh: '读取联系人列表', kind: 'read', count: 1, source: 'file' },
        { en: 'Fix names, emails and phones', zh: '修正姓名、邮箱和电话', kind: 'analyze', count: 1 },
        { en: 'Remove duplicates', zh: '删除重复项', kind: 'analyze', count: 1 },
        { en: 'Build Contacts-clean.xlsx', zh: '生成 联系人.xlsx', kind: 'render', count: 1 },
      ],
      outputs: [{ kind: 'xlsx', name: { en: 'Contacts-clean.xlsx', zh: '联系人.xlsx' } }],
    },
  },
  {
    id: 'pipeline-summary',
    category: 'sales',
    icon: 'chart',
    outputs: ['xlsx', 'pdf'],
    workTypes: ['spreadsheets', 'research'],
    inputs: [{ key: 'sheet', label: 'Add your pipeline export', kind: 'files' }],
    en: { title: 'Sales pipeline summary', subtitle: 'Totals by stage and owner, weighted forecast', prompt: 'Summarise this sales pipeline: totals by stage and owner, the weighted forecast for this quarter, and the deals to chase this week.', sample: 'Use a sample pipeline' },
    zh: { title: '销售管道汇总', subtitle: '按阶段和负责人汇总，加权预测', prompt: '汇总这份销售管道：按阶段和负责人的合计、本季度加权预测，以及本周要跟进的交易。', sample: '使用示例管道' },
    sample: 'pipeline',
    plan: {
      title: { en: 'Pipeline summary', zh: '销售管道汇总' },
      steps: [
        { en: 'Read the pipeline (12 deals)', zh: '读取管道（12 笔交易）', kind: 'read', count: 1, source: 'file' },
        { en: 'Total by stage and owner', zh: '按阶段和负责人汇总', kind: 'analyze', count: 1 },
        { en: 'Work out the weighted forecast', zh: '计算加权预测', kind: 'analyze', count: 1 },
        { en: 'Build Pipeline.xlsx with a chart', zh: '生成带图表的 管道.xlsx', kind: 'render', count: 1 },
        { en: 'Write a one-page summary', zh: '撰写一页汇总', kind: 'write', count: 0.4 },
      ],
      outputs: [
        { kind: 'xlsx', name: { en: 'Pipeline.xlsx', zh: '管道.xlsx' } },
        { kind: 'pdf', name: { en: 'Pipeline-summary.pdf', zh: '管道汇总.pdf' } },
      ],
    },
  },
  {
    id: 'budget',
    category: 'spreadsheets',
    icon: 'table',
    outputs: ['xlsx'],
    workTypes: ['spreadsheets'],
    en: { title: 'Monthly budget from a list', subtitle: 'Categories, totals and what is left', prompt: 'Make a monthly budget spreadsheet from this list of income and costs, with categories, totals and what is left at the end of the month: ' },
    zh: { title: '按清单做月度预算', subtitle: '分类、合计和结余', prompt: '根据这份收入和支出清单做一张月度预算表，包含分类、合计和月底结余：' },
    typical: 8,
  },
  {
    id: 'invoice',
    category: 'admin',
    icon: 'doc',
    outputs: ['pdf'],
    workTypes: ['writing', 'spreadsheets'],
    en: { title: 'Invoice from notes', subtitle: 'A clean PDF invoice with totals', prompt: 'Make a PDF invoice from these notes, with line items, totals and payment terms.', sample: 'Use sample notes' },
    zh: { title: '根据笔记开发票', subtitle: '带合计的清晰 PDF 发票', prompt: '根据这些笔记生成一张 PDF 发票，包含明细、合计和付款条款。', sample: '使用示例笔记' },
    sample: 'invoice_notes',
    typical: 6,
  },
  {
    id: 'pitch-outline',
    category: 'slides',
    icon: 'slides',
    outputs: ['pptx'],
    workTypes: ['slides', 'other'],
    inputs: [{ key: 'idea', label: 'Company or idea', kind: 'text' }],
    en: { title: '10-slide pitch outline', subtitle: 'Problem, solution, market, plan', prompt: 'Make a 10-slide pitch deck for: ' },
    zh: { title: '10 页路演大纲', subtitle: '问题、方案、市场、计划', prompt: '为以下项目制作 10 页路演幻灯片：' },
    typical: 40,
  },
  {
    id: 'slides-from-pdf',
    category: 'slides',
    icon: 'slides',
    outputs: ['pptx'],
    workTypes: ['slides'],
    inputs: [{ key: 'pdf', label: 'Add a PDF', kind: 'files' }],
    en: { title: 'Slides from a PDF', subtitle: 'An 8-slide deck from a report', prompt: 'Turn this PDF into an 8-slide deck for a team meeting.', sample: 'Use a sample report' },
    zh: { title: '把 PDF 做成幻灯片', subtitle: '把报告做成 8 页演示', prompt: '把这份 PDF 做成一份用于团队会议的 8 页幻灯片。', sample: '使用示例报告' },
    sample: 'pdf',
    plan: {
      title: { en: 'Deck: Remote Work Survey 2026', zh: '幻灯片：2026 远程办公调查' },
      steps: [
        { en: 'Read the 2-page report', zh: '阅读 2 页报告', kind: 'read', count: 2, source: 'file' },
        { en: 'Pick one idea per slide', zh: '每页一个要点', kind: 'analyze', count: 1 },
        { en: 'Draw a chart of the key numbers', zh: '为关键数字绘制图表', kind: 'analyze', count: 1 },
        { en: 'Write 8 slides', zh: '撰写 8 页内容', kind: 'write', count: 0.6 },
        { en: 'Build Survey-deck.pptx', zh: '生成 调查.pptx', kind: 'render', count: 1 },
      ],
      outputs: [{ kind: 'pptx', name: { en: 'Survey-deck.pptx', zh: '调查.pptx' } }],
    },
  },
  {
    id: 'update-deck',
    category: 'slides',
    icon: 'slides',
    outputs: ['pptx'],
    workTypes: ['slides'],
    en: { title: 'Weekly update deck', subtitle: 'Wins, numbers, risks, next steps', prompt: 'Make a 6-slide weekly update deck from these notes: wins, key numbers, risks and next steps: ' },
    zh: { title: '每周进展幻灯片', subtitle: '成果、数据、风险和下一步', prompt: '根据这些笔记做 6 页每周进展幻灯片：成果、关键数据、风险和下一步：' },
    typical: 25,
  },
  {
    id: 'one-page-proposal',
    category: 'writing',
    icon: 'doc',
    outputs: ['docx'],
    workTypes: ['writing', 'other'],
    en: { title: 'One-page proposal', subtitle: 'Scope, timeline and price in Word', prompt: 'Write a one-page proposal in Word for this project, with scope, timeline, price and next steps: ' },
    zh: { title: '一页提案', subtitle: 'Word 格式：范围、时间和价格', prompt: '为这个项目写一页 Word 提案，包含范围、时间表、价格和下一步：' },
    typical: 12,
  },
  {
    id: 'cold-email',
    category: 'sales',
    icon: 'mail',
    outputs: ['docx'],
    workTypes: ['writing'],
    en: { title: 'Cold email sequence', subtitle: '3 emails with subject lines', prompt: 'Write a 3-email cold outreach sequence with subject lines for: ' },
    zh: { title: '陌生开发邮件序列', subtitle: '3 封邮件，附标题', prompt: '为以下对象写 3 封陌生开发邮件，并附邮件标题：' },
    typical: 10,
  },
  {
    id: 'job-description',
    category: 'writing',
    icon: 'people',
    outputs: ['docx'],
    workTypes: ['writing'],
    en: { title: 'Job description', subtitle: 'Role, responsibilities, requirements', prompt: 'Write a job description in Word for this role: ' },
    zh: { title: '职位描述', subtitle: '职责、要求和福利', prompt: '为这个职位写一份 Word 职位描述：' },
    typical: 8,
  },
  {
    id: 'weekly-status',
    category: 'writing',
    icon: 'list',
    outputs: ['docx'],
    workTypes: ['writing'],
    en: { title: 'Weekly status report', subtitle: 'From rough notes to a tidy report', prompt: 'Turn these notes into a weekly status report with done, in progress, blocked and next week: ' },
    zh: { title: '每周状态报告', subtitle: '把零散笔记整理成报告', prompt: '把这些笔记整理成每周状态报告：已完成、进行中、受阻和下周计划：' },
    typical: 10,
  },
  {
    id: 'meeting-actions',
    category: 'writing',
    icon: 'checklist',
    outputs: ['docx'],
    workTypes: ['writing'],
    en: { title: 'Action list from meeting notes', subtitle: 'Owners, dates and decisions', prompt: 'Turn these meeting notes into a list of decisions and actions with owners and due dates: ' },
    zh: { title: '会议纪要转行动清单', subtitle: '负责人、日期和决定', prompt: '把这些会议笔记整理成决定和行动清单，标明负责人和截止日期：' },
    typical: 6,
  },
  {
    id: 'account-research',
    category: 'sales',
    icon: 'search',
    outputs: ['pdf'],
    workTypes: ['research'],
    en: { title: 'Account research for a sales call', subtitle: 'Priorities, people and an opening angle', prompt: 'Research this account before my sales call: their priorities, recent news, likely buyers and a good opening angle: ' },
    zh: { title: '销售拜访前的客户调研', subtitle: '重点、人物和切入点', prompt: '在销售拜访前调研这个客户：他们的重点、近期新闻、可能的决策人和一个好的切入点：' },
    typical: 30,
  },
  {
    id: 'candidate-shortlist',
    category: 'spreadsheets',
    icon: 'people',
    outputs: ['xlsx'],
    workTypes: ['spreadsheets', 'writing'],
    inputs: [{ key: 'cvs', label: 'Add CVs', kind: 'files' }],
    en: { title: 'Candidate shortlist from CVs', subtitle: 'Scored against your role, in Excel', prompt: 'Score these CVs for an Operations Manager role (team leadership, Excel/SQL, logistics experience) and make a ranked shortlist with reasons.', sample: 'Use sample CVs' },
    zh: { title: '根据简历筛选候选人', subtitle: '按岗位要求打分，输出 Excel', prompt: '针对运营经理岗位（团队管理、Excel/SQL、物流经验）给这些简历打分，并生成附理由的排名清单。', sample: '使用示例简历' },
    sample: 'cvs',
    plan: {
      title: { en: 'Shortlist for Operations Manager', zh: '运营经理候选人清单' },
      steps: [
        { en: 'Read 3 CVs', zh: '阅读 3 份简历', kind: 'read', count: 3, source: 'file' },
        { en: 'Score each against the role', zh: '按岗位要求逐一打分', kind: 'analyze', count: 1 },
        { en: 'Build Shortlist.xlsx', zh: '生成 候选人清单.xlsx', kind: 'render', count: 1 },
      ],
      outputs: [{ kind: 'xlsx', name: { en: 'Shortlist.xlsx', zh: '候选人清单.xlsx' } }],
    },
  },
  {
    id: 'listing-description',
    category: 'sales',
    icon: 'photo',
    outputs: ['docx'],
    workTypes: ['writing'],
    inputs: [{ key: 'photos', label: 'Add listing photos', kind: 'files' }],
    en: { title: 'Listing description from photos', subtitle: 'For a property or product listing', prompt: 'Write a listing description from these photos: a headline, a 150-word description and 6 feature bullets.' },
    zh: { title: '根据照片写房源/商品描述', subtitle: '标题、描述和卖点', prompt: '根据这些照片写一段房源或商品描述：一个标题、150 字描述和 6 个卖点。' },
    typical: 8,
  },
  {
    id: 'follow-up-email',
    category: 'sales',
    icon: 'mail',
    outputs: ['md'],
    workTypes: ['writing'],
    en: { title: 'Follow-up after a meeting', subtitle: 'A short recap email with next steps', prompt: 'Write a short follow-up email after my meeting, recapping what we agreed and the next steps: ' },
    zh: { title: '会后跟进邮件', subtitle: '简短回顾和下一步', prompt: '写一封简短的会后跟进邮件，回顾我们达成的共识和下一步：' },
    typical: 5,
  },
  {
    id: 'travel-itinerary',
    category: 'admin',
    icon: 'map',
    outputs: ['pdf', 'xlsx'],
    workTypes: ['other'],
    en: { title: 'Travel itinerary with costs', subtitle: 'Day by day, with a cost sheet', prompt: 'Plan a day-by-day itinerary with estimated costs for this trip: ' },
    zh: { title: '带费用的行程', subtitle: '每日安排和费用表', prompt: '为这次旅行规划每日行程并估算费用：' },
    typical: 30,
  },
  {
    id: 'compare-quotes',
    category: 'admin',
    icon: 'table',
    outputs: ['xlsx'],
    workTypes: ['spreadsheets', 'other'],
    inputs: [{ key: 'quotes', label: 'Add quotes or offers', kind: 'files' }],
    en: { title: 'Compare quotes or offers', subtitle: 'Side by side, with the catch in each', prompt: 'Compare these quotes side by side: price, what is included, terms and the catch in each, and recommend one.' },
    zh: { title: '对比报价或方案', subtitle: '并排对比，指出各自的坑', prompt: '并排对比这些报价：价格、包含内容、条款和各自的坑，并推荐一个。' },
    typical: 10,
  },
  {
    id: 'press-announcement',
    category: 'writing',
    icon: 'megaphone',
    outputs: ['docx'],
    workTypes: ['writing'],
    en: { title: 'Announcement draft', subtitle: 'A launch post or press note', prompt: 'Draft a short announcement (headline, 3 paragraphs, a quote) for: ' },
    zh: { title: '公告草稿', subtitle: '发布帖子或新闻稿', prompt: '为以下内容起草一份简短公告（标题、三段正文、一句引语）：' },
    typical: 8,
  },
];

export const STARTERS: Record<WorkType, string[]> = {
  research: ['market-brief', 'competitor-table', 'pdf-one-pager'],
  spreadsheets: ['expense-sheet', 'pipeline-summary', 'clean-csv'],
  slides: ['slides-from-pdf', 'pitch-outline', 'update-deck'],
  writing: ['one-page-proposal', 'pdf-one-pager', 'weekly-status'],
  other: ['expense-sheet', 'market-brief', 'slides-from-pdf'],
};

export type TemplateDef = Def;

function textFor(d: Def, locale: Locale): Text {
  return locale === 'zh-Hans' ? d.zh : d.en;
}

export function templatePlan(d: Def, locale: Locale) {
  if (!d.plan) return null;
  const zh = locale === 'zh-Hans';
  return {
    title: zh ? d.plan.title.zh : d.plan.title.en,
    steps: d.plan.steps.map((s, i) => ({ id: `s${i + 1}`, title: zh ? s.zh : s.en, kind: s.kind, count: s.count, source: s.source ?? null })),
    outputs: d.plan.outputs.map((o) => ({ kind: o.kind, name: zh ? o.name.zh : o.name.en })),
  };
}

export class TemplateCatalog {
  private sampleCache = new Map<string, { name: string; data: Buffer }[]>();

  constructor(private readonly fonts: FontPaths) {}

  get(id: string): Def | undefined {
    return DEFS.find((d) => d.id === id);
  }

  all(): Def[] {
    return DEFS;
  }

  view(d: Def, locale: Locale): Template {
    const t = textFor(d, locale);
    const plan = templatePlan(d, locale);
    const typical = d.typical ?? (plan ? Math.round((estimate(plan.steps, 'auto').creditsLow + estimate(plan.steps, 'auto').creditsHigh) / 2) : 10);
    return {
      id: d.id,
      title: t.title,
      subtitle: t.subtitle,
      category: d.category,
      prompt: t.prompt,
      inputs: d.inputs ?? [],
      outputs: d.outputs,
      typicalCredits: typical,
      sample: d.sample ? { label: t.sample ?? (locale === 'zh-Hans' ? '使用示例' : 'Use a sample') } : null,
      workTypes: d.workTypes,
      icon: d.icon,
    };
  }

  list(locale: Locale, workType?: WorkType | null): Template[] {
    const order = workType ? STARTERS[workType] : [];
    const ranked = [...DEFS].sort((a, b) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      if (ia !== ib) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      const wa = workType && a.workTypes.includes(workType) ? 0 : 1;
      const wb = workType && b.workTypes.includes(workType) ? 0 : 1;
      return wa - wb;
    });
    return ranked.map((d) => this.view(d, locale));
  }

  samplePrompt(d: Def, locale: Locale): string {
    if (d.samplePrompt) return locale === 'zh-Hans' ? d.samplePrompt.zh : d.samplePrompt.en;
    return textFor(d, locale).prompt;
  }

  async sampleFiles(d: Def): Promise<{ name: string; data: Buffer }[]> {
    if (!d.sample || d.sample === 'topic') return [];
    const cached = this.sampleCache.get(d.sample);
    if (cached) return cached;
    let files: { name: string; data: Buffer }[];
    switch (d.sample) {
      case 'receipts':
        files = sampleReceipts(this.fonts);
        break;
      case 'pipeline':
        files = [{ name: 'pipeline-export.csv', data: Buffer.from(SAMPLE_PIPELINE_CSV) }];
        break;
      case 'messy_csv':
        files = [{ name: 'contacts.csv', data: Buffer.from(SAMPLE_MESSY_CSV) }];
        break;
      case 'invoice_notes':
        files = [{ name: 'invoice-notes.txt', data: Buffer.from(SAMPLE_INVOICE_NOTES) }];
        break;
      case 'cvs':
        files = SAMPLE_CVS.map((c) => ({ name: c.name, data: Buffer.from(c.text) }));
        break;
      case 'pdf':
        files = [await samplePdf(this.fonts)];
        break;
    }
    this.sampleCache.set(d.sample, files);
    return files;
  }
}
