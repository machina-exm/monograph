// Where a package of the Hermes checkout lives on disk.
//
// The checkout has been installed two ways: hoisted, with everything in
// <repo>/node_modules, and with pnpm, where a workspace's own dependencies sit
// in <repo>/apps/desktop/node_modules and everything else only in the store
// (<repo>/node_modules/.pnpm/<name>@<version>/node_modules/<name>). The rig
// never installs anything, so it looks in all three.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

// The package a specifier names: "@scope/name/file.js" -> "@scope/name".
const packageOf = spec => spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/')

/** Absolute path of `spec` ("pngjs", "@playwright/test/cli.js") in the checkout, or null. */
export function resolveFromHermes(repo, spec) {
  const name = packageOf(spec)
  const rest = spec.slice(name.length + 1)

  // A file inside a package is looked up by path: "exports" maps may not list it.
  const inRoot = dir => {
    const base = path.join(dir, 'node_modules', name)

    if (!fs.existsSync(base)) {
      return null
    }

    if (rest) {
      const file = path.join(base, rest)

      return fs.existsSync(file) ? file : null
    }

    try {
      return createRequire(path.join(dir, 'package.json')).resolve(name)
    } catch {
      return null
    }
  }

  for (const dir of [repo, path.join(repo, 'apps', 'desktop')]) {
    const found = inRoot(dir)

    if (found) {
      return found
    }
  }

  // pnpm's store. Newest version first, so the answer does not depend on the
  // order the directory happens to be listed in.
  const store = path.join(repo, 'node_modules', '.pnpm')
  const prefix = name.replace('/', '+') + '@'
  let entries = []

  try {
    entries = fs.readdirSync(store).filter(entry => entry.startsWith(prefix))
  } catch {
    return null
  }

  entries.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))

  for (const entry of entries) {
    const found = inRoot(path.join(store, entry))

    if (found) {
      return found
    }
  }

  return null
}
