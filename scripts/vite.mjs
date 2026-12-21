// The desktop Codex runtime may reject native modules signed by another team.
// Use Rolldown's WebAssembly binding in that runtime.
if (process.execPath.includes('ChatGPT.app')) process.env.NAPI_RS_FORCE_WASI = 'true'
await import('../node_modules/vite/bin/vite.js')
