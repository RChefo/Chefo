# Code assistance in Chefo

The Windows installer carries the language clients, their bundled servers, formatting libraries and the selected Windows toolchains. Opening a workspace does not write Chefo defaults into the project's settings. Language servers can still resolve project dependencies, remote schemas, modules and indexes. A project can require its own SDK and build tools.

## Audit of the original desktop application

Theia 1.78 uses Monaco for editor input, tokenization and suggestions. Grammar extensions describe pairs and indentation. A language appearing in the language selector does not establish semantic support. The original 97 plugins declared 78 language IDs, including internal and embedded modes. They included TypeScript and JavaScript, JSON, CSS, HTML, Emmet, Markdown and PHP tooling plus Red Hat Java and the Java extension pack. The Java language service ships a JRE. Debugging, builds and tests can still require a JDK.

The audit found several existing integration points.

* Theia's [Monaco editor provider](https://github.com/eclipse-theia/theia/blob/v1.78.0/packages/monaco/src/browser/monaco-editor-provider.ts) reads format-on-save and the timeout per resource. The [formatter selector](https://github.com/eclipse-theia/theia/blob/v1.78.0/packages/monaco/src/browser/monaco-formatting-conflicts.ts) resolves the extension ID when multiple providers are registered.
* Monaco handles auto-closing, automatic indentation, paste and typing events. A language configuration and a range or on-type provider determine whether a specific operation changes the text.
* The plugin host already delivers VS Code diagnostics, code actions, completions and language server clients. Chefo uses it for the additional services. The [application configuration](../applications/electron/package.json) supplies defaults below user and workspace preferences.

## Services in the Windows build

| Area | Included | Scope and requirements |
| --- | --- | --- |
| JavaScript, JSX, TypeScript, TSX | TypeScript language service, [Prettier](https://github.com/prettier/prettier-vscode) and [VS Code ESLint](https://github.com/microsoft/vscode-eslint) | Project installations and TypeScript configs can change results. The bundled fallback ESLint rules apply to JS and JSX. Projects with their own ESLint configurations need their corresponding project dependencies. |
| HTML, JSON, CSS and related files | Existing providers, Emmet and Prettier | Schema completion depends on the document and schema availability. Vue gets Prettier support, without a Vue type service. |
| Python | [BasedPyright](https://github.com/DetachHead/basedpyright) and [Ruff](https://github.com/astral-sh/ruff-vscode) | Uses the bundled analysis server. Python and project packages are needed to run code and resolve third-party imports accurately. |
| C, C++, Objective-C and CUDA modes | clangd and resource headers | A matching compiler SDK, system headers and build flags are required for real-project analysis. Supply compile_commands.json where appropriate. |
| Go | Go SDK, gofmt, VS Code Go and [gopls](https://go.dev/gopls/settings) | Uses gopls Staticcheck analysis. External modules may need network access. Delve and optional Go commands have their own tool requirements. |
| Rust | rust-analyzer and rustfmt for Windows | Cargo, rustc and the standard library are separate. Basic completion can work before a toolchain is installed. |
| Lua, YAML, XML, TOML, Svelte and Markdown | Lua language server, Red Hat YAML and XML, Even Better TOML, Svelte and markdownlint | Project schemas, libraries and framework versions affect results. LemMinX uses the Windows native server. |
| Shell | [Bash Language Server](https://github.com/bash-lsp/bash-language-server) and shfmt | Full ShellCheck diagnostics require ShellCheck. Bash execution requires an appropriate shell. |
| Dockerfile, GraphQL, Pug, PHP and SQL | dockerfile-language-server-nodejs, graphql parser, Prettier plugins for Pug and PHP, php-parser and sql-formatter | Standalone GraphQL syntax checks do not validate a schema. SQL formatting does not query a database. PHP execution and the separate upstream PHP validator require PHP. |
| Other modes | Shipped Monaco language settings, snippets and grammars as available | Some are embedded grammars, templates or output views. See [measured results](language-compatibility.md). |

## Change behavior

Use **File → Settings** and search for the setting name. A project can also supply an override in its workspace settings. The following example disables automatic save formatting for one language while keeping manual formatting available.

```json
{
  "[javascript]": {
    "editor.formatOnSave": false,
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  }
}
```

* **Completion** Use `editor.quickSuggestions`, `editor.suggestOnTriggerCharacters`, `editor.parameterHints.enabled` and `editor.tabCompletion`. Ctrl+Space requests suggestions.
* **Pairs and layout** Use `editor.autoClosingBrackets`, `editor.autoClosingQuotes` and `editor.autoIndent`. The initial values follow the language's own pairs and full indentation rules.
* **Formatting** Set `editor.defaultFormatter` by language. Control `editor.formatOnSave`, `editor.formatOnPaste` and `editor.formatOnType` separately. Press Shift+Alt+F to format on demand. Automatic formatting is enabled. Its behavior depends on registered providers and valid syntax.
* **Corrections** Press Ctrl+. on a diagnostic to review quick fixes. Code actions can change program semantics and require selection. Formatting on save does not silently apply every lint fix.
* **Diagnostics and servers** Use the extension's settings such as `eslint.enable`, `ruff.lint.enable`, `basedpyright.disableLanguageServices`, `clangd.enable` or `Lua.diagnostics.enable`. The Extensions view also controls individual providers.
* **Chefo Language Tools** Search for `chefo.languages`. Toggle `javascriptLint`, `graphqlSyntax`, `phpSyntax`, `phpFormat`, `pugFormat`, `sqlFormat` and `dockerfile` individually. Set `sqlDialect` to match the database.

## Conflict handling

The editor selects a single document formatter per language. ESLint formatting starts off so that Prettier is the default JS and TS formatter. Range and typing edits may come from the original language service. The JavaScript fallback checks for project ESLint configuration, installation and ignore files before running ESLint's recommended rules with no-var and prefer-const. It yields to the project extension when those files exist. It does not load executable ESLint configurations itself.

The fallback diagnostics are debounced and limited to regular files or unsaved buffers of at most 8,000 lines and 350,000 characters. Generated minified JS, dependency and vendor directories are excluded. JS fixes are supplied by ESLint. The PHP and Pug formatters read Prettier and EditorConfig preferences in trusted workspaces. Existing PATH entries precede bundled binaries. The application never edits the user's system PATH.

## Portable language tools

The macOS builds carry the Go extension's matching vscgo executable because its upstream first-run installer would change the sealed app. The Windows client skips this helper. Both platforms use LuaLS's logpath and metapath options to keep generated metadata and logs in the active user profile. An explicit Lua.misc.parameters list in a project or user profile takes precedence over those defaults.

## Timing and package size

The 1.4.0 Windows x64 installer is 726,446,460 bytes. See the [verification report](verification-1.4.md) for paired startup timings, memory samples and test scope. The separate macOS disk images ship architecture-specific toolchains. A Windows language result does not establish macOS behavior.

[Tool versions and checksums](../configs/language-tools.json) · [Notices](../NOTICE.md) · [Windows test instructions](build.md)
