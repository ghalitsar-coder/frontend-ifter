type MasterIconProps = {
  name: string;
  className?: string;
  filled?: boolean;
};

/**
 * Material Symbols glyph matching the Stitch export, including its optional FILL variation.
 *
 * @param props - Glyph name, size classes, and whether to render the filled variant.
 * @returns A decorative Material Symbols span.
 */
export function MasterIcon(props: MasterIconProps) {
  return (
    <span
      aria-hidden
      className={`material-symbols-outlined ${props.className ?? ''}`}
      style={props.filled ? { fontVariationSettings: "'FILL' 1" } : undefined}
    >
      {props.name}
    </span>
  );
}
