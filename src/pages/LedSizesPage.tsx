import { useStudio } from '../context/StudioContext';
import { LED_SIZES } from '../data/ledProfiles';

export function LedSizesPage() {
  const { navigate } = useStudio();

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-dark-on-surface">
            LED Hardware Size Profiles
          </h1>
          <p className="text-body-md text-dark-on-surface-variant">
            All 19 supported LED matrix dimensions, border configurations, and WS2811 pixel counts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('designer', { sizeIdx: 8, editPatternId: null })}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-secondary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            tune
          </span>
          <span>Open Pixel Designer</span>
        </button>
      </section>

      <div className="w-full rounded-md border border-dark-outline-variant bg-dark-surface-container-low overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-dark-surface-container border-b border-dark-outline-variant">
            <tr>
              <th scope="col" className="px-gutter-md py-gutter-sm">
                <span className="font-label text-label-md text-dark-on-surface-variant">#</span>
              </th>
              <th scope="col" className="px-gutter-md py-gutter-sm">
                <span className="font-label text-label-md text-dark-on-surface-variant">Configuration</span>
              </th>
              <th scope="col" className="px-gutter-md py-gutter-sm">
                <span className="font-label text-label-md text-dark-on-surface-variant">Grid Dimensions</span>
              </th>
              <th scope="col" className="px-gutter-md py-gutter-sm">
                <span className="font-label text-label-md text-dark-on-surface-variant">Total Pixels</span>
              </th>
              <th scope="col" className="px-gutter-md py-gutter-sm">
                <span className="font-label text-label-md text-dark-on-surface-variant">Controller Type</span>
              </th>
              <th scope="col" className="px-gutter-md py-gutter-sm text-right">
                <span className="font-label text-label-md text-dark-on-surface-variant">Action</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dark-outline-variant">
            {LED_SIZES.map((sz, i) => (
              <tr
                key={sz.idx}
                className="hover:bg-dark-surface-container transition-colors duration-state-change"
              >
                <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface-variant tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </td>
                <td className="px-gutter-md py-gutter-sm font-headline text-title-md text-dark-on-surface">
                  {sz.label}
                </td>
                <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-secondary tabular-nums">
                  {sz.rows} x {sz.cols}
                </td>
                <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface-variant tabular-nums">
                  {sz.totalPixels.toLocaleString()} LEDs
                </td>
                <td className="px-gutter-md py-gutter-sm">
                  <span className="px-gutter-sm py-0.5 rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant whitespace-nowrap">
                    {sz.controllerType}
                  </span>
                </td>
                <td className="px-gutter-md py-gutter-sm text-right">
                  <button
                    type="button"
                    onClick={() => navigate('designer', { sizeIdx: sz.idx, editPatternId: null })}
                    className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-secondary hover:text-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open in Designer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
