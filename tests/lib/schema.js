// A small JSON Schema checker with just the keywords the OMRIF schema uses.
const typeOk = {
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: Array.isArray, string: (v) => typeof v === 'string', boolean: (v) => typeof v === 'boolean',
  number: (v) => typeof v === 'number' && Number.isFinite(v), integer: Number.isInteger, null: (v) => v === null,
};
const KNOWN = new Set(['$schema', '$id', '$comment', 'title', 'type', 'properties', 'required', 'items', 'minItems', 'maxItems', 'minimum', 'maximum', 'enum', 'pattern', 'oneOf']);

export function validate(schema, value, path = '$') {
  const errors = [], bad = (m) => errors.push(`${path}: ${m}`);
  for (const k of Object.keys(schema)) if (!KNOWN.has(k)) throw new Error(`Schema keyword not supported: ${k}`);
  if (schema.type && ![].concat(schema.type).some((t) => typeOk[t](value))) { bad(`is not ${schema.type}`); return errors; }
  if (schema.enum && !schema.enum.includes(value)) bad(`${JSON.stringify(value)} is not allowed`);
  if (typeof value === 'number') {
    if (value < schema.minimum) bad(`${value} is below ${schema.minimum}`);
    if (value > schema.maximum) bad(`${value} is above ${schema.maximum}`);
  }
  if (schema.pattern && typeof value === 'string' && !new RegExp(schema.pattern).test(value)) bad(`${value} does not match the pattern`);
  if (Array.isArray(value)) {
    if (value.length < schema.minItems) bad('has too few items');
    if (value.length > schema.maxItems) bad('has too many items');
    if (schema.items) value.forEach((v, i) => errors.push(...validate(schema.items, v, `${path}[${i}]`)));
  }
  if (typeOk.object(value)) {
    for (const k of schema.required || []) if (!Object.hasOwn(value, k)) bad(`lacks "${k}"`);
    for (const [k, s] of Object.entries(schema.properties || {})) if (Object.hasOwn(value, k)) errors.push(...validate(s, value[k], `${path}.${k}`));
  }
  if (schema.oneOf) {
    const n = schema.oneOf.filter((s) => !validate(s, value, path).length).length;
    if (n !== 1) bad(`matches ${n} of the alternatives instead of one`);
  }
  return errors;
}
