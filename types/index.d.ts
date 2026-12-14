export type AgentDef = {
  name: string
  description: string
  tools: string
  scope: 'project' | 'user'
}

declare module 'claude-code' {
  interface PluginState {
    'agent-list': {
      agents: AgentDef[]
      selected: number
    }
  }
}
