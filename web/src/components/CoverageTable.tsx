// Wide-screen view: upper-triangle table of every medicine pair.
import type { CoverageStrings } from '../i18n/coverage';
import type { PairMatrix } from '../pairMatrix';
import { CoverageResult } from './CoverageResult';

export function CoverageTable({ m, s }: { m: PairMatrix; s: CoverageStrings }) {
  return (
    <div className="pm-scroll" role="region" aria-label={s.tableLabel} tabIndex={0}>
      <table className="pm-table">
        <thead>
          <tr>
            <td />
            {m.brands.slice(1).map((b) => (
              <th key={b.key} scope="col">
                {b.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {m.brands.slice(0, -1).map((a, i) => (
            <tr key={a.key}>
              <th scope="row">{a.name}</th>
              {m.cells[i].slice(1).map((cell, j) =>
                cell ? (
                  <td key={cell.b.key} className={`pm-cell pm-${cell.state}`}>
                    <CoverageResult cell={cell} s={s} />
                  </td>
                ) : (
                  <td key={m.brands[j + 1].key} />
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
