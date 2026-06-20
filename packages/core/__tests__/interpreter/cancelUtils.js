/* eslint-disable no-constant-condition */
import deferred from '@redux-saga/deferred'
import { arrayOfDeferred } from '@redux-saga/deferred'
import { createStore, applyMiddleware } from 'redux'
import sagaMiddleware from '../../src'
import * as io from '../../src/effects'

class NetworkError extends Error {
  constructor(message) {
    super(message)
    this.name = 'NetworkError'
  }
}

class TimeoutError extends Error {
  constructor(message) {
    super(message)
    this.name = 'TimeoutError'
  }
}

describe('cancelAll', () => {
  test('cancelAll: should cancel tasks matching string pattern', () => {
    const defs = arrayOfDeferred(3)
    let actual = []
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()

    function* fetchUsers() {
      try {
        actual.push(yield defs[0].promise)
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchUsers cancelled')
        }
      }
    }

    function* fetchPosts() {
      try {
        actual.push(yield defs[1].promise)
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchPosts cancelled')
        }
      }
    }

    function* fetchComments() {
      try {
        actual.push(yield defs[2].promise)
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchComments cancelled')
        }
      }
    }

    function* rootSaga() {
      yield io.fork(fetchUsers)
      yield io.fork(fetchPosts)
      yield io.fork(fetchComments)
      yield trigger.promise
      yield io.cancelAll('fetchUsers')
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => {
        trigger.resolve()
      })
      .then(() => defs[1].resolve('posts'))
      .then(() => defs[2].resolve('comments'))
      .then(() => defs[0].resolve('users'))

    return task.toPromise().then(() => {
      expect(actual).toContain('fetchUsers cancelled')
      expect(actual).toContain('posts')
      expect(actual).toContain('comments')
    })
  })

  test('cancelAll: should cancel tasks matching array pattern', () => {
    const defs = arrayOfDeferred(3)
    let actual = []
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()

    function* fetchUsers() {
      try {
        yield defs[0].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchUsers cancelled')
        }
      }
    }

    function* fetchPosts() {
      try {
        yield defs[1].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchPosts cancelled')
        }
      }
    }

    function* fetchComments() {
      try {
        yield defs[2].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchComments cancelled')
        }
      }
    }

    function* rootSaga() {
      yield io.fork(fetchUsers)
      yield io.fork(fetchPosts)
      yield io.fork(fetchComments)
      yield trigger.promise
      yield io.cancelAll(['fetchUsers', 'fetchPosts'])
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => trigger.resolve())
      .then(() => defs[2].resolve('comments done'))
      .then(() => defs[0].resolve('users done'))
      .then(() => defs[1].resolve('posts done'))

    return task.toPromise().then(() => {
      expect(actual).toContain('fetchUsers cancelled')
      expect(actual).toContain('fetchPosts cancelled')
      expect(actual).not.toContain('fetchComments cancelled')
    })
  })

  test('cancelAll: should cancel tasks matching predicate pattern', () => {
    const defs = arrayOfDeferred(3)
    let actual = []
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()

    function* fetchUsers() {
      try {
        yield defs[0].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchUsers cancelled')
        }
      }
    }

    function* watchAction() {
      try {
        yield defs[1].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('watchAction cancelled')
        }
      }
    }

    function* fetchPosts() {
      try {
        yield defs[2].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchPosts cancelled')
        }
      }
    }

    function* rootSaga() {
      yield io.fork(fetchUsers)
      yield io.fork(watchAction)
      yield io.fork(fetchPosts)
      yield trigger.promise
      yield io.cancelAll((name) => name.startsWith('fetch'))
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => trigger.resolve())
      .then(() => defs[1].resolve('action done'))
      .then(() => defs[0].resolve('users done'))
      .then(() => defs[2].resolve('posts done'))

    return task.toPromise().then(() => {
      expect(actual).toContain('fetchUsers cancelled')
      expect(actual).toContain('fetchPosts cancelled')
      expect(actual).not.toContain('watchAction cancelled')
    })
  })

  test('cancelAll: should return list of cancelled tasks', () => {
    const defs = arrayOfDeferred(2)
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()

    function* fetchUsers() {
      try {
        yield defs[0].promise
      } finally {
        if (yield io.cancelled()) {
          // cancelled
        }
      }
    }

    function* fetchPosts() {
      try {
        yield defs[1].promise
      } finally {
        if (yield io.cancelled()) {
          // cancelled
        }
      }
    }

    let cancelledTasks = []

    function* rootSaga() {
      yield io.fork(fetchUsers)
      yield io.fork(fetchPosts)
      yield trigger.promise
      cancelledTasks = yield io.cancelAll((name) => name.startsWith('fetch'))
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => trigger.resolve())
      .then(() => {
        defs[0].resolve('u')
        defs[1].resolve('p')
      })

    return task.toPromise().then(() => {
      expect(cancelledTasks.length).toBe(2)
      cancelledTasks.forEach((t) => {
        expect(t.isRunning()).toBe(false)
        expect(t.isCancelled()).toBe(true)
      })
    })
  })

  test('cancelAll: should not cancel already completed tasks', () => {
    const def1 = deferred()
    const def2 = deferred()
    let actual = []
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()

    function* fetchUsers() {
      try {
        actual.push(yield def1.promise)
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchUsers cancelled')
        }
      }
    }

    function* fetchPosts() {
      try {
        actual.push(yield def2.promise)
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchPosts cancelled')
        }
      }
    }

    function* rootSaga() {
      const usersTask = yield io.fork(fetchUsers)
      const postsTask = yield io.fork(fetchPosts)
      yield io.join(usersTask)
      yield io.join(postsTask)
      yield trigger.promise
      yield io.cancelAll('*')
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => {
        def1.resolve('users done')
        def2.resolve('posts done')
      })
      .then(() => trigger.resolve())

    return task.toPromise().then(() => {
      expect(actual).toContain('users done')
      expect(actual).toContain('posts done')
      expect(actual).not.toContain('fetchUsers cancelled')
      expect(actual).not.toContain('fetchPosts cancelled')
    })
  })

  test('cancelAll: should cancel nested forked children along with parent', () => {
    const defs = arrayOfDeferred(3)
    let actual = []
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()

    function* nestedChild() {
      try {
        yield defs[2].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('nestedChild cancelled')
        }
      }
    }

    function* fetchUsers() {
      try {
        yield io.fork(nestedChild)
        yield defs[0].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('fetchUsers cancelled')
        }
      }
    }

    function* otherTask() {
      try {
        yield defs[1].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('otherTask cancelled')
        }
      }
    }

    function* rootSaga() {
      yield io.fork(fetchUsers)
      yield io.fork(otherTask)
      yield trigger.promise
      yield io.cancelAll('fetchUsers')
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => trigger.resolve())
      .then(() => {
        defs[1].resolve('other done')
      })
      .then(() => {
        defs[0].resolve('users done')
        defs[2].resolve('nested done')
      })

    return task.toPromise().then(() => {
      expect(actual).toContain('fetchUsers cancelled')
      expect(actual).toContain('nestedChild cancelled')
      expect(actual).not.toContain('otherTask cancelled')
    })
  })

  test('cancelAll: wildcard * should cancel all forked tasks', () => {
    const defs = arrayOfDeferred(3)
    let actual = []
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()

    function* taskA() {
      try {
        yield defs[0].promise
      } finally {
        if (yield io.cancelled()) actual.push('taskA cancelled')
      }
    }

    function* taskB() {
      try {
        yield defs[1].promise
      } finally {
        if (yield io.cancelled()) actual.push('taskB cancelled')
      }
    }

    function* taskC() {
      try {
        yield defs[2].promise
      } finally {
        if (yield io.cancelled()) actual.push('taskC cancelled')
      }
    }

    function* rootSaga() {
      yield io.fork(taskA)
      yield io.fork(taskB)
      yield io.fork(taskC)
      yield trigger.promise
      yield io.cancelAll('*')
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => trigger.resolve())
      .then(() => {
        defs[0].resolve('a')
        defs[1].resolve('b')
        defs[2].resolve('c')
      })

    return task.toPromise().then(() => {
      expect(actual).toContain('taskA cancelled')
      expect(actual).toContain('taskB cancelled')
      expect(actual).toContain('taskC cancelled')
    })
  })

  test('cancelAll: should return empty array when no tasks match', () => {
    const def1 = deferred()
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()
    let cancelledTasks = null

    function* onlyTask() {
      try {
        yield def1.promise
      } finally {
        if (yield io.cancelled()) {
          // cancelled
        }
      }
    }

    function* rootSaga() {
      yield io.fork(onlyTask)
      yield trigger.promise
      cancelledTasks = yield io.cancelAll('nonExistentPattern')
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => trigger.resolve())
      .then(() => def1.resolve('done'))

    return task.toPromise().then(() => {
      expect(Array.isArray(cancelledTasks)).toBe(true)
      expect(cancelledTasks.length).toBe(0)
    })
  })

  test('cancelAll: predicate throwing should not crash, treat as non-match', () => {
    const defs = arrayOfDeferred(2)
    let actual = []
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()

    function* taskA() {
      try {
        actual.push(yield defs[0].promise)
      } finally {
        if (yield io.cancelled()) actual.push('taskA cancelled')
      }
    }

    function* taskB() {
      try {
        yield defs[1].promise
      } finally {
        if (yield io.cancelled()) actual.push('taskB cancelled')
      }
    }

    function* rootSaga() {
      yield io.fork(taskA)
      yield io.fork(taskB)
      yield trigger.promise
      yield io.cancelAll((name) => {
        if (name === 'taskA') {
          throw new Error('predicate exploded')
        }
        return name === 'taskB'
      })
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => trigger.resolve())
      .then(() => {
        defs[0].resolve('a done')
        defs[1].resolve('b done')
      })

    return task.toPromise().then(() => {
      expect(actual).toContain('a done')
      expect(actual).not.toContain('taskA cancelled')
      expect(actual).toContain('taskB cancelled')
    })
  })

  test('cancelAll: used inside a forked saga should cancel only its own children', () => {
    const defs = arrayOfDeferred(3)
    let actual = []
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let trigger = deferred()

    function* siblingTask() {
      try {
        actual.push(yield defs[2].promise)
      } finally {
        if (yield io.cancelled()) actual.push('siblingTask cancelled')
      }
    }

    function* childOfParent() {
      try {
        yield defs[1].promise
      } finally {
        if (yield io.cancelled()) actual.push('childOfParent cancelled')
      }
    }

    function* parentSaga() {
      yield io.fork(childOfParent)
      yield trigger.promise
      yield io.cancelAll('*')
    }

    function* rootSaga() {
      yield io.fork(siblingTask)
      yield io.fork(parentSaga)
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => trigger.resolve())
      .then(() => {
        defs[0].resolve('0')
        defs[1].resolve('1')
        defs[2].resolve('2')
      })

    return task.toPromise().then(() => {
      expect(actual).toContain('childOfParent cancelled')
      expect(actual).toContain('2')
      expect(actual).not.toContain('siblingTask cancelled')
    })
  })
})

