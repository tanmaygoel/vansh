/** The stitching and string of a cloth-covered bahi, drawn in millimetres on a 105 by 297 cover. */
export function Stitches() {
  const columns = [7.5, 22.5, 37.5, 52.5, 67.5, 82.5, 97.5];
  const wave = (x: number, first: 1 | -1) => `M${x} 55${Array.from({ length: 12 }, (_, i) => `q${(i % 2 ? -1 : 1) * first * 7.5} 10.5 0 21`).join("")}`;
  return (
    <svg className="stitches" viewBox="0 0 105 297" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="#f4e7c9" strokeWidth=".7" strokeDasharray="2.6 1.8" strokeLinecap="round">
        {columns.map((x) => (
          <path key={x} d={wave(x, 1) + wave(x, -1)} />
        ))}
        {[0, 1, 2, 3].map((i) => {
          const [l, r, top] = [7.5 + i * 9, 97.5 - i * 9, 10 + i * 8];
          return <path key={i} d={`M${l} 52V42C${l} ${top} ${r} ${top} ${r} 42V52`} />;
        })}
      </g>
      <g stroke="#e3cfa2" strokeWidth="2" strokeLinecap="round">
        <path d="M-10 78H115M-10 82L115 80.5M56 82l6 20" />
        <path d="M-10 78H115M-10 82L115 80.5M56 82l6 20" stroke="#a88a56" strokeDasharray=".5 1.3" strokeLinecap="butt" />
      </g>
    </svg>
  );
}
