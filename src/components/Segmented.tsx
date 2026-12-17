import type { CSSProperties } from 'react'
import './segmented.css'

// A small group of mutually exclusive views. One highlight slides between the options.
export function Segmented<T extends string>({ label, options, value, onChange, className = '' }: {
  label: string; options: readonly T[]; value: T; onChange: (option: T) => void; className?: string
}) {
  return <div className={'segmented ' + className} role="group" aria-label={label}
    style={{ '--count': options.length, '--index': options.indexOf(value) } as CSSProperties}>
    {options.map(option => <button type="button" key={option} aria-pressed={option === value} onClick={() => onChange(option)}>{option}</button>)}
  </div>
}
