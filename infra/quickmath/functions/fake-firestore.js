// Test double: in-memory Firestore with optimistic transactions. A commit whose
// reads have changed since is retried, as the real one would be. Query reads in
// a transaction are tracked too, so an insert into a read collection conflicts.
export function createFakeFirestore() {
  const docs = new Map();
  const stats = { retries: 0 };
  let clock = 0; // global version counter: a deleted and recreated doc never looks unchanged
  const id = path => path.slice(path.lastIndexOf("/") + 1);
  const snap = path => ({ id: id(path), exists: docs.has(path), data: () => structuredClone(docs.get(path)?.data) });
  const write = (path, data) => docs.set(path, { data: structuredClone(data), version: ++clock });
  const apply = ops => {
    for (const { type, path } of ops) {
      if (type === "create" && docs.has(path)) throw new Error(`ALREADY_EXISTS ${path}`);
      if (type === "update" && !docs.has(path)) throw new Error(`NOT_FOUND ${path}`);
    }
    for (const { type, path, data } of ops) {
      if (type === "delete") docs.delete(path);
      else write(path, type === "update" ? { ...docs.get(path).data, ...data } : data);
    }
  };
  const writer = ops => ({
    ...Object.fromEntries(["create", "set", "update"].map(type => [type, (ref, data) => { ops.push({ type, path: ref.path, data }); }])),
    delete: ref => { ops.push({ type: "delete", path: ref.path }); },
  });
  const inCollection = path => [...docs.keys()].filter(key => key.startsWith(`${path}/`) && !key.slice(path.length + 1).includes("/"));
  const doc = path => ({ path, get: async () => snap(path), collection: name => collection(`${path}/${name}`) });
  const collection = path => {
    const query = {
      queryPath: path,
      doc: id => doc(`${path}/${id}`),
      select: () => query,
      limit: () => query,
      count: () => ({ get: async () => ({ data: () => ({ count: inCollection(path).length }) }) }),
      get: async () => ({ docs: inCollection(path).map(snap) }),
    };
    return query;
  };
  const signature = path => inCollection(path).map(key => `${key}@${docs.get(key).version}`).join(",");
  return {
    docs, stats, doc, collection,
    batch() { const ops = []; return { ...writer(ops), commit: async () => apply(ops) }; },
    async runTransaction(run) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const ops = [];
        const reads = new Map();
        const result = await run({
          ...writer(ops),
          get: async ref => {
            if (ops.length) throw new Error("reads must precede writes");
            let value;
            if (ref.queryPath !== undefined) {
              reads.set(`query:${ref.queryPath}`, signature(ref.queryPath));
              value = { docs: inCollection(ref.queryPath).map(snap) };
            } else {
              reads.set(ref.path, docs.get(ref.path)?.version);
              value = snap(ref.path);
            }
            await new Promise(resolve => setImmediate(resolve)); // let others interleave
            return value;
          },
        });
        const unchanged = ([key, seen]) => key.startsWith("query:") ? signature(key.slice(6)) === seen : docs.get(key)?.version === seen;
        if ([...reads].every(unchanged)) { apply(ops); return result; }
        stats.retries += 1;
      }
      throw new Error("ABORTED");
    },
  };
}
