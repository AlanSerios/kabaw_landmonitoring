export function SetupProgress({ step, bisaya }: { step: 1 | 2 | 3; bisaya: boolean }) {
  const label = bisaya ? `Lakang ${step} sa 3` : `Step ${step} of 3`;
  return (
    <div className="setup-progress">
      <span aria-hidden="true">{[1, 2, 3].map(n =>
        <i key={n} data-reached={n <= step} />
      )}</span>
      {label}
    </div>
  );
}