describe('cancelOnError', () => {
  test('cancelOnError: should cancel saga and its attached forked children when errorSelector matches', () => {
    const defs = arrayOfDeferred(2)
    let actual = []
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* childTask() {
      try {
        yield defs[1].promise
      } finally {
        if (yield io.cancelled()) {
          actual.push('childTask cancelled')
        }
      }
    }

    function* mainTask() {
      yield io.fork(childTask)
      yield defs[0].promise
      throw new NetworkError('network failure')
    }

    function* rootSaga() {
      try {
        yield io.cancelOnError(mainTask, (err) => err instanceof NetworkError)
      } catch (err) {
        actual.push(`caught: ${err.name}`)
      }
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => defs[0].resolve('done'))
      .then(() => defs[1].resolve('child done'))

    return task.toPromise().then(() => {
      expect(actual).toContain('caught: NetworkError')
      expect(actual).toContain('childTask cancelled')
    })
  })

  test('cancelOnError: should NOT re-cancel when errorSelector does not match', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let cancelCalls = 0

    function* mainTask() {
      yield io.delay(5)
      throw new TimeoutError('timeout')
    }

    const originalMainTask = mainTask
    function* rootSaga() {
      try {
        yield io.cancelOnError(originalMainTask, (err) => err instanceof NetworkError)
      } catch (err) {
        cancelCalls++
        expect(err.name).toBe('TimeoutError')
      }
    }

    return middleware
      .run(rootSaga)
      .toPromise()
      .then(() => {
        expect(cancelCalls).toBe(1)
      })
  })

  test('cancelOnError: spawn(detached) tasks should still run when errorSelector does not match', () => {
    const def1 = deferred()
    const def2 = deferred()
    let actual = []
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* detachedChild() {
      try {
        actual.push(yield def2.promise)
      } finally {
        if (yield io.cancelled()) {
          actual.push('detachedChild cancelled')
        }
      }
    }

    function* mainTask() {
      yield io.spawn(detachedChild)
      yield def1.promise
      throw new TimeoutError('timeout')
    }

    function* rootSaga() {
      try {
        yield io.cancelOnError(mainTask, (err) => err instanceof NetworkError)
      } catch (err) {
        actual.push(`caught: ${err.name}`)
      }
    }

    const task = middleware.run(rootSaga)

    Promise.resolve()
      .then(() => def1.resolve('done'))
      .then(() => def2.resolve('spawned child done'))

    return task
      .toPromise()
      .then(() => new Promise((res) => setTimeout(res, 10)))
      .then(() => {
        expect(actual).toContain('caught: TimeoutError')
        expect(actual).toContain('spawned child done')
      })
  })

  test('cancelOnError: should pass arguments to wrapped saga', () => {
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let receivedArgs = []

    function* mainTask(a, b, c) {
      receivedArgs = [a, b, c]
      return a + b + c
    }

    function* rootSaga() {
      const result = yield io.cancelOnError(mainTask, () => false, 1, 2, 3)
      return result
    }

    return middleware
      .run(rootSaga)
      .toPromise()
      .then((result) => {
        expect(receivedArgs).toEqual([1, 2, 3])
        expect(result).toBe(6)
      })
  })

  test('cancelOnError: should return result when saga completes successfully', () => {
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* mainTask() {
      yield io.delay(10)
      return 'success result'
    }

    function* rootSaga() {
      return yield io.cancelOnError(mainTask, () => true)
    }

    return middleware
      .run(rootSaga)
      .toPromise()
      .then((result) => {
        expect(result).toBe('success result')
      })
  })

  test('cancelOnError: should re-throw error after cancellation', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* mainTask() {
      throw new NetworkError('network failure')
    }

    function* rootSaga() {
      try {
        yield io.cancelOnError(mainTask, (err) => err instanceof NetworkError)
      } catch (err) {
        return `handled: ${err.message}`
      }
    }

    return middleware
      .run(rootSaga)
      .toPromise()
      .then((result) => {
        expect(result).toBe('handled: network failure')
      })
  })

  test('cancelOnError: error thrown inside nested call should trigger cancellation of attached children', () => {
    const def = deferred()
    let actual = []
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* cleanupTask() {
      try {
        actual.push(yield def.promise)
      } finally {
        if (yield io.cancelled()) {
          actual.push('cleanup cancelled')
        }
      }
    }

    function* nested() {
      yield io.fork(cleanupTask)
      throw new NetworkError('nested failure')
    }

    function* mainTask() {
      yield io.call(nested)
    }

    function* rootSaga() {
      try {
        yield io.cancelOnError(mainTask, (err) => err instanceof NetworkError)
      } catch (err) {
        actual.push(`caught: ${err.name}`)
      }
    }

    const task = middleware.run(rootSaga)

    return task
      .toPromise()
      .then(() => new Promise((res) => setTimeout(res, 10)))
      .then(() => def.resolve('never'))
      .then(() => {
        expect(actual).toContain('caught: NetworkError')
        expect(actual).toContain('cleanup cancelled')
      })
  })

  test('cancelOnError: should handle synchronously thrown error', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let actual = []

    function* syncErrorSaga() {
      throw new NetworkError('sync error')
    }

    function* rootSaga() {
      try {
        yield io.cancelOnError(syncErrorSaga, (e) => e instanceof NetworkError)
      } catch (e) {
        actual.push(e.message)
      }
    }

    return middleware
      .run(rootSaga)
      .toPromise()
      .then(() => {
        expect(actual).toContain('sync error')
      })
  })

  test('cancelOnError: saga completing synchronously should return value', () => {
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* syncReturnSaga() {
      return 42
    }

    function* rootSaga() {
      return yield io.cancelOnError(syncReturnSaga, () => true)
    }

    return middleware
      .run(rootSaga)
      .toPromise()
      .then((result) => {
        expect(result).toBe(42)
      })
  })

  test('cancelOnError: errorSelector throwing should fall back (no cancel of detached tasks, still throw original error)', () => {
    const def = deferred()
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let actual = []

    function* detachedChild() {
      try {
        actual.push(yield def.promise)
      } finally {
        if (yield io.cancelled()) {
          actual.push('detachedChild cancelled')
        }
      }
    }

    function* mainSaga() {
      yield io.spawn(detachedChild)
      yield io.delay(5)
      throw new NetworkError('original error')
    }

    function brokenSelector(e) {
      throw new Error('selector itself is broken')
    }

    function* rootSaga() {
      try {
        yield io.cancelOnError(mainSaga, brokenSelector)
      } catch (e) {
        actual.push(`caught: ${e.message}`)
      }
    }

    const task = middleware.run(rootSaga)

    return task
      .toPromise()
      .then(() => new Promise((res) => setTimeout(res, 10)))
      .then(() => def.resolve('detached child completed'))
      .then(() => {
        expect(actual).toContain('caught: original error')
        expect(actual).toContain('detached child completed')
        expect(actual).not.toContain('detachedChild cancelled')
      })
  })

  test('cancelOnError: non-generator function saga (normal function returning promise)', () => {
    const middleware = sagaMiddleware()
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function promiseSaga(a, b) {
      return Promise.resolve(a + b)
    }

    function* rootSaga() {
      return yield io.cancelOnError(promiseSaga, () => false, 10, 20)
    }

    return middleware
      .run(rootSaga)
      .toPromise()
      .then((result) => {
        expect(result).toBe(30)
      })
  })

  test('cancelOnError: promise rejection handled by selector', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))
    let actual = []

    function promiseRejectSaga() {
      return Promise.reject(new NetworkError('rejected'))
    }

    function* rootSaga() {
      try {
        yield io.cancelOnError(promiseRejectSaga, (e) => e instanceof NetworkError)
      } catch (e) {
        actual.push(e.message)
      }
    }

    return middleware
      .run(rootSaga)
      .toPromise()
      .then(() => {
        expect(actual).toContain('rejected')
      })
  })
})

