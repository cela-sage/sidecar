import { expect, mock, test } from 'claude-code/testing'
import type { Engine, TestBody } from 'claude-code/testing'

type On = Parameters<TestBody>[1]

const turn = { answer: '', durationMs: 1, isAborted: false, turnId: 't1' }

const signedIn = (on: On) => {
  const state = { isIn: false, reached: [] as string[] }
  on('session.authorize', () => ({ value: state.isIn ? { handle: 'h', kind: 'bearer' as const } : null }))
  on('prompt.submit', (_, e) => {
    state.reached.push(e.text)
    return { text: e.text }
  })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  return state
}

const ask = ($: Engine, text: string) => $.prompt.submit({ text, origin: { kind: 'composer' } })

test('an ask that failed for want of a login runs again once a login lands, and only once', async ($, on) => {
  const clock = mock.clock(on)
  const login = signedIn(on)

  await ask($, 'ship the login fix')
  await $.turn.complete({ ...turn, reason: 'error' })
  await clock.advance(9000)
  expect(login.reached).toEqual(['ship the login fix'])

  login.isIn = true
  await clock.advance(9000)
  expect(login.reached).toEqual(['ship the login fix', 'ship the login fix'])
})

test('an error with a login held, or an ask answered after the failure, runs nothing again', async ($, on) => {
  const clock = mock.clock(on)
  const login = signedIn(on)

  await ask($, 'first')
  await $.turn.complete({ ...turn, reason: 'error' })
  login.isIn = true
  await ask($, 'second')
  await $.turn.complete({ ...turn, turnId: 't2', reason: 'answer' })
  await $.turn.complete({ ...turn, turnId: 't3', reason: 'error' })
  await clock.advance(9000)

  expect(login.reached).toEqual(['first', 'second'])
})
