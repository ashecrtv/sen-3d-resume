// Dev-server only: lets the 3D sticker editor save its layout into the project
// (POST /__save-sticker-layout writes web/editor-assets/layout-3d.json). Not used by the site build.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const target = fileURLToPath(new URL('./editor-assets/layout-3d.json', import.meta.url))

export default function editorSave() {
  return {
    name: 'editor-save',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__save-sticker-layout', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          return res.end()
        }
        let body = ''
        req.on('data', (c) => (body += c))
        req.on('end', () => {
          try {
            writeFileSync(target, JSON.stringify(JSON.parse(body), null, 2))
            res.end('ok')
          } catch (e) {
            res.statusCode = 400
            res.end(String(e))
          }
        })
      })
    },
  }
}