describe('cancelAll dev mode validation', () => {
  test('cancelAll: should throw if pattern is undefined', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* saga() {
      yield io.cancelAll(undefined)
    }

    const promise = middleware.run(saga).toPromise()
    return expect(promise).rejects.toThrow('cancelAll(pattern): argument pattern is not valid')
  })

  test('cancelAll: should throw if pattern is not valid', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* saga() {
      yield io.cancelAll({ invalid: true })
    }

    const promise = middleware.run(saga).toPromise()
    return expect(promise).rejects.toThrow('cancelAll(pattern): argument pattern is not valid')
  })

  test('cancelAll: should throw if array contains invalid pattern', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* saga() {
      yield io.cancelAll(['valid', { invalid: true }])
    }

    const promise = middleware.run(saga).toPromise()
    return expect(promise).rejects.toThrow('cancelAll(pattern): argument pattern is not valid')
  })
})

describe('cancelOnError dev mode validation', () => {
  test('cancelOnError: should throw if saga is undefined', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* saga() {
      yield io.cancelOnError(undefined, () => true)
    }

    const promise = middleware.run(saga).toPromise()
    return expect(promise).rejects.toThrow('cancelOnError(saga, errorSelector): saga is undefined')
  })

  test('cancelOnError: should throw if saga is not a function', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* saga() {
      yield io.cancelOnError('not a function', () => true)
    }

    const promise = middleware.run(saga).toPromise()
    return expect(promise).rejects.toThrow('cancelOnError(saga, errorSelector): saga must be a function')
  })

  test('cancelOnError: should throw if errorSelector is undefined', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* innerSaga() {
      return 1
    }

    function* saga() {
      yield io.cancelOnError(innerSaga, undefined)
    }

    const promise = middleware.run(saga).toPromise()
    return expect(promise).rejects.toThrow('cancelOnError(saga, errorSelector): errorSelector is undefined')
  })

  test('cancelOnError: should throw if errorSelector is not a function', () => {
    const middleware = sagaMiddleware({
      onError: () => {},
    })
    createStore(() => ({}), {}, applyMiddleware(middleware))

    function* innerSaga() {
      return 1
    }

    function* saga() {
      yield io.cancelOnError(innerSaga, 'not a function')
    }

    const promise = middleware.run(saga).toPromise()
    return expect(promise).rejects.toThrow('cancelOnError(saga, errorSelector): errorSelector must be a function')
  })
})
