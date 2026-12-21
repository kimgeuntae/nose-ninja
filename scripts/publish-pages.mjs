import { cp, mkdir, rm, writeFile } from 'node:fs/promises'

// GitHub Pages serves the main branch root. Only Vite-generated assets live here.
await mkdir('assets', { recursive: true })
await rm('assets', { recursive: true, force: true })
await cp('dist/assets', 'assets', { recursive: true })
await cp('dist/index.html', 'index.html')
await cp('dist/cities.json', 'cities.json')
await writeFile('.nojekyll', '')
