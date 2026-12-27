#!/usr/bin/env node
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { parseArgs } = require('node:util')
const { compose } = require('../src/compose.cjs')

const help = `Usage: operator --project DIR --out DIR [options]

  --project DIR     Guide containing guide.json and Docs/Runbook.md
  --out DIR         Destination for <name>.html and <name>.pdf
  --html-only       Skip PDF generation
  --verify          Exercise navigation, images, offline mode and responsive layouts
  --browser NAME    chromium (Playwright) or chrome (installed Google Chrome)
  --help, -h        Show this message

Only build trusted local projects. Markdown can contain raw HTML and scripts.`

async function main() {
  const { values } = parseArgs({
    options: {
      project: { type: 'string' },
      out: { type: 'string' },
      browser: { type: 'string' },
      'html-only': { type: 'boolean' },
      verify: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' }
    }
  })
  if (values.help) return console.log(help)
  if (!values.project || !values.out) throw Error(help)
  if (values.browser && !['chrome', 'chromium'].includes(values.browser)) {
    throw Error('Expected --browser chrome or --browser chromium')
  }

  const project = path.resolve(values.project)
  const out = path.resolve(values.out)
  const guide = compose(project)
  const html = path.join(out, guide.name + '.html')
  const pdf = values['html-only'] ? null : path.join(out, guide.name + '.pdf')
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(html, guide.html)
  console.log(html)
  if (pdf || values.verify) {
    const { render } = require('../src/verify.cjs')
    await render({ html, pdf, browserName: values.browser, verify: values.verify,
      trainer: guide.trainer, scenarios: guide.scenarios })
    if (pdf) console.log(pdf)
  }
}

main().catch(error => {
  console.error('Operator:', error.message)
  process.exitCode = 1
})
