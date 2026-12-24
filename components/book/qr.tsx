import { encode } from "uqr";

/** A QR code as one shape, so that it prints sharp at any size. */
export function Qr({ url, label }: { url: string; label: string }) {
  const { data, size } = encode(url, { ecc: "M", border: 0 });
  const d = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("");
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <path d={d} />
    </svg>
  );
}
