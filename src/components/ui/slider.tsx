"use client";
import { Slider as S } from "radix-ui";
import { cn } from "@/lib/utils";

type Props = {
  value: number[];
  onChange: (value: number[]) => void;
  onCommit?: (value: number[]) => void;
  min: number;
  max: number;
  step: number;
  /** Nama tiap pegangan untuk pembaca layar. */
  labels: string[];
  format: (value: number) => string;
  className?: string;
};

export function Slider({ value, onChange, onCommit, min, max, step, labels, format, className }: Props) {
  return (
    <S.Root
      value={value}
      onValueChange={onChange}
      onValueCommit={onCommit}
      min={min}
      max={max}
      step={step}
      className={cn("relative flex h-11 w-full touch-none items-center select-none", className)}
    >
      <S.Track className="relative h-1.5 grow rounded-full bg-border">
        <S.Range className="absolute h-full rounded-full bg-primary" />
      </S.Track>
      {value.map((v, i) => (
        <S.Thumb
          key={labels[i]}
          aria-label={labels[i]}
          aria-valuetext={format(v)}
          className="block size-6 rounded-full border-2 border-primary bg-surface transition-shadow duration-150 hover:shadow-float"
        />
      ))}
    </S.Root>
  );
}
