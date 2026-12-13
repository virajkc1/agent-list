import type { Register, EngineInterface } from 'claude-code'

interface AgentInfo {
  name: string
  description: string
  tools: string
  scope: 'project' | 'user'
}

function parseFrontmatter(text: string): Record<string, string> {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const fields: Record<string, string> = {}
  const body = match?.[1]
  if (!body) return fields
  for (const line of body.split('\n')) {
    const colon = line.indexOf(':')
    if (colon === -1) continue
    const key = line.slice(0, colon).trim()
    const value = line.slice(colon + 1).trim()
    if (key) fields[key] = value
  }
  return fields
}

async function readAgents(
  $: EngineInterface,
  dir: string,
  scope: 'project' | 'user',
): Promise<AgentInfo[]> {
  const found: AgentInfo[] = []
  let entries
  try {
    entries = await $.fs.list(dir)
  } catch {
    return found
  }
  for (const entry of entries) {
    if (entry.kind !== 'file' || !entry.name.endsWith('.md')) continue
    const path = `${dir}/${entry.name}`
    let text: string
    try {
      text = (await $.fs.read(path)) as string
    } catch {
      continue
    }
    const fields = parseFrontmatter(text)
    found.push({
      name: fields.name ?? entry.name.replace(/\.md$/, ''),
      description: fields.description ?? '(no description)',
      tools: fields.tools ?? '',
      scope,
    })
  }
  return found.sort((a, b) => a.name.localeCompare(b.name))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'agent-list',
      description: 'List the agent definitions in .claude/agents and ~/.claude/agents',
    })

    return next(e)
  })

  on('command.run', { command: 'agent-list' }, async $ => {
    const home = await $.env.get('HOME')
    const projectAgents = await readAgents($, '.claude/agents', 'project')
    const userAgents = home
      ? await readAgents($, `${home}/.claude/agents`, 'user')
      : []

    const seen = new Set(projectAgents.map(a => a.name))
    const merged = [...projectAgents, ...userAgents.filter(a => !seen.has(a.name))]

    if (merged.length === 0) {
      return { text: 'No agent definitions found in .claude/agents or ~/.claude/agents.' }
    }

    const lines = merged.map(a => {
      const toolsNote = a.tools ? ` (Tools: ${a.tools})` : ''
      const scopeNote = a.scope === 'user' ? ' [user]' : ''
      return `- **${a.name}**${scopeNote}: ${a.description}${toolsNote}`
    })

    return {
      text: `Available agents (${merged.length}):\n\n${lines.join('\n')}`,
    }
  })
}
