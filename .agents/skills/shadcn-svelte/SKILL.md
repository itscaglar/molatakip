---
name: shadcn-svelte
description: Build, configure, theme, migrate, and extend Svelte and SvelteKit UIs using shadcn-svelte (TypeScript, Tailwind CSS, Bits UI primitives, CLI, custom registries, and AI Elements). Use when adding or customizing shadcn-svelte components, checking exact .md documentation URLs from the catalog, configuring components.json or CSS theme tokens, migrating to Svelte 5 or Tailwind v4, publishing registry items, or implementing AI chat/agent UI elements.
---

# shadcn-svelte Skill

Use this skill for tasks targeting **shadcn-svelte** (`https://www.shadcn-svelte.com/`), built on **Svelte/SvelteKit**, **TypeScript**, **Tailwind CSS**, and **Bits UI** primitives, including its CLI, component registry, and AI Elements.

## Core Workflow

1. **Confirm stack & config first**: Inspect `components.json`, `package.json`, Svelte version (prefer Svelte 5), and Tailwind version (prefer Tailwind v4; flag legacy v3 only when explicitly requested).
2. **Fetch the exact `.md` doc before coding non-trivial APIs**: Prefer the raw Markdown documentation URLs listed below rather than guessing props, slots/snippets, or sub-component exports.
3. **Respect open-code ownership**: Treat installed components as project-owned source files under the configured alias paths; keep styling aligned with CSS variables and theme tokens.
4. **Separate standard UI from AI/chat primitives**: Check **AI Elements** and conversational **Display & Media / Misc** components (`Bubble`, `Message`, `Message Scroller`, `Marker`, `Attachment`, `Questionnaire`, `Trace`) before building custom chat UIs.
5. **Verify registry & migration constraints**: When authoring or consuming registries, validate against `registry-item.json` / `registry.json` conventions. When touching older codebases, consult the Svelte 5 and Tailwind v4 migration docs.

## Documentation Index (Fetch `.md` on Demand)

### Overview & Configuration
- About: `https://shadcn-svelte.com/docs/about.md`
- Changelog: `https://shadcn-svelte.com/docs/changelog.md`
- CLI: `https://shadcn-svelte.com/docs/cli.md`
- `components.json`: `https://shadcn-svelte.com/docs/components-json.md`
- JavaScript usage: `https://shadcn-svelte.com/docs/javascript.md`
- Theming (CSS variables & tokens): `https://shadcn-svelte.com/docs/theming.md`
- Legacy Docs (Svelte 4 / Tailwind v3): `https://shadcn-svelte.com/docs/legacy.md`

### Installation & Dark Mode
- SvelteKit: `https://shadcn-svelte.com/docs/installation/sveltekit.md`
- Vite: `https://shadcn-svelte.com/docs/installation/vite.md`
- Astro: `https://shadcn-svelte.com/docs/installation/astro.md`
- Manual Installation: `https://shadcn-svelte.com/docs/installation/manual.md`
- Dark Mode (Svelte): `https://shadcn-svelte.com/docs/dark-mode/svelte.md`
- Dark Mode (Astro): `https://shadcn-svelte.com/docs/dark-mode/astro.md`

### Migrations
- Svelte 5: `https://shadcn-svelte.com/docs/migration/svelte-5.md`
- Tailwind v4: `https://shadcn-svelte.com/docs/migration/tailwind-v4.md`

### Registry
- Getting Started: `https://shadcn-svelte.com/docs/registry/getting-started.md`
- Examples: `https://shadcn-svelte.com/docs/registry/examples.md`
- FAQ: `https://shadcn-svelte.com/docs/registry/faq.md`
- `registry-item.json`: `https://shadcn-svelte.com/docs/registry/registry-item-json.md`
- `registry.json`: `https://shadcn-svelte.com/docs/registry/registry.json`

### Components

