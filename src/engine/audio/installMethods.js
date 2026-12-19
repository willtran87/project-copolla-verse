/**
 * Copy the methods of method-holder classes onto a target class prototype with the same
 * descriptor shape as class methods (non-enumerable, writable, configurable). Throws on a name
 * collision so a split can never silently shadow a method. Holder classes only carry method groups
 * moved verbatim out of the target's file; they are never instantiated.
 */
export function installMethods(cls, holders) {
  const proto = cls.prototype;
  for (const holder of holders) {
    for (const key of Object.getOwnPropertyNames(holder.prototype)) {
      if (key === 'constructor') continue;
      if (Object.prototype.hasOwnProperty.call(proto, key)) {
        throw new Error(`${cls.name}: method "${key}" installed twice`);
      }
      const desc = Object.getOwnPropertyDescriptor(holder.prototype, key);
      Object.defineProperty(proto, key, { ...desc, enumerable: false });
    }
  }
}
