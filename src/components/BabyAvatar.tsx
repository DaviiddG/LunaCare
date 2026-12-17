import { useId, useState } from 'react'
import { customBabyPhoto } from '../lib/utils'
import './baby-avatar.css'

type AvatarProps = { gender?: string | null; photo?: string | null; animate?: boolean }

export function BabyAvatar({ gender, photo, animate = false }: AvatarProps) {
  const uid = useId()
  const [failed, setFailed] = useState<string>()
  const url = customBabyPhoto(photo)
  if (url && url !== failed) {
    return <img className="baby-portrait" alt="Foto del bebé" src={url} onError={() => setFailed(url)} />
  }
  const girl = gender === 'niña'
  const boy = gender === 'niño'
  const label = girl ? 'Niña' : boy ? 'Niño' : 'Bebé'
  const shade = girl ? '#df587f' : boy ? '#3e7acb' : '#7861ca'
  const light = girl ? '#ffacbd' : boy ? '#90cfff' : '#c1abff'
  const fill = (id: string) => 'url(#' + uid + id + ')'
  return <svg viewBox="0 0 200 200" role="img" aria-label={'Avatar · ' + label}
    className={'baby-portrait' + (animate ? ' baby-live' : '')}>
    <defs>
      <radialGradient id={uid + 'skin'} cx=".44" cy=".36" r=".65">
        <stop stopColor="#ffebce"/><stop offset=".7" stopColor="#ffd3a9"/><stop offset="1" stopColor="#efa47c"/>
      </radialGradient>
      <radialGradient id={uid + 'blush'}>
        <stop stopColor="#f57c77" stopOpacity=".85"/><stop offset="1" stopColor="#fc907e" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={uid + 'hair'} x2=".3" y2="1">
        <stop stopColor="#955736"/><stop offset="1" stopColor="#633539"/>
      </linearGradient>
      <linearGradient id={uid + 'cloth'} x2=".25" y2="1">
        <stop stopColor={light}/><stop offset="1" stopColor={shade}/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill={girl ? '#ffe1eb' : boy ? '#daedff' : '#ede6ff'} />
    <g key={label} className="baby-turn">
      <path fill={fill('cloth')} d="M24 210Q33 154 100 154T176 210Z"/>
      <path fill="#fffbf2" d="M64 159Q71 194 100 175Q129 194 136 159Z"/>
      {boy && <path fill="#345fa8" d="M100 179Q71 160 80 191Q82 196 100 185Q125 200 121 181Q120 166 100 179Z"/>}
      <g className="baby-head">
        {[31,169].map(x => <g key={x}>
          <circle cx={x} cy="110" r="16" fill="#fac095"/><circle cx={x} cy="111" r="8" fill="#eb946f"/>
        </g>)}
        <path fill={fill('skin')} d="M100 29C149 29 168 63 169 97C170 111 177 124 167 141C146 178 54 178 33 141C23 124 30 111 31 97C32 63 51 29 100 29Z"/>
        <ellipse cx="53" cy="123" rx="21" ry="14" fill={fill('blush')}/>
        <ellipse cx="147" cy="123" rx="21" ry="14" fill={fill('blush')}/>
        <path d="M94 118Q100 122 106 118" fill="none" stroke="#e99a78" strokeWidth="3" strokeLinecap="round"/>
        <path d="M85 130Q100 136 115 130C113 150 87 150 85 130" fill="#713d42"/>
        <path d="M91 141Q100 135 109 141Q100 149 91 141" fill="#fb8e90"/>
        {[68,132].map(x => <g key={x} transform={'translate(' + x + ' 104)'}>
          <path d="M-9 -19Q-2 -25 6 -21" stroke="#905035" strokeWidth="4" strokeLinecap="round" fill="none" transform={x === 68 ? '' : 'scale(-1 1)'}/>
          <g className="baby-blink">
            <ellipse rx="7.7" ry="10" fill="#462933"/><circle cx="-2" cy="-4" r="2.7" fill="white"/>
            <circle cx="3" cy="4" r="1.4" fill="#e8b588"/>
          </g>
        </g>)}
        <g className="baby-tuft">
          {boy ? <path fill={fill('hair')} d="M32 88Q26 44 69 30Q66 18 55 14Q79 9 92 23Q107 5 136 13Q123 18 122 27Q171 32 168 92Q159 60 130 53Q120 70 94 71Q102 64 101 57Q75 78 50 68Q40 77 32 88Z"/>
            : girl ? <path fill={fill('hair')} d="M31 91C16 10 175 -10 169 91Q148 85 131 55Q111 78 77 72Q92 65 90 56Q71 80 45 77Z"/>
            : <path fill={fill('hair')} d="M61 42Q78 11 107 23Q104 14 97 11Q116 8 128 26Q143 30 148 47Q120 29 94 48C72 62 113 72 109 49C124 77 68 85 73 55Q75 42 86 36Z"/>}
          {girl && <g className="baby-bow">
            <path d="M34 69Q95 -2 166 65" stroke="#ffabb8" strokeWidth="10" strokeLinecap="round" fill="none"/>
            <path fill={fill('cloth')} d="M133 38C110 50 84 14 105 10Q126 9 137 31Q176 9 175 34Q174 71 137 43Z"/>
            <path d="M110 26L134 38L160 33" fill="none" stroke="#d95775" strokeWidth="5" strokeLinecap="round"/>
            <circle cx="135" cy="37" r="11" fill="#ff839d"/><circle cx="132" cy="33" r="4" fill="#ffc1cc"/>
          </g>}
        </g>
      </g>
    </g>
  </svg>
}

const choices = [['niño', 'Niño'], ['niña', 'Niña'], ['otro', 'Otro'], ['', 'Sin especificar']] as const

export function GenderChoice({ value, onChange }: { value: string; onChange: (gender: string) => void }) {
  const group = useId()
  return <fieldset className="baby-gender">
    <legend>Género</legend>
    <div>{choices.map(([id, title]) => <label key={id}>
      <input type="radio" name={group} value={id} checked={value === id} onChange={() => onChange(id)} />
      {(id === 'niño' || id === 'niña') && <span aria-hidden="true"><BabyAvatar gender={id} /></span>}
      {title}
    </label>)}</div>
  </fieldset>
}
