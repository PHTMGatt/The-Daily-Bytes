import { MongoClient, ObjectId } from 'mongodb';

// A small in-memory stand-in for the few MongoDB features this server uses. It only enforces the
// unique indexes the server itself creates, and throws on anything it does not know.

// Ids and dates are compared by their value, like the database does.
const plain = (value) => {
  if (value instanceof ObjectId) return String(value);
  return value instanceof Date ? value.getTime() : value;
};
const same = (a, b) => plain(a) === plain(b);

const matchesField = (value, rule) => {
  const isOperator = rule && typeof rule === 'object' && !(rule instanceof ObjectId) && !(rule instanceof Date);
  if (!isOperator) return same(value, rule);
  return Object.entries(rule).every(([operator, operand]) => {
    if (operator === '$lte') return plain(value) <= plain(operand);
    if (operator === '$lt') return plain(value) < plain(operand);
    if (operator === '$gt') return plain(value) > plain(operand);
    if (operator === '$ne') return !same(value, operand);
    if (operator === '$exists') return (value !== undefined) === operand;
    throw new Error(`fake mongo: unknown query operator ${operator}`);
  });
};

const matches = (doc, filter = {}) => Object.entries(filter).every(([field, rule]) =>
  (field === '$or' ? rule.some((choice) => matches(doc, choice)) : matchesField(doc[field], rule)));

const typeName = (value) => {
  if (value === undefined) return 'missing';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value === 'number' ? 'int' : typeof value;
};

const evaluate = (expression, doc) => {
  if (typeof expression === 'string' && expression.startsWith('$')) return doc[expression.slice(1)];
  if (!expression || typeof expression !== 'object') return expression;
  const [[operator, operand]] = Object.entries(expression);
  if (operator === '$type') return typeName(evaluate(operand, doc));
  if (operator === '$eq') return evaluate(operand[0], doc) === evaluate(operand[1], doc);
  if (operator === '$cond') return evaluate(operand[0], doc) ? evaluate(operand[1], doc) : evaluate(operand[2], doc);
  if (operator === '$substrCP') {
    const [text, start, length] = operand.map((part) => evaluate(part, doc));
    if (typeof text !== 'string') throw new Error('fake mongo: $substrCP needs text');
    return Array.from(text).slice(start, start + length).join('');
  }
  throw new Error(`fake mongo: unknown expression ${operator}`);
};

const project = (doc, spec) => {
  if (!spec) return { ...doc };
  const rules = Object.entries(spec);
  if (rules.every(([, rule]) => rule === 0)) {
    return Object.fromEntries(Object.entries(doc).filter(([field]) => !(field in spec)));
  }
  const result = spec._id === 0 ? {} : { _id: doc._id };
  for (const [field, rule] of rules) {
    if (rule === 0) continue;
    const value = rule === 1 ? doc[field] : evaluate(rule, doc);
    if (value !== undefined) result[field] = value;
  }
  return result;
};

const sortBy = (docs, spec) => {
  const fields = Object.entries(spec);
  return [...docs].sort((a, b) => {
    const [field, direction] = fields.find(([name]) => !same(a[name], b[name])) ?? fields[0];
    if (same(a[field], b[field])) return 0;
    return plain(a[field]) < plain(b[field]) ? -direction : direction;
  });
};

class FakeCollection {
  docs = [];
  indexes = [];

  constructor(db, name) { this.db = db; this.name = name; }

  // Only saved_articles takes part in connection-loss faults and the size count; account lookups
  // (users, auth_tokens) run plainly, so adding them does not shift what those tests measure.
  run(operation, work) {
    if (this.name === 'saved_articles') return this.db.run(operation, work);
    return new Promise((resolve, reject) => setTimeout(() => { try { resolve(work()); } catch (error) { reject(error); } }, 1));
  }

  sent(doc) { return this.name === 'saved_articles' ? this.db.sent(doc) : { ...doc }; }

  async createIndex(key, options = {}) {
    this.indexes.push({ fields: Object.keys(key), ...options });
  }

  add(doc) {
    for (const { fields, unique, partialFilterExpression } of this.indexes) {
      if (!unique || !matches(doc, partialFilterExpression)) continue;
      const clash = this.docs.some((other) =>
        matches(other, partialFilterExpression) && fields.every((field) => same(other[field], doc[field])));
      if (clash) throw Object.assign(new Error(`E11000 duplicate key on ${this.name} ${fields}`), { code: 11000 });
    }
    this.docs.push({ _id: new ObjectId(), ...doc });
  }

  insertOne(doc) { return this.run('insertOne', () => { this.add(doc); return { acknowledged: true }; }); }

  updateOne(filter, update, options) {
    return this.run('updateOne', () => {
      if (!options?.upsert) return this.change(filter, update);
      if (Object.keys(update).join() !== '$setOnInsert') throw new Error('fake mongo: unknown update');
      if (this.docs.some((doc) => matches(doc, filter))) return { upsertedCount: 0 };
      this.add(update.$setOnInsert);
      return { upsertedCount: 1 };
    });
  }

