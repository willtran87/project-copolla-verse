/**
 * Safe static JS-literal extractor & recursive-descent parser for CI validation scripts.
 *
 * Replaces `new Function(...)` evaluation of source snippets so running validation scripts
 * on untrusted PR branches cannot execute arbitrary JavaScript, and fixes the unterminated
 * `/*` block-comment infinite loop in the literal scanner.
 *
 * Supported static syntax:
 *   - Objects `{ ... }` with identifier, string, or numeric keys and optional trailing commas
 *   - Arrays `[ ... ]` with optional trailing commas
 *   - Single-quoted and double-quoted strings with standard JS escape sequences
 *   - Plain backtick strings without `${...}` interpolation
 *   - Signed decimal, floating-point, scientific, and hex numbers
 *   - Literals `true`, `false`, `null`, `undefined`
 *   - `//` line comments and `/* ... *\/` block comments
 *
 * Any dynamic expression (identifiers as values, function calls, property lookups, binary ops,
 * template interpolations, spreads, computed keys, etc.) throws a SyntaxError.
 */

const MAX_DEPTH = 64;

/**
 * Return the balanced literal (`{...}` or `[...]`) starting at the first opener at/after `from`.
 * Throws on unterminated strings, unterminated block comments, or unbalanced delimiters.
 * @param {string} text
 * @param {number} from
 * @returns {string}
 */
export function sliceBalanced(text, from) {
  let i = from;
  while (i < text.length) {
    const c = text[i];
    if (c === '{' || c === '[') break;
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n') {
      i++;
      continue;
    }
    if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      const close = text.indexOf('*/', i + 2);
      if (close === -1) throw new SyntaxError('unterminated block comment');
      i = close + 2;
      continue;
    }
    i++;
  }
  if (i >= text.length || (text[i] !== '{' && text[i] !== '[')) {
    throw new SyntaxError('expected object or array literal');
  }

  const start = i;
  const stack = [];
  for (; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === '`') {
      const q = c;
      let closed = false;
      for (i++; i < text.length; i++) {
        if (text[i] === '\\') {
          i++;
          continue;
        }
        if (q === '`' && text[i] === '$' && text[i + 1] === '{') {
          throw new SyntaxError('template interpolation is not allowed in static literals');
        }
        if (text[i] === q) {
          closed = true;
          break;
        }
      }
      if (!closed) throw new SyntaxError('unterminated string literal');
      continue;
    }
    if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      const close = text.indexOf('*/', i + 2);
      if (close === -1) throw new SyntaxError('unterminated block comment');
      i = close + 1;
      continue;
    }
    if (c === '{' || c === '[') {
      stack.push(c === '{' ? '}' : ']');
    } else if (c === '}' || c === ']') {
      const expected = stack.pop();
      if (expected !== c) throw new SyntaxError(`mismatched delimiter '${c}'`);
      if (stack.length === 0) return text.slice(start, i + 1);
    }
  }
  throw new SyntaxError('unbalanced literal');
}

function isIdentStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$';
}

