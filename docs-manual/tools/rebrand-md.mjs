/**
 * Markdown 品牌化：把上游（柠檬 ERP）文案改写为指定品牌。
 * 用法：node tools/rebrand-md.mjs [zy|sns] [--check]
 *   --check  只统计将要发生的替换，不写回文件
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DOCS = path.resolve(__dirname, '../docs')

const BRANDS = {
  zy: {
    name: '智屿 Ai+ERP',
    nameEn: 'ZY Ai+ERP',
    tenant: '智屿科技',
    colorName: '智屿黄',
    initialPassword: 'Init@2026!Pwd',
    demoUrl: 'http://223.85.215.170:19810'
  },
  sns: {
    name: '数脑思 Ai+ERP',
    nameEn: 'SnS Ai+ERP',
    tenant: '数脑思科技',
    colorName: '数脑思黄',
    initialPassword: 'Init@2026!Pwd',
    demoUrl: 'http://223.85.215.170:19810'
  }
}

const args = process.argv.slice(2)
const key = args.find((a) => a === 'zy' || a === 'sns') || 'zy'
const checkOnly = args.includes('--check')
const B = BRANDS[key]

/**
 * 替换规则，按顺序执行。前几条是等义替换；后几条是「上游开源语境」改写成私有化语境。
 */
const RULES = [
  // 品牌名：先长后短，避免只替换一半
  [/柠檬ERP/g, B.name],
  [/Lemon ERP/g, B.nameEn],
  [/LEMON ERP/g, B.nameEn],
  [/LemonERP/g, B.nameEn],
  [/柠檬科技/g, B.tenant],
  [/柠檬黄/g, B.colorName],
  [/Lemon@123/g, B.initialPassword],
  [/https:\/\/erp\.dqq\.me/g, B.demoUrl],
  // 开源 / 源码 / 授权表述（私有化产品不对外宣称开源）
  [/真正 ?100% ?开源、?无功能限制的 ERP 系统/g, '一体化企业资源计划系统'],
  [/真正 ?100% ?开源的 ERP/g, '一体化 ERP'],
  [/100% ?开源、?无功能限制/g, '功能完整、部署可控'],
  [/全部功能、?全部源码开放，?没有商业版、?没有功能限制，?Apache-2\.0 免费商用。/g, '功能完整、部署可控，支持私有化部署与二次开发。'],
  [/Apache-2\.0 ?免费商用/g, '支持私有化部署'],
  [/Apache-2\.0/g, ''],
  [/源码开放/g, '支持私有化部署'],
  [/开源协议|开源许可证/g, '授权协议'],
  [/本手册中介绍的全部功能都在 \[GitHub\]\([^)]*\) 上以开源方式提供[^。]*。/g, '本手册介绍的功能均已包含在当前交付版本中，如需新增能力请联系实施服务人员。'],
  [/\[GitHub Issues\]\([^)]*\)/g, '系统管理员'],
  [/\[GitHub\]\([^)]*\)|GitHub/g, '官方渠道'],
  // 上游仓库的发行链接、issue 链接统一去掉，避免把客户引到上游
  [/https:\/\/github\.com\/[A-Za-z0-9_\-./#]+/g, '#'],
  // docs 里引用上游「dev 分支」的修复说明，改为中性表述
  [/ERP 的 `dev` 分支（\[#\d+\]\([^)]*\)）/g, '当前版本'],
  [/ERP 的 `dev` 分支已修复 \[#\d+\]\([^)]*\)/g, '当前版本已修复该问题'],
  [/\[问题 #\d+\]\([^)]*\) 的修复已提交到 `dev`。/g, '该问题在当前版本已修复。'],
  [/`dev` 分支的 \[#\d+ 修复\]\([^)]*\)/g, '当前版本的修复']
]

function walk(dir) {
  const out = []
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name)
    const st = fs.statSync(p)
    if (st.isDirectory()) out.push(...walk(p))
    else if (name.endsWith('.md')) out.push(p)
  }
  return out
}

const files = walk(DOCS)
let changed = 0
const hits = new Map()

for (const file of files) {
  const before = fs.readFileSync(file, 'utf-8')
  let after = before
  for (const [re, to] of RULES) {
    const m = after.match(re)
    if (m) {
      hits.set(re.source, (hits.get(re.source) || 0) + m.length)
      after = after.replace(re, to)
    }
  }
  if (after !== before) {
    changed++
    if (!checkOnly) fs.writeFileSync(file, after, 'utf-8')
  }
}

console.log(`brand=${key} files=${files.length} changed=${changed}${checkOnly ? ' (check only)' : ''}`)
for (const [re, n] of [...hits.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${n}\t${re}`)
