import { describe, expect, it, jest } from '@jest/globals'

import {
  isTransientFetchFailure,
  shouldRetryHttpForGet,
  throwUnlessRetryableGet,
  TRANSIENT_RETRY_ATTEMPTS,
  TransientHttpError,
  withTransientRetries,
} from '@/lib/api/timedFetch'

describe('shouldRetryHttpForGet', () => {
  it.each([408, 425, 429, 500, 502, 503, 504])('retries %i', (status) => {
    expect(shouldRetryHttpForGet(status)).toBe(true)
  })

  it.each([400, 401, 403, 404, 409, 422, 499])(
    'does not retry %i',
    (status) => {
      expect(shouldRetryHttpForGet(status)).toBe(false)
    },
  )
})

describe('isTransientFetchFailure', () => {
  it.each([
    ['TransientHttpError', new TransientHttpError(503)],
    ['TypeError (network failure)', new TypeError('Network request failed')],
    ['AbortError', new DOMException('aborted', 'AbortError')],
    ['TimeoutError', new DOMException('timed out', 'TimeoutError')],
  ])('treats %s as transient', (_label, reason) => {
    expect(isTransientFetchFailure(reason)).toBe(true)
  })

  it.each([
    ['plain Error', new Error('boom')],
    ['other DOMException', new DOMException('nope', 'NotFoundError')],
    ['string', 'boom'],
    ['undefined', undefined],
  ])('treats %s as non-transient', (_label, reason) => {
    expect(isTransientFetchFailure(reason)).toBe(false)
  })
})

describe('throwUnlessRetryableGet', () => {
  it('does nothing for an ok response', () => {
    expect(() =>
      throwUnlessRetryableGet(new Response(null, { status: 200 }), 'ctx'),
    ).not.toThrow()
  })

  it('throws TransientHttpError for a retryable status', () => {
    let thrown: unknown
    try {
      throwUnlessRetryableGet(new Response(null, { status: 503 }), 'ctx')
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeInstanceOf(TransientHttpError)
    expect((thrown as TransientHttpError).status).toBe(503)
  })

  it('throws a non-transient Error with context for other failures', () => {
    let thrown: unknown
    try {
      throwUnlessRetryableGet(
        new Response(null, { status: 404 }),
        'GET /groceries',
      )
    } catch (e) {
      thrown = e
    }
    expect(thrown).toBeInstanceOf(Error)
    expect(thrown).not.toBeInstanceOf(TransientHttpError)
    expect((thrown as Error).message).toBe('GET /groceries: 404')
    expect(isTransientFetchFailure(thrown)).toBe(false)
  })
})

describe('withTransientRetries', () => {
  it('returns the first successful result without retrying', async () => {
    const fn = jest.fn<() => Promise<string>>().mockResolvedValue('ok')

    await expect(
      withTransientRetries(TRANSIENT_RETRY_ATTEMPTS, fn),
    ).resolves.toBe('ok')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries after a transient failure', async () => {
    const fn = jest
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new TransientHttpError(503))
      .mockResolvedValueOnce('ok')

    await expect(
      withTransientRetries(TRANSIENT_RETRY_ATTEMPTS, fn),
    ).resolves.toBe('ok')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('gives up after the attempt limit and rethrows the last error', async () => {
    const first = new TransientHttpError(502)
    const last = new TransientHttpError(503)
    const fn = jest
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(first)
      .mockRejectedValueOnce(last)

    await expect(
      withTransientRetries(TRANSIENT_RETRY_ATTEMPTS, fn),
    ).rejects.toBe(last)
    expect(fn).toHaveBeenCalledTimes(TRANSIENT_RETRY_ATTEMPTS)
  })

  it('does not retry a non-transient error', async () => {
    const err = new Error('GET /groceries: 404')
    const fn = jest.fn<() => Promise<string>>().mockRejectedValue(err)

    await expect(
      withTransientRetries(TRANSIENT_RETRY_ATTEMPTS, fn),
    ).rejects.toBe(err)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
