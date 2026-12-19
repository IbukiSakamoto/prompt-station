function check(ok) {
  if (!ok) throw new Error('データ形式または挿入位置が不正です')
}
const valid = value => typeof value === 'string' && value.trim().length > 0
const unique = values => new Set(values).size === values.length

export function validate(data) {
  const {schemaVersion, categories, prompts} = data
  check(schemaVersion === 1 && Array.isArray(categories) && categories.length &&
    unique(categories) && categories.every(valid))
  check(Array.isArray(prompts) && prompts.length && unique(prompts.map(p => p.id)))
  for (const p of prompts) {
    check([p.id,p.name,p.model,p.effort,p.reason,p.prompt].every(valid) &&
      categories.includes(p.category) && Array.isArray(p.fields) && unique(p.fields.map(f => f.id)))
    p.slots = p.fields.map((f,i) => {
      check([f.id,f.label,f.marker].every(valid) && typeof f.required === 'boolean' &&
        ['text','textarea'].includes(f.type) && ['after','replace'].includes(f.mode))
      const start = p.prompt.indexOf(f.marker)
      check(start >= 0 && start === p.prompt.lastIndexOf(f.marker))
      return {start,end:start+f.marker.length,i}
    }).sort((a,b) => a.start-b.start)
    check(p.slots.every((slot,i,list) => !i || list[i-1].end <= slot.start))
  }
  return data
}

// All offsets refer to the unchanged source, including when field order differs.
export function merge(p, values) {
  let end = 0, output = ''
  for (const slot of p.slots) {
    const value = values[slot.i]
    if (!value.trim()) continue
    const after = p.fields[slot.i].mode === 'after'
    output += p.prompt.slice(end,after ? slot.end : slot.start) + (after ? '\n' : '') + value
    end = slot.end
  }
  return output + p.prompt.slice(end)
}