- **Form & Input**
  - Button: `https://shadcn-svelte.com/docs/components/button.md`
  - Button Group: `https://shadcn-svelte.com/docs/components/button-group.md`
  - Calendar: `https://shadcn-svelte.com/docs/components/calendar.md`
  - Checkbox: `https://shadcn-svelte.com/docs/components/checkbox.md`
  - Combobox: `https://shadcn-svelte.com/docs/components/combobox.md`
  - Date Picker: `https://shadcn-svelte.com/docs/components/date-picker.md`
  - Field: `https://shadcn-svelte.com/docs/components/field.md`
  - Input: `https://shadcn-svelte.com/docs/components/input.md`
  - Input Group: `https://shadcn-svelte.com/docs/components/input-group.md`
  - Input OTP: `https://shadcn-svelte.com/docs/components/input-otp.md`
  - Label: `https://shadcn-svelte.com/docs/components/label.md`
  - Native Select: `https://shadcn-svelte.com/docs/components/native-select.md`
  - Radio Group: `https://shadcn-svelte.com/docs/components/radio-group.md`
  - Select: `https://shadcn-svelte.com/docs/components/select.md`
  - Slider: `https://shadcn-svelte.com/docs/components/slider.md`
  - Switch: `https://shadcn-svelte.com/docs/components/switch.md`
  - Textarea: `https://shadcn-svelte.com/docs/components/textarea.md`

- **Layout & Navigation**
  - Accordion: `https://shadcn-svelte.com/docs/components/accordion.md`
  - Breadcrumb: `https://shadcn-svelte.com/docs/components/breadcrumb.md`
  - Navigation Menu: `https://shadcn-svelte.com/docs/components/navigation-menu.md`
  - Resizable: `https://shadcn-svelte.com/docs/components/resizable.md`
  - Scroll Area: `https://shadcn-svelte.com/docs/components/scroll-area.md`
  - Separator: `https://shadcn-svelte.com/docs/components/separator.md`
  - Sidebar: `https://shadcn-svelte.com/docs/components/sidebar.md`
  - Tabs: `https://shadcn-svelte.com/docs/components/tabs.md`

- **Overlays & Dialogs**
  - Alert Dialog: `https://shadcn-svelte.com/docs/components/alert-dialog.md`
  - Command: `https://shadcn-svelte.com/docs/components/command.md`
  - Context Menu: `https://shadcn-svelte.com/docs/components/context-menu.md`
  - Dialog: `https://shadcn-svelte.com/docs/components/dialog.md`
  - Drawer: `https://shadcn-svelte.com/docs/components/drawer.md`
  - Dropdown Menu: `https://shadcn-svelte.com/docs/components/dropdown-menu.md`
  - Hover Card: `https://shadcn-svelte.com/docs/components/hover-card.md`
  - Menubar: `https://shadcn-svelte.com/docs/components/menubar.md`
  - Popover: `https://shadcn-svelte.com/docs/components/popover.md`
  - Sheet: `https://shadcn-svelte.com/docs/components/sheet.md`
  - Tooltip: `https://shadcn-svelte.com/docs/components/tooltip.md`

- **Feedback & Status**
  - Alert: `https://shadcn-svelte.com/docs/components/alert.md`
  - Badge: `https://shadcn-svelte.com/docs/components/badge.md`
  - Empty: `https://shadcn-svelte.com/docs/components/empty.md`
  - Progress: `https://shadcn-svelte.com/docs/components/progress.md`
  - Skeleton: `https://shadcn-svelte.com/docs/components/skeleton.md`
  - Sonner: `https://shadcn-svelte.com/docs/components/sonner.md`
  - Spinner: `https://shadcn-svelte.com/docs/components/spinner.md`

