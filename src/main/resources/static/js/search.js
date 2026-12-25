// 坐标均以格子中心为整数，网格只负责通行判定和路径规划。
export const directions = {
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0]
};
export const cell = p => ({ x: Math.round(p.x), y: Math.round(p.y) });
export const key = p => p.x + ',' + p.y;
export const distance = (p, q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
export const safeTile = c => ['D', 'S', 'I', 'A', 'F'].includes(c);
export const publicTile = c => ['.', 'P', 'H'].includes(c);

// A* 在小地图上用 Map 保存待选格子，有同分时优先走离目标近的点。
export function findPath(map, start, goal) {
  const s = key(start);
  const open = new Map([[s, { ...start, g: 0, h: distance(start, goal) }]]);
  const best = new Map([[s, 0]]);
  while (open.size) {
    let current;
    for (const p of open.values()) {
      if (!current || p.g + p.h < current.g + current.h ||
          (p.g + p.h === current.g + current.h && p.h < current.h)) current = p;
    }
    if (current.h === 0) {
      const path = [];
      for (let p = current; p.parent; p = p.parent) path.push({ x: p.x, y: p.y });
      return path.reverse();
    }
    open.delete(key(current));
    for (const [dx, dy] of Object.values(directions)) {
      const n = { x: current.x + dx, y: current.y + dy };
      if (!publicTile(map[n.y]?.[n.x])) continue;
      const g = current.g + 1;
      if (g >= (best.get(key(n)) ?? Infinity)) continue;
      best.set(key(n), g);
      open.set(key(n), { ...n, g, h: distance(n, goal), parent: current });
    }
  }
  return null;
}
