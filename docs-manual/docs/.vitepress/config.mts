import { defineConfig, type DefaultTheme } from 'vitepress'
import fs from 'node:fs'
import path from 'node:path'
import { fileTree } from './fileTree'
import { withMermaid } from 'vitepress-plugin-mermaid'
import { BRAND } from './brand'

const DOCS = path.resolve(__dirname, '..')

/** 用户手册各章节：目录 → 标题，顺序即侧边栏顺序 */
const MANUAL: [string, string][] = [
  ['guide', '入门'],
  ['scm', '供应链管理'],
  ['wms', '仓库管理'],
  ['mes', '生产制造'],
  ['qms', '质量管理'],
  ['fin', '财务管理'],
  ['crm', '客户关系'],
  ['pm', '项目管理'],
  ['hr', '人力资源'],
  ['bi', '商务智能'],
  ['ai', '智能（AI）'],
  ['workflow', '流程中心'],
  ['portal', '供应商与经销商门户'],
  ['mobile', '移动作业'],
  ['miniapp', '微信小程序'],
  ['system', '系统管理'],
  ['monitor', '系统监控'],
  ['faq', '常见问题']
]

/** 读取页面 frontmatter 的 order / title（没有 title 时取一级标题） */
function pageMeta(file: string) {
  const src = fs.readFileSync(file, 'utf-8')
  const fm = src.match(/^---\n([\s\S]*?)\n---/)
  const get = (k: string) =>
    fm?.[1].match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^['"]|['"]$/g, '')
  const h1 = src.match(/^#\s+(.+)$/m)?.[1].trim()
  return { order: Number(get('order') ?? 999), title: get('title') ?? h1 ?? path.basename(file, '.md') }
}

/** 按目录生成一个侧边栏分组：index.md 排第一，其余按 frontmatter order 排序 */
function group(dir: string, text: string, collapsed: boolean): DefaultTheme.SidebarItem | null {
  const abs = path.join(DOCS, dir)
  if (!fs.existsSync(abs)) return null
  const items = fs
    .readdirSync(abs)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ f, ...pageMeta(path.join(abs, f)) }))
    .sort((a, b) => (a.f === 'index.md' ? -1 : b.f === 'index.md' ? 1 : a.order - b.order))
    .map(({ f, title }) => ({
      text: f === 'index.md' && title === text ? '概述' : title,
      link: `/${dir}/${f === 'index.md' ? '' : f.replace(/\.md$/, '')}`
    }))
  return { text, items, collapsed }
}

const sidebar: DefaultTheme.SidebarItem[] = MANUAL.map(([dir, text], i) => group(dir, text, i > 0)).filter(
  (g): g is DefaultTheme.SidebarItem => !!g
)

// withMermaid：文档中的 ```mermaid 代码块渲染为流程图（只在用到的页面加载 mermaid）
export default withMermaid(
  defineConfig({
    lang: 'zh-CN',
    title: BRAND.title,
    description: BRAND.description,
    base: BRAND.base,
    cleanUrls: true,
    lastUpdated: false,
    head: [
      ['link', { rel: 'icon', href: `${BRAND.base}logo.svg` }],
      [
        'meta',
        {
          name: 'keywords',
          content: `${BRAND.name},${BRAND.nameEn},ERP,ERP系统,进销存,生产管理,MES,WMS,仓库管理,财务软件,CRM,人力资源,HR,项目管理,BI,审批流,微信小程序`
        }
      ],
      ['meta', { name: 'robots', content: 'noindex, nofollow' }]
    ],
    markdown: { image: { lazyLoading: true }, config: (md) => fileTree(md) },
    // 首页 hero 由品牌配置注入，index.md 只保留 layout: home
    transformPageData(pageData) {
      if (pageData.relativePath === 'index.md') {
        pageData.frontmatter.layout = 'home'
        pageData.frontmatter.hero = {
          name: BRAND.name,
          text: '用户手册',
          tagline: '采购、销售、仓储、生产、质量、财务、客户、人力、项目与经营分析，一套系统全部打通',
          image: { src: '/logo.svg', alt: BRAND.name },
          actions: [
            { theme: 'brand', text: '开始阅读', link: '/guide/' },
            { theme: 'alt', text: '在线演示', link: BRAND.demoUrl }
          ]
        }
      }
    },
    themeConfig: {
      logo: '/logo.svg',
      siteTitle: BRAND.name,
      nav: [
        { text: '首页', link: '/' },
        {
          text: '用户手册',
          link: '/guide/',
          activeMatch:
            '^/(guide|scm|wms|mes|qms|fin|crm|pm|hr|bi|ai|workflow|portal|mobile|miniapp|system|monitor|faq)/'
        },
        { text: '在线演示', link: BRAND.demoUrl }
      ],
      sidebar,
      outline: { level: [2, 3], label: '本页目录' },
      search: {
        provider: 'local',
        options: {
          translations: {
            button: { buttonText: '搜索', buttonAriaLabel: '搜索' },
            modal: {
              noResultsText: '没有找到相关结果',
              resetButtonTitle: '清除查询',
              footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' }
            }
          }
        }
      },
      docFooter: { prev: '上一页', next: '下一页' },
      darkModeSwitchLabel: '外观',
      lightModeSwitchTitle: '切换到浅色模式',
      darkModeSwitchTitle: '切换到深色模式',
      sidebarMenuLabel: '菜单',
      returnToTopLabel: '回到顶部',
      notFound: { title: '页面不存在', quote: '你访问的页面不存在或已被移动。', linkText: '返回首页' },
      footer: {
        message: `${BRAND.name} 用户手册 · 使用中遇到问题请联系系统管理员`,
        copyright: `Copyright © 2026 ${BRAND.tenant}`
      }
    },
    // 字体与页面一致，否则测量的文字宽度与实际不符，节点中的文字会被截掉；换行在图中用 <br/> 控制
    mermaid: {
      fontFamily:
        '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      flowchart: { htmlLabels: true, curve: 'basis', wrappingWidth: 480, padding: 12, nodeSpacing: 36, rankSpacing: 48 }
    }
  })
)
