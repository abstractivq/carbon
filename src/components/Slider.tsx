export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  change,
  end,
  unit = '',
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  change: (value: number) => void;
  end: () => void;
  unit?: string;
}) {
  return (
    <label className="hc-slider">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => change(+e.target.value)}
        onPointerUp={end}
        onKeyUp={end}
        onBlur={end}
      />
      <output>
        {Number(value.toFixed(1))}
        {unit}
      </output>
    </label>
  );
}
