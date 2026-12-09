import assert from 'node:assert/strict';
export function databaseFixture() {
  const docs = new Map();
  let pending = Promise.resolve();
  const db = {
    collection: name => ({ doc: id => `${name}/${id}` }),
    runTransaction(fn) {
      const run = pending.then(async () => {
        const writes = [];
        const result = await fn({
          get: async ref => { assert.equal(writes.length, 0, 'all transaction reads precede writes'); return { exists: docs.has(ref), data: () => structuredClone(docs.get(ref)) }; },
          set: (ref, value) => writes.push([ref, structuredClone(value)]),
          create: (ref, value) => { assert(!docs.has(ref)); writes.push([ref, structuredClone(value)]); },
        });
        for (const [ref, value] of writes) docs.set(ref, value);
        return result;
      });
      pending = run.catch(() => {});
      return run;
    },
  };
  return { db, docs, Timestamp: { fromMillis: value => value } };
}
