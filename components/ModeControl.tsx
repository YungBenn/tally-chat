"use client";

import { IconChevronDown } from "@tabler/icons-react";
import { SegmentedControl } from "@/components/ui/fields";
import { Menu, MenuItem, MenuLabel } from "@/components/ui/overlay";
import { OUTPUT_MODES, type OutputMode } from "@/convex/lib/outputModes";
import { PHONE, useMedia } from "@/lib/useMedia";

const LABEL: Record<OutputMode, string> = { quick: "Quick", normal: "Normal", long: "Long" };
const HINT: Record<OutputMode, string> = {
  quick: "asks for a short answer",
  normal: "matches length to the question",
  long: "room for very long output",
};

// Quick, normal or long: how long the next reply may be (spec phase 4, S11). A menu on a phone,
// where three segments don't fit beside the other pickers.
export default function ModeControl({
  value,
  onChange,
  disabled,
}: {
  value: OutputMode;
  onChange: (mode: OutputMode) => void;
  disabled?: boolean;
}) {
  const phone = useMedia(PHONE);
  if (phone)
    return (
      <Menu
        side="top"
        className="w-72"
        trigger={
          <button type="button" className="tc-picker" aria-label={`Reply length: ${LABEL[value]}`} disabled={disabled}>
            {LABEL[value]}
            <IconChevronDown size={12} stroke={1.5} />
          </button>
        }
      >
        <MenuLabel>Reply length</MenuLabel>
        {OUTPUT_MODES.map((mode) => (
          <MenuItem key={mode} className="tc-menu-item-tall" check={mode === value} onClick={() => onChange(mode)}>
            {LABEL[mode]}
            <span className="block text-caption text-foreground-subtle">{HINT[mode]}</span>
          </MenuItem>
        ))}
      </Menu>
    );
  return (
    <SegmentedControl
      label="Reply length"
      size="sm"
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      options={OUTPUT_MODES.map((mode) => ({
        value: mode,
        label: LABEL[mode],
        title: `${LABEL[mode]}: ${HINT[mode]}`,
      }))}
    />
  );
}
