import { expect, mock, test } from 'claude-code/testing'

const ran = { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false }

test("a main-loop answer and what the user types reach the task history, and a subagent's or a peer's never does", async ($, on) => {
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home' })
  const heard: { argv: readonly string[]; stdin?: string }[] = []
  on('session.id', () => ({ value: 'aaaaaaaa-1111-2222-3333-444444444444' }))
  on('command.register', () => ({ value: { command: 'sidecar' } }))
  on('process.run', ($, e) => {
    if (e.argv.includes('--heard')) heard.push({ argv: e.argv.slice(-3), stdin: e.init?.stdin })
    return { value: ran }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('prompt.submit', ($, e) => ({ text: e.text }))

  await $.session.start({ cwd: '/r', surface: null, isInteractive: false })
  const end = { durationMs: 1, isAborted: false, turnId: 't' }
  await $.turn.complete({ ...end, answer: 'The lane works end to end.', reason: 'answer' })
  await $.turn.complete({ ...end, answer: 'a subagent report', reason: 'answer', agentId: 'agent-1' })
  await $.turn.complete({ ...end, answer: 'cut short', reason: 'aborted', isAborted: true })
  await $.prompt.submit({ text: 'call it task, not board', origin: { kind: 'composer' }, wait: false })
  await $.prompt.submit({ text: 'a relayed note', origin: { kind: 'peer' }, wait: false })
  await clock.settle()

  expect(heard).toEqual([
    { argv: ['task', '--heard', 'turn'], stdin: 'The lane works end to end.' },
    { argv: ['task', '--heard', 'message'], stdin: 'call it task, not board' },
  ])
})

test('a --heard that never answers holds up neither the turn nor the prompt, and it outlives the wait for a server that is down', async ($, on) => {
  mock.env(on, { HOME: '/home' })
  const limits: (number | undefined)[] = []
  on('session.id', () => ({ value: 'aaaaaaaa-1111-2222-3333-444444444444' }))
  on('command.register', () => ({ value: { command: 'sidecar' } }))
  on('process.run', async ($, e) => {
    if (!e.argv.includes('--heard')) return { value: ran }
    limits.push(e.init?.timeoutMs)
    return new Promise(() => undefined)
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('prompt.submit', ($, e) => ({ text: e.text }))

  await $.session.start({ cwd: '/r', surface: null, isInteractive: false })
  await $.turn.complete({ durationMs: 1, isAborted: false, turnId: 't', answer: 'Finished.', reason: 'answer' })
  await $.prompt.submit({ text: 'and now this', origin: { kind: 'composer' }, wait: false })
  await new Promise(done => setTimeout(done, 50))

  expect(limits.length).toBe(2)
  expect(limits.every(limit => (limit ?? 0) > 30_000)).toBe(true)
})

test('what the user types as /sidecar says it was typed, so a decide at an agent\'s prompt stays their', async ($, on) => {
  mock.env(on, { HOME: '/home' })
  const runs: (readonly string[])[] = []
  on('session.id', () => ({ value: 'aaaaaaaa-1111-2222-3333-444444444444' }))
  on('command.register', () => ({ value: { command: 'sidecar' } }))
  on('process.run', ($, e) => {
    runs.push(e.argv)
    return { value: ran }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/r', surface: null, isInteractive: false })
  await $.command.run({ command: 'sidecar', args: 'task board decide 1' })

  const typed = runs.find(argv => argv.includes('decide'))
  expect(typed?.includes('SIDECAR_TYPED=1')).toBe(true)
})
