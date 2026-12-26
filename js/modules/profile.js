// Module standards as data: modules/<id>.json, with the changes of a class applied.
export function withClass(profile, id) {
  const c = id && profile.classes?.find((k) => k.id === id);
  if (!c) return profile;
  const { rules = {}, id: classId, name, version, url, note, ...rest } = c;
  return {
    ...profile, ...rest, class: classId, className: name, classNote: note, plate: { ...profile.plate, ...rest.plate },
    rules: profile.rules.flatMap((r) => {
      if (!Object.hasOwn(rules, r.id)) return [r];
      return rules[r.id] ? [{ ...r, ...rules[r.id], url: url || r.url, version: version || profile.version, className: name }] : [];
    }),
  };
}
/** Heading of every rule message: standard, version and where to look it up. */
export function citation(profile, rule) {
  return `${profile.name}${rule.className ? ` ${rule.className}` : ''} ${rule.version || profile.version}, ${rule.clause}`;
}
export const lanesFor = (profile, tracks) => profile.interfaces[tracks === 2 ? 'double' : 'single'].lanes;
export const plateWidth = (profile, tracks) => (tracks === 2 && profile.plate.widthDouble) || profile.plate.width;
export const typeOf = (profile, id) => profile.types.find((t) => t.id === id);
const store = new Map();
/** Profiles by id, once they have been registered by the program or a test. */
export const register = (profile) => store.set(profile.id, profile);
export const profileOf = (id, cls) => (store.has(id) ? withClass(store.get(id), cls) : null);
export const allProfiles = () => [...store.values()];
export const isKnown = (id) => store.has(id);
