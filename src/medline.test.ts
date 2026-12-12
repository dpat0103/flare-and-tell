// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { refresh } from '../scripts/medline'
import reviewed from './medline.json'

const xml = `<nlmSearchResult><term>eczema</term><list>
  <document url="https://example.org/other"/>
  <document url="https://medlineplus.gov/eczema.html">
    <content name="title">&lt;span class="qt0"&gt;Eczema&lt;/span&gt;</content>
    <content name="altTitle">Atopic Dermatitis</content><content name="altTitle">Dermatitis</content>
    <content name="FullSummary">Ignored</content>
  </document></list></nlmSearchResult>`
const parse = (text: string) => new DOMParser().parseFromString(text, 'text/xml')

it('normalizes only the reviewed fields from a fixed request', async () => {
  const request = vi.fn().mockResolvedValue(new Response(xml))
  const result = await refresh(parse, request)
  expect(request).toHaveBeenCalledWith('https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&term=eczema',
    expect.objectContaining({ redirect: 'error', signal: expect.anything() }))
  expect(result).toEqual({ ...reviewed, checked: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) })
})

it('produces no candidate on upstream failure, malformed XML, unexpected URLs or markup', async () => {
  await expect(refresh(parse, vi.fn().mockRejectedValue(new Error('offline')))).rejects.toThrow()
  for (const response of [new Response('', { status: 503 }), new Response('<bad>'),
    new Response(xml.replace('.gov/', '.gov.example/')), new Response(xml.replace('Atopic', '&lt;b&gt;'))]) {
    await expect(refresh(parse, vi.fn().mockResolvedValue(response))).rejects.toThrow()
  }
})
