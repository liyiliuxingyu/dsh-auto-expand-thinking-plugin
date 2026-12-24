# Auto-expand all Chat labels

Automatically opens every collapsed label in the DeepSeek Harness Chat transcript — Think blocks, Source code, Run command, read/search/edit results, questions, plans, context, system prompt, and other expandable rows — one at a time, so the full content stays visible while it streams.

## Behavior

- Every loaded collapsed disclosure label in the Chat transcript is opened automatically: current streaming rows and rows from earlier turns alike.
- This covers Think blocks, Source code (源代码), Run command (运行命令), read/search/edit tool rows, ask-question rows, plans, context injections, system prompt rows, retries, compaction details, and other expandable Chat labels.
- When many rows are present or appear together, they open one after another (about 50 ms apart) so the page stays responsive.
- If you collapse one of these rows yourself, it stays collapsed for the rest of this page visit (a reload or remount may open it again). Clicking it again opens it and lets the plugin manage it again.
- Use **Work details: Verbose (完全展开)** in settings to keep earlier turns flat. In a folding work-details mode, earlier rows are already open but stay hidden under the fold until you reveal that turn.
- The plugin makes no model requests and does not change the stored session or its content.

## How it works

Chat renders every expandable label as a disclosure row (`[data-disclosure-row]`) inside the Chat flow (`[data-slot="conversation.chat.flow"]`). A row either carries `aria-expanded` itself (clicking the row toggles it) or uses a leading toggle button with `aria-expanded` (for example the question row). The plugin watches the page, finds collapsed disclosure rows in the Chat flow, and activates their toggle one at a time. This is a DOM-level accommodation: the current Chat slot API exposes row bodies only after a row is already expanded, so the disclosure state cannot be changed through a slot.

## Install on another DeepSeek Harness

This bundle has no machine-specific paths. Copy the whole `dsh-auto-expand-thinking` folder to the other machine, then either:

- open **Plugins → Add plugin** there and choose the folder, or
- call `plugin_manager` with `action: "install_bundle"` and the folder's absolute path as `target`, then make sure the bundle is enabled.

It requires a DSH version matching `engines.dsh` in `package.json` (^0.4.0-alpha.1 at the time of writing) and a profile that includes the Chat UI. After installing, also choose **Work details: Verbose (完全展开)** to keep earlier turns flat. The plugin is installed into the target profile only; if you switch profiles, install it there too.

## Limitations

- The behavior depends on the Chat UI's current disclosure-row attributes. A future DSH UI change may require updating the plugin.
- Only rows that have been rendered are handled; history that has not been loaded yet is opened when it is loaded.
- The plugin opens every loaded matching row. On very long sessions, having many row bodies mounted at once may make the page heavier.
- Controls outside the Chat flow (settings, plugin pages, popovers such as session statistics) are not opened.

## Turning it off

Disable **Auto-expand all Chat labels** in Plugins. Automatic opening stops; rows that are already open stay as they are until they are re-rendered or collapsed.
