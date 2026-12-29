/** A PowerPoint file with one full-slide picture per page. */
import { zip } from './zip'

export interface Slide {
  png: Uint8Array
  width: number
  height: number
  /** Six hex digits, without the #. */
  background: string
}

const WIDTH = 12192000
const HEIGHT = 6858000

const NS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const TYPE = 'application/vnd.openxmlformats-officedocument'

const xml = (body: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${body}`
const rels = (...list: [type: string, target: string][]) =>
  xml(
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list
      .map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${type}" Target="${target}"/>`)
      .join('')}</Relationships>`,
  )

const TREE =
  '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>'

function theme(colours: string[]) {
  const names = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink']
  const scheme = names.map((n, i) => `<a:${n}><a:srgbClr val="${colours[i % colours.length]}"/></a:${n}>`).join('')
  const font = '<a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/>'
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
  const line = `<a:ln w="9525">${fill}</a:ln>`
  const effect = '<a:effectStyle><a:effectLst/></a:effectStyle>'
  return xml(
    `<a:theme ${NS} name="Sketchboard"><a:themeElements><a:clrScheme name="Sketchboard">${scheme}</a:clrScheme>` +
      `<a:fontScheme name="Sketchboard"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme>` +
      `<a:fmtScheme name="Sketchboard"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${line.repeat(3)}</a:lnStyleLst>` +
      `<a:effectStyleLst>${effect.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme>` +
      '</a:themeElements></a:theme>',
  )
}

function slideXml({ width, height, background }: Slide) {
  // As large as fits, in the middle
  const scale = Math.min(WIDTH / width, HEIGHT / height)
  const cx = Math.round(width * scale)
  const cy = Math.round(height * scale)
  return xml(
    `<p:sld ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${background}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>` +
      `<p:spTree>${TREE}<p:pic><p:nvPicPr><p:cNvPr id="2" name="Drawing"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>` +
      '<p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>' +
      `<p:spPr><a:xfrm><a:off x="${Math.round((WIDTH - cx) / 2)}" y="${Math.round((HEIGHT - cy) / 2)}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree></p:cSld></p:sld>',
  )
}

/** `colours` fill the theme: dark, light, then accents, as six hex digits. */
export function buildPptx(slides: Slide[], colours: string[]): Uint8Array<ArrayBuffer> {
  const override = (name: string, type: string) => `<Override PartName="/${name}" ContentType="${TYPE}.${type}+xml"/>`
  const types = xml(
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
      override('ppt/presentation.xml', 'presentationml.presentation.main') +
      override('ppt/slideMasters/slideMaster1.xml', 'presentationml.slideMaster') +
      override('ppt/slideLayouts/slideLayout1.xml', 'presentationml.slideLayout') +
      override('ppt/theme/theme1.xml', 'theme') +
      slides.map((_, i) => override(`ppt/slides/slide${i + 1}.xml`, 'presentationml.slide')).join('') +
      '</Types>',
  )
  const presentation = xml(
    `<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
      `<p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join('')}</p:sldIdLst>` +
      `<p:sldSz cx="${WIDTH}" cy="${HEIGHT}"/><p:notesSz cx="${HEIGHT}" cy="${WIDTH}"/></p:presentation>`,
  )
  const master = xml(
    `<p:sldMaster ${NS}><p:cSld><p:spTree>${TREE}</p:spTree></p:cSld>` +
      '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" ' +
      'accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
      '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>',
  )
  const layout = xml(`<p:sldLayout ${NS} type="blank"><p:cSld><p:spTree>${TREE}</p:spTree></p:cSld></p:sldLayout>`)

  return zip([
    { name: '[Content_Types].xml', data: types },
    { name: '_rels/.rels', data: rels(['officeDocument', 'ppt/presentation.xml']) },
    { name: 'ppt/presentation.xml', data: presentation },
    {
      name: 'ppt/_rels/presentation.xml.rels',
      data: rels(
        ['slideMaster', 'slideMasters/slideMaster1.xml'],
        ['theme', 'theme/theme1.xml'],
        ...slides.map((_, i): [string, string] => ['slide', `slides/slide${i + 1}.xml`]),
      ),
    },
    { name: 'ppt/theme/theme1.xml', data: theme(colours) },
    { name: 'ppt/slideMasters/slideMaster1.xml', data: master },
    {
      name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      data: rels(['slideLayout', '../slideLayouts/slideLayout1.xml'], ['theme', '../theme/theme1.xml']),
    },
    { name: 'ppt/slideLayouts/slideLayout1.xml', data: layout },
    { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: rels(['slideMaster', '../slideMasters/slideMaster1.xml']) },
    ...slides.flatMap((slide, i) => [
      { name: `ppt/slides/slide${i + 1}.xml`, data: slideXml(slide) },
      {
        name: `ppt/slides/_rels/slide${i + 1}.xml.rels`,
        data: rels(['slideLayout', '../slideLayouts/slideLayout1.xml'], ['image', `../media/image${i + 1}.png`]),
      },
      { name: `ppt/media/image${i + 1}.png`, data: slide.png },
    ]),
  ])
}
