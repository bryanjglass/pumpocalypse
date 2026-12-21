import { inRect, inflate, type Rect, type Vec } from '../../shared/math';

/**
 * Grid flow field: every walkable cell stores the direction of the shortest
 * path to the goal rectangle. Computed once per map, so hundreds of monsters
 * can path around cars and pumps for the cost of an array lookup.
 */
export class FlowField {
  readonly cols: number;
  readonly rows: number;
  readonly dist: Float32Array;
  readonly blocked: Uint8Array;
  private readonly dirX: Float32Array;
  private readonly dirY: Float32Array;

  constructor(
    width: number,
    height: number,
    readonly cell: number,
    obstacles: Rect[],
    goal: Rect,
    clearance = 18,
  ) {
    const cols = (this.cols = Math.ceil(width / cell));
    const rows = (this.rows = Math.ceil(height / cell));
    const n = cols * rows;
    this.dist = new Float32Array(n).fill(Infinity);
    this.blocked = new Uint8Array(n);
    this.dirX = new Float32Array(n);
    this.dirY = new Float32Array(n);

    const goalZone = inflate(goal, clearance + cell);
    const queue: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const x = (c + 0.5) * cell;
        const y = (r + 0.5) * cell;
        if (obstacles.some((o) => inRect(x, y, o, clearance))) this.blocked[i] = 1;
        else if (inRect(x, y, goalZone)) {
          this.dist[i] = 0;
          queue.push(i);
        }
      }
    }

    // Dijkstra with a simple sorted frontier; the grid is tiny (~2000 cells).
    const open = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && !this.blocked[r * cols + c];
    while (queue.length) {
      let best = 0;
      for (let k = 1; k < queue.length; k++) if (this.dist[queue[k]] < this.dist[queue[best]]) best = k;
      const i = queue.splice(best, 1)[0];
      const c = i % cols;
      const r = (i - c) / cols;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nc = c + dc;
          const nr = r + dr;
          if (!open(nc, nr)) continue;
          // No cutting corners around obstacles.
          if (dr && dc && (!open(c + dc, r) || !open(c, r + dr))) continue;
          const j = nr * cols + nc;
          const d = this.dist[i] + (dr && dc ? 1.4142 : 1);
          if (d < this.dist[j]) {
            if (this.dist[j] === Infinity) queue.push(j);
            this.dist[j] = d;
          }
        }
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (this.blocked[i] || this.dist[i] === 0 || this.dist[i] === Infinity) continue;
        let bd = this.dist[i];
        let bx = 0;
        let by = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (!dr && !dc) continue;
            if (!open(c + dc, r + dr)) continue;
            if (dr && dc && (!open(c + dc, r) || !open(c, r + dr))) continue;
            const d = this.dist[(r + dr) * cols + c + dc];
            if (d < bd) {
              bd = d;
              bx = dc;
              by = dr;
            }
          }
        }
        const len = Math.hypot(bx, by) || 1;
        this.dirX[i] = bx / len;
        this.dirY[i] = by / len;
      }
    }
  }

  /** Writes the travel direction at a world position into `out`. Returns false when there is none (goal reached / blocked). */
  sample(x: number, y: number, out: Vec) {
    const c = Math.floor(x / this.cell);
    const r = Math.floor(y / this.cell);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return false;
    const i = r * this.cols + c;
    out.x = this.dirX[i];
    out.y = this.dirY[i];
    return out.x !== 0 || out.y !== 0;
  }
}
