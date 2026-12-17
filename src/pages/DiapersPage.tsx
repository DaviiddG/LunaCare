import { useState } from 'react'
import { CareForm, Notes, Options } from '../components/CareForm'
import { dbHelpers } from '../lib/db'

export function DiapersPage() {
  const [status, setStatus] = useState('')
  const [texture, setTexture] = useState('')
  const [color, setColor] = useState('')
  const [notes, setNotes] = useState('')
  const details = status === 'Popó' || status === 'Ambos'
  const extra = details ? [texture, color].filter(Boolean).join(', ') : ''
  const stored = status === 'Pipí' ? 'Pipi' : status === 'Popó' ? 'Popo' : status

  return <CareForm kind="diapers" label="Finalizar registro" disabled={!status} detail={status}
    save={ids => dbHelpers.insertDiaper({
      ...ids, status: extra ? stored + ' (' + extra + ')' : stored, observations: notes.trim(),
    })}>
    <Options title="Estado del pañal" options={['Pipí','Popó','Ambos','Seco']} value={status} choose={setStatus} />
    {details && <>
      <Options title="Consistencia (opcional)" options={['Normal','Líquida','Dura']}
        value={texture} choose={item => setTexture(item === texture ? '' : item)} />
      <Options title="Color (opcional)" options={['Amarillo','Marrón','Verde']}
        value={color} choose={item => setColor(item === color ? '' : item)} />
    </>}
    <Notes value={notes} setValue={setNotes} />
  </CareForm>
}
