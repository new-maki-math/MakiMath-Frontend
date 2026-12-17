import { SyntaxKind as K } from 'typlet';

import { staticColor, staticLength, staticString } from '../typst/static-values.js';

const trivia = new Set([K.Space, K.Parbreak, K.LineComment, K.BlockComment]);
const punctuation = new Set([K.LeftParen, K.RightParen, K.Comma, K.Colon]);
const pointsPerUnit = {
  pt: 1,
  in: 72,
  cm: 72 / 2.54,
  mm: 72 / 25.4
};

function isValue(node) {
  return !trivia.has(node.kind) && !punctuation.has(node.kind);
}

function readArguments(nodes, allowed) {
  const named = new Map();
  const positional = [];
  for (const node of nodes.filter(isValue)) {
    if (node.kind !== K.Named) {
      positional.push(node);
      continue;
    }
    const [key, value, extra] = node.children.filter(isValue);
    const name = key?.fullText();
    if (key?.kind !== K.Ident || !value || extra || !allowed.includes(name) || named.has(name)) {
      return null;
    }
    named.set(name, value);
  }
  return {
    named,
    positional
  };
}

function readCall(node) {
  if (node?.kind !== K.FuncCall) {
    return null;
  }
  const [callee, args, extra] = node.children.filter(isValue);
  if (callee?.kind !== K.Ident || args?.kind !== K.Args || extra) {
    return null;
  }
  return {
    name: callee.fullText(),
    args
  };
}

function length(node, allowNegative = false) {
  const value = staticLength(node, allowNegative);
  if (value === '0' || value === '-0') {
    return 0;
  }
  const unit = value?.slice(-2);
  if (!Object.hasOwn(pointsPerUnit, unit)) {
    return null;
  }
  const result = Number(value.slice(0, -2)) * pointsPerUnit[unit];
  return Number.isFinite(result) ? result : null;
}

function point(node) {
  if (node?.kind !== K.Array) {
    return null;
  }
  const values = node.children.filter(isValue);
  if (values.length !== 2) {
    return null;
  }
  const coordinates = values.map((value) => length(value, true));
  return coordinates.every((value) => value !== null) ? coordinates : null;
}

function paint(node) {
  return node?.kind === K.None ? 'none' : staticColor(node);
}

function readStroke(node, fallback) {
  let color = fallback;
  let width = 1;
  let dash = 'solid';
  if (node?.kind === K.Dict) {
    const args = readArguments(node.children, ['paint', 'thickness', 'dash']);
    if (!args || args.positional.length) {
      return null;
    }
    color = args.named.has('paint') ? paint(args.named.get('paint')) : '#000000';
    width = args.named.has('thickness') ? length(args.named.get('thickness')) : 1;
    dash = args.named.has('dash') ? staticString(args.named.get('dash')) : 'solid';
  } else if (node?.kind === K.Binary) {
    const [left, operator, right, extra] = node.children.filter(isValue);
    if (operator?.kind !== K.Plus || !right || extra) {
      return null;
    }
    width = length(left) ?? length(right);
    color = staticColor(right) ?? staticColor(left);
  } else if (node) {
    const thickness = length(node);
    color = thickness === null ? paint(node) : '#000000';
    width = thickness ?? 1;
  }
  if (color === null || width === null || !['solid', 'dashed', 'dotted'].includes(dash)) {
    return null;
  }
  return {
    stroke: color,
    'stroke-width': width,
    'stroke-dasharray': dash === 'dashed' ? '3 3' : dash === 'dotted' ? `${width} 2` : undefined
  };
}

function readShape(name, args) {
  const allowed = {
    line: ['start', 'end', 'stroke'],
    polygon: ['fill', 'stroke'],
    rect: ['width', 'height', 'fill', 'stroke'],
    circle: ['radius', 'fill', 'stroke']
  };
  if (!Object.hasOwn(allowed, name)) {
    return null;
  }
  const values = readArguments(args.children, allowed[name]);
  if (!values || (name !== 'polygon' && values.positional.length)) {
    return null;
  }
  const { named, positional } = values;
  const fill = named.has('fill') ? paint(named.get('fill')) : 'none';
  const stroke = readStroke(named.get('stroke'), fill === 'none' ? '#000000' : 'none');
  if (fill === null || !stroke) {
    return null;
  }
  const appearance = {
    fill,
    ...stroke
  };
  if (name === 'line') {
    const start = named.has('start') ? point(named.get('start')) : [0, 0];
    const end = point(named.get('end'));
    return start && end
      ? {
          x1: start[0],
          y1: start[1],
          x2: end[0],
          y2: end[1],
          ...appearance
        }
      : null;
  }
  if (name === 'polygon') {
    const vertices = positional.map(point);
    return vertices.length >= 3 && vertices.every(Boolean)
      ? {
          points: vertices.map((vertex) => vertex.join(',')).join(' '),
          ...appearance
        }
      : null;
  }
  if (name === 'rect') {
    const width = length(named.get('width'));
    const height = length(named.get('height'));
    return width > 0 && height > 0
      ? {
          width,
          height,
          ...appearance
        }
      : null;
  }
  const radius = length(named.get('radius'));
  return radius > 0
    ? {
        cx: radius,
        cy: radius,
        r: radius,
        ...appearance
      }
    : null;
}

