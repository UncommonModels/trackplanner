// Undo and redo over immutable documents.
export class History {
  constructor(doc, limit = 1000) {
    this.limit = limit;
    this.reset(doc);
  }
  reset(doc) {
    this.doc = doc;
    this.past = [];
    this.future = [];
    this.saved = doc;
  }
  commit(label, doc) {
    if (doc === this.doc) return false;
    this.past.push({ label, doc: this.doc });
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
    this.doc = doc;
    return true;
  }
  /** Replace the result of the last step, keeping it one step. */
  amend(label, doc) {
    if (!this.past.length) return this.commit(label, doc);
    this.past[this.past.length - 1].label = label;
    this.future = [];
    this.doc = doc;
    return true;
  }
  undo() {
    const s = this.past.pop();
    if (!s) return null;
    this.future.push({ label: s.label, doc: this.doc });
    this.doc = s.doc;
    return s.label;
  }
  redo() {
    const s = this.future.pop();
    if (!s) return null;
    this.past.push({ label: s.label, doc: this.doc });
    this.doc = s.doc;
    return s.label;
  }
  get undoLabel() { return this.past[this.past.length - 1]?.label || null; }
  get redoLabel() { return this.future[this.future.length - 1]?.label || null; }
  get dirty() { return this.doc !== this.saved; }
}