function isIdentPart(ch) {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

function isDigit(ch) {
  return ch >= '0' && ch <= '9';
}

function isHexDigit(ch) {
  return isDigit(ch) || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F');
}

/**
 * Safely parse a static JS literal expression (no code execution).
 * @param {string} source
 * @returns {any}
 */
export function parseStaticLiteral(source) {
  if (typeof source !== 'string') throw new SyntaxError('expected string source');
  let pos = 0;
  const len = source.length;

  function skipWsAndComments() {
    while (pos < len) {
      const c = source[pos];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n') {
        pos++;
        continue;
      }
      if (c === '/' && source[pos + 1] === '/') {
        pos += 2;
        while (pos < len && source[pos] !== '\n') pos++;
        continue;
      }
      if (c === '/' && source[pos + 1] === '*') {
        const close = source.indexOf('*/', pos + 2);
        if (close === -1) throw new SyntaxError(`unterminated block comment at ${pos}`);
        pos = close + 2;
        continue;
      }
      break;
    }
  }

  function parseString(quote) {
    pos++; // consume opening quote
    let out = '';
    while (pos < len) {
      const c = source[pos++];
      if (c === quote) return out;
      if (quote === '`' && c === '$' && source[pos] === '{') {
        throw new SyntaxError(`template interpolation not allowed at ${pos}`);
      }
      if (c === '\\') {
        if (pos >= len) throw new SyntaxError('unterminated escape sequence');
        const esc = source[pos++];
        switch (esc) {
          case 'n': out += '\n'; break;
          case 'r': out += '\r'; break;
          case 't': out += '\t'; break;
          case 'b': out += '\b'; break;
          case 'f': out += '\f'; break;
          case 'v': out += '\v'; break;
          case '0': out += '\0'; break;
          case '\\': out += '\\'; break;
          case "'": out += "'"; break;
          case '"': out += '"'; break;
          case '`': out += '`'; break;
          case '\n': break; // line continuation
          case '\r': if (source[pos] === '\n') pos++; break;
          case 'x': {
            const hex = source.slice(pos, pos + 2);
            if (!/^[0-9a-fA-F]{2}$/.test(hex)) throw new SyntaxError(`invalid hex escape at ${pos}`);
            pos += 2;
            out += String.fromCharCode(parseInt(hex, 16));
            break;
          }
          case 'u': {
            if (source[pos] === '{') {
              const end = source.indexOf('}', pos + 1);
              if (end === -1) throw new SyntaxError(`unterminated unicode escape at ${pos}`);
              const hex = source.slice(pos + 1, end);
              if (!/^[0-9a-fA-F]+$/.test(hex)) throw new SyntaxError(`invalid unicode escape at ${pos}`);
              pos = end + 1;
              out += String.fromCodePoint(parseInt(hex, 16));
            } else {
              const hex = source.slice(pos, pos + 4);
              if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new SyntaxError(`invalid unicode escape at ${pos}`);
              pos += 4;
              out += String.fromCharCode(parseInt(hex, 16));
            }
            break;
          }
          default:
            out += esc;
            break;
        }
        continue;
      }
      if ((quote === "'" || quote === '"') && (c === '\n' || c === '\r')) {
        throw new SyntaxError(`unterminated string literal at ${pos}`);
      }
      out += c;
    }
    throw new SyntaxError('unterminated string literal');
  }

  function parseNumber() {
    const start = pos;
    let sign = 1;
    if (source[pos] === '-') {
      sign = -1;
      pos++;
      skipWsAndComments();
    } else if (source[pos] === '+') {
      pos++;
      skipWsAndComments();
    }
    if (source[pos] === '0' && (source[pos + 1] === 'x' || source[pos + 1] === 'X')) {
      pos += 2;
      const hexStart = pos;
      while (pos < len && (isHexDigit(source[pos]) || source[pos] === '_')) pos++;
      const digits = source.slice(hexStart, pos).replace(/_/g, '');
      if (!digits) throw new SyntaxError(`invalid hex number at ${start}`);
      return sign * parseInt(digits, 16);
    }
    const numStart = pos;
    let hasDigits = false;
    while (pos < len && (isDigit(source[pos]) || source[pos] === '_')) {
      if (isDigit(source[pos])) hasDigits = true;
      pos++;
    }
    if (source[pos] === '.') {
      pos++;
      while (pos < len && (isDigit(source[pos]) || source[pos] === '_')) {
        if (isDigit(source[pos])) hasDigits = true;
        pos++;
      }
    }
    if (!hasDigits) throw new SyntaxError(`invalid number at ${start}`);
    if (source[pos] === 'e' || source[pos] === 'E') {
      pos++;
      if (source[pos] === '+' || source[pos] === '-') pos++;
      let expDigits = false;
      while (pos < len && (isDigit(source[pos]) || source[pos] === '_')) {
        if (isDigit(source[pos])) expDigits = true;
        pos++;
      }
      if (!expDigits) throw new SyntaxError(`invalid exponent at ${start}`);
    }
    const raw = source.slice(numStart, pos).replace(/_/g, '');
    const value = Number(raw);
    if (!Number.isFinite(value)) throw new SyntaxError(`non-finite number at ${start}`);
    return sign * value;
  }

  function parseIdent() {
    const start = pos;
    if (pos >= len || !isIdentStart(source[pos])) {
      throw new SyntaxError(`expected identifier at ${pos}`);
    }
    pos++;
    while (pos < len && isIdentPart(source[pos])) pos++;
    return source.slice(start, pos);
  }

  function parseArray(depth) {
    if (depth > MAX_DEPTH) throw new SyntaxError('literal nesting exceeds max depth');
    pos++; // consume '['
    const arr = [];
    while (true) {
      skipWsAndComments();
      if (pos >= len) throw new SyntaxError('unterminated array literal');
      if (source[pos] === ']') {
        pos++;
        return arr;
      }
      arr.push(parseValue(depth + 1));
      skipWsAndComments();
      if (source[pos] === ',') {
        pos++;
        continue;
      }
      if (source[pos] === ']') {
        pos++;
        return arr;
      }
      throw new SyntaxError(`expected ',' or ']' in array at ${pos}`);
    }
  }

  function parseObject(depth) {
    if (depth > MAX_DEPTH) throw new SyntaxError('literal nesting exceeds max depth');
    pos++; // consume '{'
    const obj = {};
    while (true) {
      skipWsAndComments();
      if (pos >= len) throw new SyntaxError('unterminated object literal');
      if (source[pos] === '}') {
        pos++;
        return obj;
      }
      let key;
      const c = source[pos];
      if (c === '"' || c === "'") {
        key = parseString(c);
      } else if (isIdentStart(c)) {
        key = parseIdent();
      } else if (isDigit(c)) {
        key = String(parseNumber());
      } else {
        throw new SyntaxError(`unexpected property key token '${c}' at ${pos}`);
      }
      skipWsAndComments();
      if (source[pos] !== ':') {
        throw new SyntaxError(`expected ':' after key '${key}' at ${pos}`);
      }
      pos++; // consume ':'
      const value = parseValue(depth + 1);
      // Use defineProperty so even a literal key named "__proto__" cannot mutate Object.prototype.
      Object.defineProperty(obj, key, {
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      });
      skipWsAndComments();
      if (source[pos] === ',') {
        pos++;
        continue;
      }
      if (source[pos] === '}') {
        pos++;
        return obj;
      }
      throw new SyntaxError(`expected ',' or '}' in object at ${pos}`);
    }
  }

  function parseValue(depth) {
    skipWsAndComments();
    if (pos >= len) throw new SyntaxError('unexpected end of literal');
    const c = source[pos];
    if (c === '{') return parseObject(depth);
    if (c === '[') return parseArray(depth);
    if (c === '"' || c === "'" || c === '`') return parseString(c);
    if (c === '-' || c === '+' || isDigit(c) || (c === '.' && isDigit(source[pos + 1]))) {
      return parseNumber();
    }
    if (isIdentStart(c)) {
      const word = parseIdent();
      if (word === 'true') return true;
      if (word === 'false') return false;
      if (word === 'null') return null;
      if (word === 'undefined') return undefined;
      throw new SyntaxError(`disallowed identifier '${word}' in static literal`);
    }
    throw new SyntaxError(`unexpected token '${c}' at ${pos}`);
  }

  const result = parseValue(0);
  skipWsAndComments();
  if (pos !== len) {
    throw new SyntaxError(`unexpected trailing content at ${pos}`);
  }
  return result;
}

/**
 * Find the literal after `re` in `text`, extract its balanced slice, and parse it statically.
 * @param {string} text
 * @param {RegExp} re
 * @param {string} label
 * @returns {any}
 */
export function extractStaticLiteral(text, re, label) {
  const m = re.exec(text);
  if (!m) throw new Error(`extractor: ${label} not found`);
  const lit = sliceBalanced(text, m.index + m[0].length);
  return parseStaticLiteral(lit);
}
