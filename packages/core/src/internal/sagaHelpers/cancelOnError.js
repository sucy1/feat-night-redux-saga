import { fork, join, cancel } from '../io'
import { isDevelopment } from '#is-development'

export default function cancelOnError(saga, errorSelector, ...args) {
  function safeErrorSelector(err) {
    try {
      return !!errorSelector(err)
    } catch (selectorErr) {
      if (isDevelopment) {
        // eslint-disable-next-line no-console
        console.error(
          `cancelOnError: errorSelector function threw an error. Falling back to NOT cancelling. Original error:`,
          selectorErr,
        )
      }
      return false
    }
  }

  function* cancelOnErrorIterator() {
    const task = yield fork(saga, ...args)
    try {
      return yield join(task)
    } catch (err) {
      if (safeErrorSelector(err)) {
        yield cancel(task)
      }
      throw err
    }
  }

  return cancelOnErrorIterator()
}