  updateMany(filter, update) {
    return this.run('updateMany', () => {
      const ids = this.docs.filter((doc) => matches(doc, filter)).map(({ _id }) => _id);
      ids.forEach((_id) => this.change({ _id }, update));
      return { matchedCount: ids.length, modifiedCount: ids.length };
    });
  }

  /** $set, $inc and $unset on the first match (no upsert). */
  change(filter, update) {
    const doc = this.docs.find((candidate) => matches(candidate, filter));
    if (!doc) return { matchedCount: 0, modifiedCount: 0 };
    for (const [operator, fields] of Object.entries(update)) {
      for (const [field, value] of Object.entries(fields)) {
        if (operator === '$set') doc[field] = value;
        else if (operator === '$inc') doc[field] = (doc[field] ?? 0) + value;
        else if (operator === '$unset') delete doc[field];
        else throw new Error(`fake mongo: unknown update ${operator}`);
      }
    }
    return { matchedCount: 1, modifiedCount: 1 };
  }

  /** $inc and $set, and with upsert also $setOnInsert for a new document. Answers with the new version. */
  findOneAndUpdate(filter, { $setOnInsert = {}, ...update }, { upsert, returnDocument } = {}) {
    if (returnDocument !== 'after') throw new Error('fake mongo: only the new version is known');
    return this.run('findOneAndUpdate', () => {
      if (upsert && !this.docs.some((doc) => matches(doc, filter))) this.add({ ...filter, ...$setOnInsert });
      this.change(filter, update);
      const doc = this.docs.find((candidate) => matches(candidate, filter));
      return doc ? this.sent(doc) : null;
    });
  }

  findOneAndDelete(filter) {
    return this.run('findOneAndDelete', () => {
      const index = this.docs.findIndex((doc) => matches(doc, filter));
      return index >= 0 ? this.sent(this.docs.splice(index, 1)[0]) : null;
    });
  }

  deleteMany(filter) {
    return this.run('deleteMany', () => {
      const before = this.docs.length;
      this.docs = this.docs.filter((doc) => !matches(doc, filter));
      return { deletedCount: before - this.docs.length };
    });
  }

  deleteOne(filter) {
    return this.run('deleteOne', () => {
      const index = this.docs.findIndex((doc) => matches(doc, filter));
      if (index >= 0) this.docs.splice(index, 1);
      return { deletedCount: index >= 0 ? 1 : 0 };
    });
  }

  countDocuments(filter, { limit = Infinity } = {}) {
    return this.run('countDocuments', () => Math.min(limit, this.docs.filter((doc) => matches(doc, filter)).length));
  }

  findOne(filter, { projection } = {}) {
    return this.run('findOne', () => {
      const doc = this.docs.find((candidate) => matches(candidate, filter));
      return doc ? this.sent(project(doc, projection)) : null;
    });
  }

  find(filter) {
    const steps = [{ $match: filter }];
    const cursor = {
      sort: (spec) => { steps.push({ $sort: spec }); return cursor; },
      limit: (count) => { steps.push({ $limit: count }); return cursor; },
      project: (spec) => { steps.push({ $project: spec }); return cursor; },
      toArray: () => this.run('find', () => this.pipeline(steps)),
    };
    return cursor;
  }

  aggregate(steps) { return { toArray: () => this.run('aggregate', () => this.pipeline(steps)) }; }

  pipeline(steps) {
    const docs = steps.reduce((current, step) => {
      const [[name, value]] = Object.entries(step);
      if (name === '$match') return current.filter((doc) => matches(doc, value));
      if (name === '$sort') return sortBy(current, value);
      if (name === '$skip') return current.slice(value);
      if (name === '$limit') return current.slice(0, value);
      if (name === '$project') return current.map((doc) => project(doc, value));
      throw new Error(`fake mongo: unknown step ${name}`);
    }, this.docs);
    return docs.map((doc) => this.sent(doc));
  }
}

export class FakeDb {
  collections = new Map();
  /** Characters sent to the server, to show how much one request loads. */
  charactersSent = 0;
  /** Connection loss: from one operation on, each fails before it is applied, or after (the answer is lost). */
  fault = null;

  collection(name) {
    if (!this.collections.has(name)) this.collections.set(name, new FakeCollection(this, name));
    return this.collections.get(name);
  }

  sent(doc) {
    this.charactersSent += JSON.stringify(doc).length;
    return { ...doc };
  }

  // Every operation takes a moment each way, so requests sent together really do overlap.
  async run(_name, operation) {
    const wait = () => new Promise((resolve) => setTimeout(resolve, 2));
    const fails = this.fault && this.fault.countdown-- <= 0 ? this.fault.when : null;
    await wait();
    if (fails === 'before') throw new Error('fake mongo: connection lost on saved_articles');
    const result = operation();
    await wait();
    if (fails === 'after') throw new Error('fake mongo: connection lost on saved_articles');
    return result;
  }
}

/** Makes the real driver hand out an in-memory database instead of opening a connection. */
export const installFakeMongo = (onOpen = () => {}) => {
  const db = new FakeDb();
  MongoClient.prototype.connect = async function connect() { return this; };
  MongoClient.prototype.db = function open(name) { onOpen(name); return db; };
  return db;
};
