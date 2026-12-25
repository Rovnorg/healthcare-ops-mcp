// A validator for the subset of JSON Schema the tool definitions use. An unknown keyword is a schema problem,
// so a definition cannot rely on a rule that is never checked.
const TYPES = {
  string: (v) => typeof v === 'string',
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  integer: Number.isInteger,
  boolean: (v) => typeof v === 'boolean',
  null: (v) => v === null,
  array: Array.isArray,
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
};
const KEYWORDS = new Set([
  'type', 'description', 'default', 'examples', 'enum', 'pattern', 'minLength', 'maxLength', 'minimum', 'maximum',
  'items', 'properties', 'required', 'additionalProperties', 'anyOf',
]);

/** Returns a list of the ways a value breaks a schema. */
export function validate(schema, value, path = '$') {
  const errors = [];
  const fail = (message) => errors.push(`${path}: ${message}`);
  if (schema.type !== undefined && ![schema.type].flat().some((type) => TYPES[type](value))) {
    fail(`expected ${[schema.type].flat().join(' or ')}, got ${JSON.stringify(value)?.slice(0, 80)}`);
    return errors;
  }
  if (schema.enum && !schema.enum.includes(value)) fail(`${JSON.stringify(value)} is not in the enum`);
  if (typeof value === 'string') {
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) fail(`"${value.slice(0, 80)}" does not match ${schema.pattern}`);
    if (value.length < (schema.minLength ?? 0)) fail('too short');
    if (value.length > (schema.maxLength ?? Infinity)) fail('too long');
  }
  if (typeof value === 'number') {
    if (value < (schema.minimum ?? -Infinity)) fail(`${value} is below ${schema.minimum}`);
    if (value > (schema.maximum ?? Infinity)) fail(`${value} is above ${schema.maximum}`);
  }
  if (TYPES.array(value) && schema.items) value.forEach((item, i) => errors.push(...validate(schema.items, item, `${path}[${i}]`)));
  if (TYPES.object(value)) {
    for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) fail(`missing ${key}`);
    for (const [key, child] of Object.entries(value)) {
      const known = Object.hasOwn(schema.properties ?? {}, key) ? schema.properties[key] : schema.additionalProperties;
      if (known === false) fail(`unexpected property ${key}`);
      else if (known && known !== true) errors.push(...validate(known, child, `${path}.${key}`));
    }
  }
  if (schema.anyOf && !schema.anyOf.some((option) => validate(option, value, path).length === 0)) {
    fail(`matches no variant: ${schema.anyOf.map((option) => validate(option, value, path).join('; ')).join(' | ')}`);
  }
  return errors;
}

/** Returns a list of the ways a schema itself is broken. */
export function schemaProblems(schema, path = '$') {
  const problems = Object.keys(schema).filter((key) => !KEYWORDS.has(key)).map((key) => `${path}: unknown keyword ${key}`);
  const types = [schema.type ?? []].flat();
  problems.push(...types.filter((type) => !TYPES[type]).map((type) => `${path}: unknown type ${type}`));
  if (types.length === 0 && !path.includes('anyOf')) problems.push(`${path}: no type`);
  if (schema.pattern) new RegExp(schema.pattern, 'u');
  if (types.includes('array') && !schema.items) problems.push(`${path}: array without items`);
  if (types.includes('object') && schema.additionalProperties === undefined) problems.push(`${path}: object does not say what else it accepts`);
  for (const example of [...(schema.examples ?? []), ...('default' in schema ? [schema.default] : [])]) {
    problems.push(...validate(schema, example, `${path} example`));
  }
  if (schema.properties) {
    for (const key of schema.required ?? []) if (!Object.hasOwn(schema.properties, key)) problems.push(`${path}: requires undeclared ${key}`);
  }
  for (const [i, option] of (schema.anyOf ?? []).entries()) {
    for (const key of option.required ?? []) if (!Object.hasOwn(schema.properties ?? {}, key)) problems.push(`${path}: variant ${i} requires undeclared ${key}`);
    problems.push(...schemaProblems(option, `${path}.anyOf[${i}]`));
  }
  for (const [key, child] of Object.entries(schema.properties ?? {})) problems.push(...schemaProblems(child, `${path}.${key}`));
  if (schema.items) problems.push(...schemaProblems(schema.items, `${path}[]`));
  if (typeof schema.additionalProperties === 'object') problems.push(...schemaProblems(schema.additionalProperties, `${path}.*`));
  return problems;
}
