# agent-list

A Claude Code mod that adds the `/agent-list` slash command.

The command reads every agent definition file in the project's `.claude/agents` folder and in
the user's `~/.claude/agents` folder. Each agent file has a YAML frontmatter block with a
`name`, a `description`, and a `tools` line. The command parses that frontmatter and prints
one line per agent, with its name, its description, and the tools it can use. A project
agent with the same name as a user-level agent takes priority, and the user-level copy is
left out of the list.

No setup is needed. Install the mod, then type `/agent-list` in any session to see the
agents available there.

## Install

```
/plugin install agent-list --marketplace virajkc1/agent-list
```
