/**
 * 品牌配置：整套手册源码由同一份内容驱动，通过 BRAND 环境变量切换品牌线。
 *   BRAND=zy  智屿 Ai+ERP（默认，对应 sns_zy_v1 分支）
 *   BRAND=sns 数脑思 Ai+ERP（对应 main_sns_v1 分支）
 *
 * 新增品牌时只需在此追加一项，并在 tools/rebrand-images.py 的 BRANDS 里补同样的文字配置。
 */
export type BrandKey = 'zy' | 'sns'

export interface Brand {
  key: BrandKey
  /** 中文品牌全名，用于正文「柠檬ERP」的位置 */
  name: string
  /** 英文品牌全名，用于正文「Lemon ERP」的位置 */
  nameEn: string
  /** 演示租户 / 示例公司名 */
  tenant: string
  /** 主题色中文名（原「柠檬黄」） */
  colorName: string
  /** 初始密码 */
  initialPassword: string
  /** 在线演示地址 */
  demoUrl: string
  /** 部署路径前缀 */
  base: string
  /** 浏览器标题后缀 */
  title: string
  description: string
}

export const BRANDS: Record<BrandKey, Brand> = {
  zy: {
    key: 'zy',
    name: '智屿 Ai+ERP',
    nameEn: 'ZY Ai+ERP',
    tenant: '智屿科技',
    colorName: '智屿黄',
    initialPassword: 'Init@2026!Pwd',
    demoUrl: 'http://223.85.215.170:19810',
    base: '/manual/',
    title: '智屿 Ai+ERP 用户手册',
    description:
      '智屿 Ai+ERP 用户手册：覆盖采购、销售、仓储、生产、质量、财务、客户关系、人力、项目与经营分析等全部业务模块的操作指引'
  },
  sns: {
    key: 'sns',
    name: '数脑思 Ai+ERP',
    nameEn: 'SnS Ai+ERP',
    tenant: '数脑思科技',
    colorName: '数脑思黄',
    initialPassword: 'Init@2026!Pwd',
    demoUrl: 'http://223.85.215.170:19810',
    base: '/manual/',
    title: '数脑思 Ai+ERP 用户手册',
    description:
      '数脑思 Ai+ERP 用户手册：覆盖采购、销售、仓储、生产、质量、财务、客户关系、人力、项目与经营分析等全部业务模块的操作指引'
  }
}

const current = (process.env.BRAND || 'zy') as BrandKey

export const BRAND: Brand = BRANDS[current] ?? BRANDS.zy
