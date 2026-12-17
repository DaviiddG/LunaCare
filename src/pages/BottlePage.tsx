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

  return <CareForm kind="bottle" label="Guardar toma" disabled={!amount}
    save={ids => dbHelpers.insertDiet({
      ...ids, type: milk === 'Fórmula' ? 'bottle_formula' : 'bottle_breastmilk', amount,
      observations: ('Temperatura: ' + temperature + '. ' + notes).trim(),
    })}>
    <div className="care-amount">
      <div className="care-gauge">
        <div style={{ height: (amount / 3) + '%', backgroundColor: milk === 'Fórmula' ? '#fff0bf' : '#ffdfbd' }} />
        {[60, 120, 180, 240].map(ml => <span key={ml} style={{ bottom: ml / 3 + '%' }}>{ml}</span>)}
        <input aria-label="Nivel del biberón" type="range" min={0} max={300} step={5} value={amount}
          onChange={e => change(e.target.valueAsNumber)} />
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
