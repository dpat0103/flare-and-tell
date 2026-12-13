import { writeFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'
import { refresh } from './medline.ts'

const candidate = await refresh(xml => new JSDOM(xml, { contentType: 'text/xml' }).window.document)
await writeFile('medline.json.local', JSON.stringify(candidate, null, 2) + '\n')
