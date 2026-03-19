# Contributing to TokenLens AI

Thank you for contributing! TokenLens AI is built by and for AI developers.

## Ways to Contribute

- **Bug fixes** — open an issue first, then submit a PR
- **New MCP templates** — most wanted! See template format below
- **New stack templates** — support more frameworks
- **Token optimization ideas** — suggest smarter compression strategies
- **Documentation** — improve README, add examples

## Development Setup

```bash
git clone https://github.com/tokenlens-ai/tokenlens-ai
cd tokenlens-ai
npm install
```

Open in VS Code and press `F5` to launch Extension Development Host.

## Adding a New MCP Template

1. Create `src/templates/mcp/your-service.json`
2. Follow the schema in an existing template (e.g. `github.json`)
3. Include: `name`, `displayName`, `auth`, `tokenProfile`, `tools`, `promptTemplates`, `useCases`
4. Add to `README.md` MCP table
5. Submit PR with title: `feat: add {ServiceName} MCP template`

## Adding a New Stack Template

1. Create `src/templates/stacks/your-stack.json`
2. Follow the schema in `nextjs.json`
3. Include: `alwaysInclude`, `alwaysExclude`, `compress`, `taskProfiles`, `promptTemplates`, `conventions`
4. Submit PR with title: `feat: add {StackName} stack template`

## PR Guidelines

- Keep PRs focused — one feature/fix per PR
- Add tests where applicable
- Update README if adding features
- Follow existing code style (TypeScript strict mode)

## Commit Style

```
feat: add Linear MCP template
fix: handle empty context in optimizer
docs: add FastAPI stack template example
```

## Code of Conduct

Be respectful. We're all here to build better AI developer tools.
