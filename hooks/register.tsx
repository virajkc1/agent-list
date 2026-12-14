import { atom, read, update } from 'claude-code'
import type { Register, EngineInterface } from 'claude-code'

import type { AgentDef } from '../types'

const PANE = 'agent-list'

const COLORS = ['cyan', 'magenta', 'green', 'yellow', 'blue', 'red'] as const

const agents = atom({ plugin: 'agent-list', key: 'agents' } as const, [] as AgentDef[])
const selected = atom({ plugin: 'agent-list', key: 'selected' } as const, 0)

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
): Promise<AgentDef[]> {
  const found: AgentDef[] = []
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

async function loadAgents($: EngineInterface): Promise<AgentDef[]> {
  const home = await $.env.get('HOME')
  const projectAgents = await readAgents($, '.claude/agents', 'project')
  const userAgents = home ? await readAgents($, `${home}/.claude/agents`, 'user') : []

  const seen = new Set(projectAgents.map(a => a.name))
  return [...projectAgents, ...userAgents.filter(a => !seen.has(a.name))]
}

function draftFor(agent: AgentDef): string {
  return `Use the ${agent.name} agent.`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'agent-list',
      description: 'Open a pane to pick an agent with the arrow keys',
    })

    return next(e)
  })

  on('command.run', { command: 'agent-list' }, async $ => {
    const list = await loadAgents($)
    await update($, agents, () => list)
    await update($, selected, () => 0)
    await $.ui.open({ id: PANE, title: 'Agents', focus: true })

    if (list.length === 0) {
      return { text: 'No agent definitions found in .claude/agents or ~/.claude/agents.' }
    }

    const first = list[0]
    if (first) await $.prompt.fill({ text: draftFor(first), mode: 'replace' })

    return { text: `Found ${list.length} agent${list.length === 1 ? '' : 's'}. Use the arrow keys, then Enter to close and send.` }
  })

  on('ui.key', { component: 'Pane', requestId: PANE }, async ($, e, next) => {
    const list = await read($, agents)
    if (list.length === 0) return next(e)

    if (e.key === 'up' || e.key === 'down') {
      const index = await update($, selected, n => {
        const count = list.length
        return e.key === 'up' ? (n - 1 + count) % count : (n + 1) % count
      })
      const agent = list[index]
      if (agent) await $.prompt.fill({ text: draftFor(agent), mode: 'replace' })
      return {}
    }
    if (e.key === 'return') {
      await $.ui.close({ id: PANE })
      return {}
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, agents)
    const index = await read($, selected)

    if (list.length === 0) {
      return (
        <Box flexDirection="column">
          <Text dimColor>No agent definitions found.</Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="column">
        <Text dimColor>Up and down to move, Enter to use an agent.</Text>
        {list.map((agent, i) => {
          const isSelected = i === index
          const color = COLORS[i % COLORS.length]
          return (
            <Box flexDirection="column">
              <Text>
                <Text>{isSelected ? '> ' : '  '}</Text>
                <Text color={color} bold={isSelected}>
                  {agent.name}
                </Text>
                <Text dimColor>{agent.scope === 'user' ? ' [user]' : ''}</Text>
              </Text>
              <Text>  {agent.description}</Text>
            </Box>
          )
        })}
      </Box>
    )
  })
}
