const endpoint = 'https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&term=eczema'
const url = 'https://medlineplus.gov/eczema.html'

export async function refresh(parse: (xml: string) => Document, request = fetch) {
  const response = await request(endpoint, { redirect: 'error', signal: AbortSignal.timeout(10000) })
  if (!response.ok) throw new Error('Topic request failed')
  const xml = await response.text()
  if (xml.length > 1_000_000 || /<!DOCTYPE/i.test(xml)) throw new Error('Unexpected XML')
  const doc = parse(xml)
  const matches = doc.querySelectorAll('nlmSearchResult > list > document[url="' + url + '"]')
  const topic = matches[0]
  if (doc.querySelector('nlmSearchResult > term')?.textContent !== 'eczema' || !topic || matches.length !== 1) {
    throw new Error('Expected one canonical eczema topic')
  }
  const fields = (name: string) => {
    return Array.from(topic.querySelectorAll(':scope > content[name="' + name + '"]'), (field) => {
      const text = field.textContent?.trim().replace(/^<span class="qt\d+">([^<>]+)<\/span>$/, '$1')
      if (field.children.length || !text || !/^[A-Za-z][A-Za-z -]{0,79}$/.test(text)) throw new Error('Unexpected metadata')
      return text
    })
  }
  const titles = fields('title')
  const aliases = fields('altTitle')
  if (titles.length !== 1 || titles[0] !== 'Eczema' || !aliases.length || new Set(aliases).size !== aliases.length) {
    throw new Error('Check the topic title and aliases')
  }
  return {
    provider: 'MedlinePlus · National Library of Medicine',
    term: 'eczema', url, title: titles[0], aliases, checked: new Date().toISOString().slice(0, 10),
  }
}
