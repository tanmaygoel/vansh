import { layoutTree, NODE, type Placed } from "@/lib/family/layout";
import { displayName, nativeName, type Tree } from "@/lib/family/types";

const NOBODY = new Set<string>();

function childLines(parents: Placed[], children: Placed[]): string[] {
  const x = parents.reduce((sum, p) => sum + p.x, 0) / parents.length;
  const top = parents[0]!.y + (parents.length > 1 ? 0 : NODE.height / 2);
  return children.map((c) => {
    const end = c.y - NODE.height / 2;
    const bend = (parents[0]!.y + NODE.height / 2 + end) / 2;
    return `M${x} ${top}V${bend - 12}C${x} ${bend + 12} ${c.x} ${bend - 12} ${c.x} ${bend + 12}V${end}`;
  });
}

export function TreeView({ tree, rootId, fresh = NOBODY }: { tree: Tree; rootId: string | undefined; fresh?: Set<string> }) {
  const { width, height, nodes, couples, families, waiting } = layoutTree(tree, rootId);
  return (
    <div className="tree" tabIndex={0} role="region" aria-label="Family tree">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="list">
        {couples.map(({ a, b, married }) => (
          <path key={`${a.person.id},${b.person.id}`} className={married ? undefined : "unmarried"} d={`M${a.x} ${a.y}L${b.x} ${b.y}`} />
        ))}
        {families.flatMap((f) =>
          childLines(f.parents, f.children).map((d, i) => <path key={`${f.parents[0]!.person.id},${f.children[i]!.person.id}`} d={d} />),
        )}
        {nodes.map(({ person: p, x, y }) => {
          const [main, latin] = [nativeName(p), displayName(p)];
          const kind = [p.is_placeholder && "unnamed", fresh.has(p.id) && "fresh"].filter(Boolean).join(" ");
          return (
            <g key={p.id} role="listitem" className={`node ${kind}`} style={{ transform: `translate(${x}px, ${y}px)` }}>
              <title>{p.is_placeholder ? "Not named yet" : latin}</title>
              <rect x={-NODE.width / 2} y={-NODE.height / 2} width={NODE.width} height={NODE.height} rx={10} />
              {p.is_placeholder ? (
                <text y={7}>?</text>
              ) : main === latin ? (
                <text y={6}>{main}</text>
              ) : (
                <>
                  <text y={-1}>{main}</text>
                  <text className="latin" y={19}>
                    {latin}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
      {waiting.length > 0 && (
        <p className="waiting soft">
          <span>Not placed yet:</span>
          {waiting.map((p) => (
            <span key={p.id}>{nativeName(p)}</span>
          ))}
        </p>
      )}
    </div>
  );
}
