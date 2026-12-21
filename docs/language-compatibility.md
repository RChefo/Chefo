# Chefo 1.4.0 · Windows x64 language compatibility

This report covers 93 modes in the installed Windows application. Tests used synthetic projects, fresh profiles, and a restricted PATH with Windows system tools and the packaged services. Network access remained available on the test PC.

A check mark means the result was observed for the tested example. A dash means the example did not demonstrate it. No row certifies complete language support. Some IDs are embedded modes, output views or data formats.

Detect records automatic selection of the sample file. Otherwise the test selected the mode explicitly. Suggest requires an expected label in the live Monaco list. A snippet or word can match the same label. The pair columns test parentheses, braces, double quotes and single quotes on a blank line. Indent checks the new line after the supplied context.

Syntax and Lint count diagnostics on separate malformed and semantic or lint samples. Spelling diagnostics, common missing-schema errors and CUDA setup warnings are excluded. Fix excludes samples with a spelling diagnostic because the provider might only be offering dictionary suggestions. They do not establish the diagnostic category or prove every error is caught. Fix means a quick action was offered. A correction was applied only where the evidence records the changed buffer.

Format counts a non-empty provider edit. Save checks a change on disk beyond trailing line breaks. Paste and Type measure actual edits after Monaco paste and final-character input. Provider triggers vary by language. The tests do not simulate every physical keyboard layout or use the system clipboard.

JavaScript fixtures used a tsconfig with checkJs. Configuration checks, diagnostics, actions, edits and input samples are in the accompanying offline evidence. See the language service guide for runtime requirements.

The two configuration profiles passed 18 of 18 checks. The six profiles emitted 12 renderer error events. Review the evidence before interpreting a missing result.

The fixtures deliberately edit invalid files, including go.mod. Rapid edits can also cancel outstanding requests. The JSON evidence retains renderer events, including opaque messages without enough detail to attribute them. A completed probe does not certify error-free operation.

## Installed results

