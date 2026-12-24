# Auto-expand thinking, source code, and commands

Automatically opens Think blocks, Source code rows (源代码), Run command rows (运行命令), and collapsible program-call rows in Chat, one at a time, so the full reasoning, program source, and commands stay visible while they stream.

## Behavior

- Every loaded Think block, Source code row, Run command row, and collapsible program-call row is opened automatically: current streaming rows and rows from earlier turns alike.
- In Verbose (完全展开) work details, program-call rows are already always open without a toggle; the plugin opens their collapsed Source code and Run command rows.
- When many rows are present or appear together, they open one after another (about 50 ms apart) so the page stays responsive.
- If you collapse one of these rows yourself, it stays collapsed for the rest of this page visit (a reload or remount may open it again). Clicking it again opens it and lets the plugin manage it again.
- Only these disclosure kinds are opened. Other tool kinds, step groups, and turn controls keep their own behavior; the plugin makes no model requests and does not change the stored session or its content.
- Use **Work details: Verbose (完全展开)** in settings to keep earlier turns flat. In a folding work-details mode, earlier rows are already open but stay hidden under the fold until you reveal that turn.

## How it works

Chat renders each reasoning block as a disclosure row inside an element with `data-variant="think"`, each program source row inside `data-variant="code"` (titled Source code / 源代码), each shell command row inside `data-variant="bash"` (titled Run command / 运行命令), and each collapsible program call inside `data-program-call`, starting collapsed. The plugin watches the page for collapsed rows of those kinds and activates their disclosure row. This is a DOM-level accommodation: the current Chat slot API exposes reasoning and tool bodies only after a row is already expanded, so the disclosure state cannot be changed through a slot.

## Install on another DeepSeek Harness

This bundle has no machine-specific paths. Copy the whole `dsh-auto-expand-thinking` folder to the other machine, then either:

- open **Plugins → Add plugin** there and choose the folder, or
- call `plugin_manager` with `action: "install_bundle"` and the folder's absolute path as `target`, then make sure the bundle is enabled.

It requires a DSH version matching `engines.dsh` in `package.json` (^0.4.0-alpha.1 at the time of writing) and a profile that includes the Chat UI. After installing, also choose **Work details: Verbose (完全展开)** to keep earlier turns flat. The plugin is installed into the target profile only; if you switch profiles, install it there too.

## Limitations

- The behavior depends on the Chat UI's current row attributes. A future DSH UI change may require updating the plugin.
- Only rows that have been rendered are handled; history that has not been loaded yet is opened when it is loaded.
- The plugin opens every loaded matching row. On very long sessions, having many reasoning, source, and command bodies mounted at once may make the page heavier.

## Turning it off

Disable **Auto-expand thinking, source code, and commands** in Plugins. Automatic opening stops; rows that are already open stay as they are until they are re-rendered or collapsed.