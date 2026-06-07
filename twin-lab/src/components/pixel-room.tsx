import {
  spriteToRects, CHAR_IDLE, CHAR_PHONE, CHAR_SLEEP, furnitureFor, paletteFor,
  FLOOR_COLOR, FLOOR_SEAM, WALL_COLOR, WALL_STRIPE, WALL_BASE,
} from "@/lib/pixels";
import type { Activity } from "@/lib/types";

function Sprite({ rows, palette, ox, oy }: { rows: string[]; palette: Record<string, string>; ox: number; oy: number }) {
  return (
    <g transform={`translate(${ox} ${oy})`}>
      {spriteToRects(rows, palette).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} />
      ))}
    </g>
  );
}

export function PixelRoom({ id, activity, opened, asleep }: { id: string; activity: Activity; opened: boolean; asleep: boolean }) {
  const cpal = paletteFor(id);
  const fur = furnitureFor(activity);
  // furniture sits against the wall (upper); the character stands in front of it (lower)
  const fx = fur ? Math.round((64 - fur.w) / 2) : 0;
  const fy = 22;

  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" shapeRendering="crispEdges" preserveAspectRatio="xMidYMid slice" style={{ display: "block" }}>
      {/* wall */}
      <rect x={0} y={0} width={64} height={20} fill={WALL_COLOR} />
      {[8, 16, 24, 32, 40, 48, 56].map((x) => <rect key={x} x={x} y={0} width={1} height={18} fill={WALL_STRIPE} />)}
      <rect x={0} y={18} width={64} height={2} fill={WALL_BASE} />
      {/* floor */}
      <rect x={0} y={20} width={64} height={44} fill={FLOOR_COLOR} />
      {[28, 36, 44, 52, 60].map((y) => <rect key={"h" + y} x={0} y={y} width={64} height={1} fill={FLOOR_SEAM} opacity={0.45} />)}
      {[16, 32, 48].map((x) => <rect key={"v" + x} x={x} y={20} width={1} height={44} fill={FLOOR_SEAM} opacity={0.35} />)}
      {/* furniture */}
      {fur && <Sprite rows={fur.rows} palette={fur.palette} ox={fx} oy={fy} />}
      {/* character — asleep lies on the bed, otherwise stands in front of the furniture */}
      {asleep
        ? <Sprite rows={CHAR_SLEEP} palette={cpal} ox={Math.round((64 - 16) / 2)} oy={fy + 4} />
        : <Sprite rows={opened ? CHAR_PHONE : CHAR_IDLE} palette={cpal} ox={Math.round((64 - 12) / 2)} oy={45} />}
    </svg>
  );
}