Mode | Detect | Suggest | () | {} | Double | Single | Indent | Syntax | Lint | Fix | Format | Save | Paste | Type | Limits
--- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---
bat | ✓ | – | ✓ | ✓ | ✓ | – | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
bibtex | ✓ | – | – | – | – | – | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
c | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ | – | Bundled clangd. Supply matching SDK, headers and compile flags.
chatagent | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | Editor or grammar support only unless shown. No dedicated server verified.
clojure | ✓ | – | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
coffeescript | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
cpp | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Bundled clangd. Supply matching SDK, headers and compile flags.
cpp_embedded_latex | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Selected manually from plaintext. Generic probe only. No language-specific conclusion.
csharp | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
css | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | Bundled web tooling. Template-specific semantics vary.
cuda-cpp | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Bundled clangd. Supply matching SDK, headers and compile flags.
dart | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
diff | ✓ | – | ✓ | ✓ | – | – | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
dockercompose | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Schema-based features depend on the file and available schemas.
dockerfile | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | – | – | – | Dockerfile language server. Container execution requires a separate engine.
dotenv | ✓ | – | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
dtd | – | ✓ | – | – | – | – | ✓ | – | – | – | ✓ | ✓ | – | – | Selected manually from xml. Schema-based features depend on the file and available schemas.
fsharp | ✓ | – | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
git-commit | ✓ | – | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
git-rebase | ✓ | – | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
go | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Bundled Go and gopls. Module downloads may be required.
go.asm | ✓ | – | – | – | – | – | – | – | – | – | – | – | – | – | Bundled Go and gopls. Module downloads may be required.
go.mod | ✓ | – | – | – | – | – | – | – | – | – | ✓ | ✓ | – | – | Bundled Go and gopls. Module downloads may be required.
go.sum | ✓ | – | – | – | – | – | – | – | – | – | – | – | – | – | Bundled Go and gopls. Module downloads may be required.
go.work | ✓ | – | – | – | – | – | – | – | – | – | ✓ | ✓ | – | – | Bundled Go and gopls. Module downloads may be required.
gotmpl | ✓ | ✓ | – | – | – | – | – | – | – | – | – | – | – | – | Bundled Go and gopls. Module downloads may be required.
gradle | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | Selected manually from groovy. Editor or grammar support only unless shown. No dedicated server verified.
gradle-build | – | – | – | – | – | – | – | – | – | – | – | – | – | – | Selected manually from plaintext. Generic probe only. No language-specific conclusion.
gradle-kotlin-dsl | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
graphql | ✓ | – | – | – | – | – | – | ✓ | – | – | ✓ | ✓ | – | – | Syntax and formatting only. No project schema validation.
groovy | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
handlebars | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ | ✓ | – | – | Bundled web tooling. Template-specific semantics vary.
hlsl | ✓ | – | ✓ | ✓ | ✓ | – | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
html | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ | ✓ | ✓ | – | Bundled web tooling. Template-specific semantics vary.
ignore | ✓ | – | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
ini | ✓ | – | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
instructions | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | Editor or grammar support only unless shown. No dedicated server verified.
jade | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | ✓ | ✓ | – | – | Pug formatting via Prettier. No template type checking.
java | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Bundled language-service JRE. Project builds may require a JDK.
java-properties | – | – | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | Selected manually from properties. Editor or grammar support only unless shown. No dedicated server verified.
javascript | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | JS project type checking enabled in fixture. ESLint fallback supplies fixes.
javascriptreact | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | JSX mode. JSX runtime packages belong to the project.
json | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Schema-based features depend on the file and available schemas.
jsonc | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Schema-based features depend on the file and available schemas.
jsonl | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Schema-based features depend on the file and available schemas.
jsx-tags | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Selected manually from plaintext. Generic probe only. No language-specific conclusion.
julia | ✓ | – | ✓ | ✓ | ✓ | – | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
juliamarkdown | ✓ | ✓ | – | – | – | – | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
latex | ✓ | – | ✓ | ✓ | – | – | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
less | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | Bundled web tooling. Template-specific semantics vary.
log | ✓ | – | – | – | – | – | – | – | – | – | – | – | – | – | Generic probe only. No language-specific conclusion.
lua | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | Lua language server. Execution needs a Lua runtime.
makefile | ✓ | – | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
markdown | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | Built-in Markdown support, markdownlint and Prettier.
markdown_latex_combined | – | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | – | – | Selected manually from plaintext. Editor or grammar support only unless shown. No dedicated server verified.
markdown-math | – | – | – | – | – | – | – | – | – | – | – | – | – | – | Selected manually from plaintext. Generic probe only. No language-specific conclusion.
objective-c | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Bundled clangd. Supply matching SDK, headers and compile flags.
objective-cpp | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Bundled clangd. Supply matching SDK, headers and compile flags.
perl | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
php | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | ✓ | ✓ | – | – | Prettier and PHP parser. Execution and upstream PHP validation require PHP.
plaintext | ✓ | – | ✓ | ✓ | – | – | ✓ | – | – | – | – | – | – | – | Generic probe only. No language-specific conclusion.
powershell | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
prompt | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | Editor or grammar support only unless shown. No dedicated server verified.
properties | ✓ | – | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
python | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | BasedPyright and Ruff. Interpreter and packages needed for execution and imports.
r | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
ra_syntax_tree | ✓ | – | – | – | – | – | – | – | – | – | – | – | – | – | Bundled rustfmt. Project analysis requires Cargo, rustc and the standard library.
raku | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
razor | ✓ | – | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
restructuredtext | ✓ | – | ✓ | – | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
rnc | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | Schema-based features depend on the file and available schemas.
ruby | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
rust | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | – | – | ✓ | ✓ | – | – | Bundled rustfmt. Project analysis requires Cargo, rustc and the standard library.
scss | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | Bundled web tooling. Template-specific semantics vary.
search-result | ✓ | – | – | – | – | – | – | – | – | – | – | – | – | – | Generic probe only. No language-specific conclusion.
shaderlab | ✓ | – | ✓ | ✓ | ✓ | – | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
shellscript | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | ✓ | ✓ | – | – | Bash LS and shfmt. ShellCheck is separate.
snippets | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Schema-based features depend on the file and available schemas.
sql | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ | ✓ | – | – | Dialect-specific formatting only. No database connection.
svelte | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | Framework versions and project package types can change results.
svelte-start-tag | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Selected manually from plaintext. Generic probe only. No language-specific conclusion.
svg | – | ✓ | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | Selected manually from plaintext. Schema-based features depend on the file and available schemas.
swift | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
tex | ✓ | – | ✓ | ✓ | – | – | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
toml | ✓ | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Schema-based features depend on the file and available schemas.
typescript | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | ✓ | Project libraries and tsconfig affect results.
typescriptreact | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | ✓ | Project libraries and tsconfig affect results.
vb | ✓ | – | ✓ | ✓ | ✓ | – | ✓ | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
vue | ✓ | – | – | – | – | – | – | – | – | – | ✓ | ✓ | – | – | Prettier only. No Vue language server.
wat | ✓ | – | ✓ | – | ✓ | – | – | – | – | – | – | – | – | – | Editor or grammar support only unless shown. No dedicated server verified.
xml | ✓ | ✓ | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | Schema-based features depend on the file and available schemas.
xsl | ✓ | ✓ | – | – | – | – | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | Schema-based features depend on the file and available schemas.
yaml | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ | – | – | Schema-based features depend on the file and available schemas.

## Configuration checks

- projectPrettier passed
- disableSave passed
- disableQuotes passed
- disablePairs passed
- disableType passed
- disablePaste passed
- disableLint passed
- restoreLint passed
- languageOverride passed
- projectOwnsESLint passed
- localESLint passed
- noDuplicateLint passed
- prettierIgnore passed
- selectFormatter passed
- sqlToggle passed
- phpSyntaxToggle passed
- phpFormatIndependent passed
- graphqlToggle passed

[Language service guide](language-tools.md) · [Test harness](../tests/languages-desktop.cjs)
