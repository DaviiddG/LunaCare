import { useState } from 'react'
import { Plus, Minus } from 'lucide-react'
import { CareForm, Notes, Options } from '../components/CareForm'
import { dbHelpers } from '../lib/db'

export function BottlePage() {
  const [amount, setAmount] = useState(120)
  const [milk, setMilk] = useState('Fórmula')
  const [temperature, setTemperature] = useState('Ambiente')
  const [notes, setNotes] = useState('')
  const change = (value: number) => setAmount(Math.min(300, Math.max(0, Math.round(value))))

  return <CareForm kind="bottle" label="Guardar toma" disabled={!amount} detail={amount + ' ml · ' + milk}
    save={ids => dbHelpers.insertDiet({
      ...ids, type: milk === 'Fórmula' ? 'bottle_formula' : 'bottle_breastmilk', amount,
      observations: ('Temperatura: ' + temperature + '. ' + notes).trim(),
    })}>
    <div className="care-amount">
      <div className="care-bottle">
      <svg viewBox="0 0 84 46" aria-hidden="true">
        <path className="bottle-teat" d="M32 26Q32 17 37 13Q36 2 42 2T47 13Q52 17 52 26Z" />
        <rect className="bottle-ring" x="18" y="25" width="48" height="20" rx="7" />
        <path className="bottle-grip" d="M30 30v10M38 30v10M46 30v10M54 30v10" />
      </svg>
      <div className="care-gauge">
        <div style={{ transform: 'translateY(' + (100 - amount / 3) + '%)', backgroundColor: milk === 'Fórmula' ? '#ffe9a8' : '#ffdcb8' }} />
        {[60, 120, 180, 240].map(ml => <span key={ml} style={{ bottom: ml / 3 + '%' }}>{ml}</span>)}
        <input aria-label="Nivel del biberón" type="range" min={0} max={300} step={5} value={amount}
          aria-valuetext={amount + ' mililitros'} onChange={e => change(e.target.valueAsNumber)} />
      </div>
      </div>
      <div>
        <label htmlFor="bottle-ml">Cantidad en ml</label>
        <div className="care-stepper">
          <button type="button" aria-label="Restar 30 ml" onClick={() => change(amount - 30)} disabled={!amount}><Minus /></button>
          <input aria-label="Cantidad en ml" id="bottle-ml" inputMode="numeric" type="number" min={1} max={300}
            value={amount || ''} placeholder="0" onChange={e => change(Number(e.target.value))} />
          <button type="button" aria-label="Sumar 30 ml" onClick={() => change(amount + 30)} disabled={amount === 300}><Plus /></button>
        </div>
      </div>
    </div>
    <Options title="Cantidades rápidas" options={['60 ml','120 ml','180 ml','240 ml']} value={amount + ' ml'} choose={s => change(parseInt(s))} />
    <Options title="Contenido" options={['Leche materna','Fórmula']} value={milk} choose={setMilk} />
    <Options title="Temperatura" options={['Frío','Ambiente','Tibio']} value={temperature} choose={setTemperature} />
    <Notes value={notes} setValue={setNotes} />
  </CareForm>
}
