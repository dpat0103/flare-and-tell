import { jsPDF } from 'jspdf'
import fontUrl from './assets/NotoSans-Regular.ttf'
import { categories } from './records'
import type { TimelineEntry } from './records'
import { snapshotHeading, snapshotScope } from './visitReport'
import type { VisitReport } from './visitReport'

const fontFile = 'NotoSans-Regular.ttf'
type FontWithGlyphs = { characterToGlyph: (code: number) => number }

async function fontData(): Promise<string> {
  const response = await fetch(fontUrl)
  if (!response.ok) throw new Error('PDF font unavailable')
  const blob = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => {
      const url = String(reader.result)
      resolve(url.slice(url.indexOf(',') + 1))
    }
    reader.readAsDataURL(blob)
  })
}

export async function renderVisitPdf(report: VisitReport) {
  const pdf = new jsPDF({ unit: 'pt', format: 'letter', compress: true, putOnlyUsedFonts: true })
  pdf.addFileToVFS(fontFile, await fontData())
  pdf.addFont(fontFile, 'NotoSans', 'normal')
  pdf.setFont('NotoSans')
  pdf.setProperties({ title: report.title, creator: 'Flare & Tell' })

  const glyphs = pdf.getFont().metadata as FontWithGlyphs
  const margin = 48
  const width = pdf.internal.pageSize.getWidth() - margin * 2
  const bottom = pdf.internal.pageSize.getHeight() - 64
  let y = 54

  function ensureRoom(height: number) {
    if (y + height <= bottom) return
    pdf.addPage()
    y = 54
  }

  function write(text: string, fontSize: number, color: string) {
    const printable = text.replaceAll('\r\n', '\n').replaceAll('\t', '    ')
    for (const char of printable) {
      const code = char.codePointAt(0) ?? 0
      if (char !== '\n' && (code > 0xffff || !glyphs.characterToGlyph(code))) {
        const error = new Error('Unsupported PDF character')
        error.name = 'UnsupportedPdfCharacters'
        throw error
      }
    }
    pdf.setFontSize(fontSize)
    pdf.setTextColor(color)
    const height = fontSize * 1.43
    for (const line of pdf.splitTextToSize(printable, width) as string[]) {
      ensureRoom(height)
      pdf.text(line, margin, y)
      y += height
    }
  }

  function heading(text: string) {
    ensureRoom(65)
    y += 8
    write(text, 15, '#593d73')
    y += 4
  }

  function writeEntry(item: TimelineEntry) {
    ensureRoom(45)
    write(item.title, 12, '#282331')
    write(categories[item.event.category] + ' · ' + item.date, 10, '#5d5565')
    for (const { label, value } of item.details) write(label + '  ' + value, 10, '#282331')
    if (item.event.notes) write(item.event.notes, 10, '#282331')
    y += 11
  }

  write(report.title, 23, '#282331')
  write(report.range, 11, '#5d5565')
  y += 10
  if (report.dated.length) {
    heading('Timeline entries')
    report.dated.forEach(writeEntry)
  }
  if (report.undated.length) {
    heading('Entries with unknown dates')
    report.undated.forEach(writeEntry)
  }
  if (report.products.length) {
    heading(snapshotHeading)
    write(snapshotScope, 10, '#5d5565')
    y += 8
    for (const product of report.products) {
      ensureRoom(60)
      write(product.label, 12, '#282331')
      write(product.status + ' · ' + product.timing, 10, '#5d5565')
      y += 11
    }
  }
  if (report.questions.length) {
    heading('Questions for my clinician')
    for (const { text } of report.questions) {
      write(text, 11, '#282331')
      y += 8
    }
  }
  const pageCount = pdf.getNumberOfPages()
  for (let page = 1; page <= pageCount; page++) {
    pdf.setPage(page)
    pdf.setFontSize(9)
    pdf.setTextColor('#5d5565')
    pdf.text('Flare & Tell · Self-reported observations', margin, bottom + 34)
    pdf.text(page + ' / ' + pageCount, margin + width, bottom + 34, { align: 'right' })
  }
  return pdf.output('blob')
}
