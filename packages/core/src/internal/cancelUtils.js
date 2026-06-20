import * as is from '@redux-saga/is'
import { isDevelopment } from '#is-development'
import { check } from './utils'

export function isValidPattern(pattern) {
  if (pattern === '*') {
    return true
  }

  if (is.string(pattern) || is.symbol(pattern) || is.stringableFunc(pattern)) {
    return true
  }

  if (is.array(pattern)) {
    return pattern.every(isValidPattern)
  }

  if (is.func(pattern)) {
    return true
  }

  return false
}

export function matchTaskName(pattern, name) {
  if (!name) {
    return false
  }

  if (pattern === '*') {
    return true
  }

  if (is.string(pattern)) {
    return name === String(pattern)
  }

  if (is.symbol(pattern)) {
    return name === pattern
  }

  if (is.array(pattern)) {
    return pattern.some((p) => matchTaskName(p, name))
  }

  if (is.stringableFunc(pattern)) {
    return name === String(pattern)
  }

  if (is.func(pattern)) {
    try {
      return !!pattern(name)
    } catch (err) {
      if (isDevelopment) {
        // eslint-disable-next-line no-console
        console.error(`cancelAll: predicate function threw an error for name "${name}":`, err)
      }
      return false
    }
  }

  return false
}

export function runCancelAllEffect(env, pattern, cb, { task }) {
  if (isDevelopment) {
    check(pattern, is.notUndef, 'cancelAll(pattern): pattern is undefined')
  }

  const allTasks = task.queue.getTasks()

  const forkedTasks = allTasks.filter((t) => typeof t.isRunning === 'function')

  const matchingTasks = forkedTasks.filter((t) => {
    if (!t.meta || !t.meta.name) {
      return false
    }
    return matchTaskName(pattern, t.meta.name)
  })

  matchingTasks.forEach((t) => {
    if (t.isRunning()) {
      t.cancel()
    }
  })

  cb(matchingTasks)
}

export const validateCancelOnErrorArgs = (saga, errorSelector) => {
  if (isDevelopment) {
    check(saga, is.notUndef, 'cancelOnError(saga, errorSelector): saga is undefined')
    check(saga, is.func, 'cancelOnError(saga, errorSelector): saga must be a function')
    check(errorSelector, is.notUndef, 'cancelOnError(saga, errorSelector): errorSelector is undefined')
    check(errorSelector, is.func, 'cancelOnError(saga, errorSelector): errorSelector must be a function')
  }
}