- **Display & Media**
  - Aspect Ratio: `https://shadcn-svelte.com/docs/components/aspect-ratio.md`
  - Attachment: `https://shadcn-svelte.com/docs/components/attachment.md`
  - Avatar: `https://shadcn-svelte.com/docs/components/avatar.md`
  - Bubble: `https://shadcn-svelte.com/docs/components/bubble.md`
  - Card: `https://shadcn-svelte.com/docs/components/card.md`
  - Carousel: `https://shadcn-svelte.com/docs/components/carousel.md`
  - Chart (LayerChart): `https://shadcn-svelte.com/docs/components/chart.md`
  - Data Table (TanStack Table): `https://shadcn-svelte.com/docs/components/data-table.md`
  - Item: `https://shadcn-svelte.com/docs/components/item.md`
  - Kbd: `https://shadcn-svelte.com/docs/components/kbd.md`
  - Marker: `https://shadcn-svelte.com/docs/components/marker.md`
  - Message: `https://shadcn-svelte.com/docs/components/message.md`
  - Table: `https://shadcn-svelte.com/docs/components/table.md`
  - Typography: `https://shadcn-svelte.com/docs/components/typography.md`

- **Misc**
  - Code Block: `https://shadcn-svelte.com/docs/components/code-block.md`
  - Collapsible: `https://shadcn-svelte.com/docs/components/collapsible.md`
  - Message Scroller: `https://shadcn-svelte.com/docs/components/message-scroller.md`
  - Pagination: `https://shadcn-svelte.com/docs/components/pagination.md`
  - Questionnaire: `https://shadcn-svelte.com/docs/components/questionnaire.md`
  - Range Calendar: `https://shadcn-svelte.com/docs/components/range-calendar.md`
  - Toggle: `https://shadcn-svelte.com/docs/components/toggle.md`
  - Toggle Group: `https://shadcn-svelte.com/docs/components/toggle-group.md`
  - Trace: `https://shadcn-svelte.com/docs/components/trace.md`

### AI Elements
- Chain of Thought: `https://shadcn-svelte.com/docs/ai-elements/chain-of-thought.md`
- Chat: `https://shadcn-svelte.com/docs/ai-elements/chat.md`
- Checkpoint: `https://shadcn-svelte.com/docs/ai-elements/checkpoint.md`
- Confirmation: `https://shadcn-svelte.com/docs/ai-elements/confirmation.md`
- Context: `https://shadcn-svelte.com/docs/ai-elements/context.md`
- File Tree: `https://shadcn-svelte.com/docs/ai-elements/file-tree.md`
- Inline Citation: `https://shadcn-svelte.com/docs/ai-elements/inline-citation.md`
- Message: `https://shadcn-svelte.com/docs/ai-elements/message.md`
- Model Selector: `https://shadcn-svelte.com/docs/ai-elements/model-selector.md`
- Plan: `https://shadcn-svelte.com/docs/ai-elements/plan.md`
- Prompt Input: `https://shadcn-svelte.com/docs/ai-elements/prompt-input.md`
- Queue: `https://shadcn-svelte.com/docs/ai-elements/queue.md`
- Reasoning: `https://shadcn-svelte.com/docs/ai-elements/reasoning.md`
- Sources: `https://shadcn-svelte.com/docs/ai-elements/sources.md`
- Stack Trace: `https://shadcn-svelte.com/docs/ai-elements/stack-trace.md`
- Subagent: `https://shadcn-svelte.com/docs/ai-elements/subagent.md`
- Suggestion: `https://shadcn-svelte.com/docs/ai-elements/suggestion.md`
- Task: `https://shadcn-svelte.com/docs/ai-elements/task.md`
- Terminal: `https://shadcn-svelte.com/docs/ai-elements/terminal.md`
- Test Results: `https://shadcn-svelte.com/docs/ai-elements/test-results.md`
- Tool: `https://shadcn-svelte.com/docs/ai-elements/tool.md`

### Utilities
- `scroll-fade`: `https://shadcn-svelte.com/docs/utils/scroll-fade.md`
- `shimmer`: `https://shadcn-svelte.com/docs/utils/shimmer.md`

## Guardrails

- Do not invent component props, event names, or CLI flags when a matching `.md` doc is available; fetch and verify first.
- Note third-party integrations explicitly where applicable (Bits UI for primitives, LayerChart for `Chart`, TanStack Table for `Data Table`, Embla for `Carousel`).
- Never suggest editing `shadcn-svelte/docs/legacy.md` patterns for new Svelte 5 + Tailwind v4 projects unless migrating existing code.