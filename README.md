# agent-list

A Claude Code mod that adds the `/agent-list` slash command.

The command reads every agent definition file in the project's `.claude/agents` folder and in
the user's `~/.claude/agents` folder. Each agent file has a YAML frontmatter block with a
`name`, a `description`, and a `tools` line. The command parses that frontmatter and opens a
pane that lists each agent, its name in its own color, and its description in the normal
text color. A project agent with the same name as a user-level agent takes priority, and the
user-level copy is left out of the list.

Use the up and down arrow keys to move between agents. Each move puts a message in the chat
box, such as "Use the test-agent agent.", that names the highlighted agent. Press Enter to
close the pane, then edit or send that message as you choose.

No setup is needed. Install the mod, then type `/agent-list` in any session to open the pane.

## Install

```
/plugin install agent-list --marketplace virajkc1/agent-list
```
