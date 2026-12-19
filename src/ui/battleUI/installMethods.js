/**
 * Attach method groups to a class prototype with the same descriptor shape as class methods
 * (non-enumerable, writable, configurable). Throws on a name collision so a split can never
 * silently shadow a method. (Same helper as src/world/overworld/installMethods.js; kept per
 * folder so each split module stays in its parent's chunk.)
 */
export function installMethods(cls, groups) {
  const proto = cls.prototype;
  for (const group of groups) {
    for (const key of Object.keys(group)) {
      if (Object.prototype.hasOwnProperty.call(proto, key)) {
        throw new Error(`${cls.name}: method "${key}" installed twice`);
      }
      Object.defineProperty(proto, key, { value: group[key], writable: true, configurable: true, enumerable: false });
    }
  }
}
