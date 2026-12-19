// Reads the official PaddleOCR model archives, which bundle each model with its config.
export function readTar(bytes: Uint8Array) {
  const files = new Map<string, Uint8Array>()
  let offset = 0
  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512)
    if (header[0] === 0) break
    const name = new TextDecoder().decode(header.subarray(0, 100)).replace(/\0.*$/s, '')
    const size = parseInt(new TextDecoder().decode(header.subarray(124, 136)).replace(/\0.*$/s, '').trim() || '0', 8)
    files.set(name.split('/').pop()!, bytes.slice(offset + 512, offset + 512 + size))
    offset += 512 + Math.ceil(size / 512) * 512
  }
  return files
}

// Reads the character list from a recognition model's inference.yml.
export function readDictionary(yaml: string) {
  const lines = yaml.split(/\r?\n/)
  const start = lines.findIndex(line => line.trim() === 'character_dict:')
  const characters: string[] = []
  for (const line of lines.slice(start + 1)) {
    const match = /^\s*- (.*)$/.exec(line)
    if (!match) break
    const value = match[1]
    if (value.startsWith("'")) characters.push(value.slice(1, -1).replaceAll("''", "'"))
    else if (value.startsWith('"')) characters.push(JSON.parse(value))
    else characters.push(value)
  }
  return characters
}