function readLabel(call, positioned) {
  const entries = positioned(call.node.children, call.start).filter(({ node }) => isValue(node));
  const values = readArguments(
    entries.map(({ node }) => node),
    ['size', 'fill']
  );
  const body = entries.at(-1);
  if (!values || values.positional.length !== 1 || body?.node.kind !== K.ContentBlock) {
    return null;
  }
  const size = values.named.has('size') ? length(values.named.get('size')) : 11;
  const color = values.named.has('fill') ? staticColor(values.named.get('fill')) : 'currentColor';
  return size > 0 && color
    ? {
        size,
        color,
        body
      }
    : null;
}

function readPlacement(entry, positioned) {
  const call = readCall(entry.node);
  if (call?.name !== 'place') {
    return null;
  }
  const values = readArguments(call.args.children, ['dx', 'dy']);
  if (!values || values.positional.length !== 1) {
    return null;
  }
  const { named, positional } = values;
  const x = named.has('dx') ? length(named.get('dx'), true) : 0;
  const y = named.has('dy') ? length(named.get('dy'), true) : 0;
  const shape = readCall(positional[0]);
  if (x === null || y === null || !shape) {
    return null;
  }
  const placement = {
    type: shape.name,
    x,
    y
  };
  if (shape.name === 'text') {
    const outerArgs = positioned(entry.node.children, entry.start).find(
      ({ node }) => node === call.args
    );
    const labelCall = positioned(call.args.children, outerArgs.start).find(
      ({ node }) => node === positional[0]
    );
    const innerArgs = positioned(positional[0].children, labelCall.start).find(
      ({ node }) => node === shape.args
    );
    const label = readLabel(innerArgs, positioned);
    return label
      ? {
          ...placement,
          ...label
        }
      : null;
  }
  const attrs = readShape(shape.name, shape.args);
  return attrs
    ? {
        ...placement,
        attrs
      }
    : null;
}

export function parseMmDiagram(name, parts, positioned) {
  if (name !== 'mm-diagram' && name !== 'box') {
    return null;
  }
  const args = readArguments(
    parts.map(({ node }) => node),
    ['width', 'height', 'alt']
  );
  const body = parts.at(-1);
  const markup =
    body?.node.kind === K.ContentBlock
      ? positioned(body.node.children, body.start).find(({ node }) => node.kind === K.Markup)
      : null;
  const entries = markup
    ? positioned(markup.node.children, markup.start).filter(({ node }) => !trivia.has(node.kind))
    : [];
  if (
    name === 'box' &&
    (!args?.named.has('width') ||
      !args.named.has('height') ||
      args.named.has('alt') ||
      readCall(entries[1]?.node)?.name !== 'place' ||
      entries[0]?.node.kind !== K.Hash)
  ) {
    return null;
  }
  const width = length(args?.named.get('width'));
  const height = length(args?.named.get('height'));
  const alt = args?.named.has('alt') ? staticString(args.named.get('alt')) : '';
  if (
    !args ||
    args.positional.length !== 1 ||
    !markup ||
    !(width > 0 && height > 0) ||
    alt === null ||
    !entries.length
  ) {
    return {
      error: '绘图需要正数的 width、height 和绘图内容块，alt 必须是字符串'
    };
  }
  const items = [];
  for (let index = 0; index < entries.length; index += 2) {
    const hash = entries[index];
    const call = entries[index + 1];
    const item =
      hash.node.kind === K.Hash && call?.start === hash.end
        ? readPlacement(call, positioned)
        : null;
    if (!item) {
      return {
        error: '绘图仅支持使用静态坐标放置线段、多边形、矩形、圆和行内标签',
        range: {
          start: hash.start,
          end: call?.end ?? hash.end
        }
      };
    }
    items.push(item);
  }
  return {
    width,
    height,
    alt,
    items
  };
}
