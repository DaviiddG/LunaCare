import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { dbHelpers } from '../lib/db'
import { CareForm, Notes } from '../components/CareForm'

const FOODS = [
    { id: 'avocado', name: 'Aguacate', icon: '🥑' },
    { id: 'banana', name: 'Banano', icon: '🍌' },
    { id: 'apple', name: 'Manzana', icon: '🍎' },
    { id: 'rice_cereal', name: 'Cereal de arroz', icon: '🥣' },
    { id: 'sweet_potato', name: 'Batata', icon: '🍠' },
    { id: 'oatmeal', name: 'Avena', icon: '🌾' },
    { id: 'spinach', name: 'Espinaca', icon: '🥬' },
    { id: 'chicken', name: 'Pollo', icon: '🍗' },
    { id: 'peas', name: 'Arvejas', icon: '🫛' },
    { id: 'pear', name: 'Pera', icon: '🍐' },
    { id: 'yogurt', name: 'Yogurt', icon: '🥛' },
    { id: 'carrot', name: 'Zanahoria', icon: '🥕' },
    { id: 'broccoli', name: 'Brócoli', icon: '🥦' },
    { id: 'prune', name: 'Ciruela Pasa', icon: '🫐' },
    { id: 'green_bean', name: 'Habichuela', icon: '🫘' },
    { id: 'mango', name: 'Mango', icon: '🥭' },
    { id: 'egg', name: 'Huevo', icon: '🥚' },
    { id: 'strawberry', name: 'Fresa', icon: '🍓' },
    { id: 'pasta', name: 'Pasta', icon: '🍝' },
    { id: 'blueberry', name: 'Arándano', icon: '🫐' }
];

const simplified = (input: string) => input.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()

export function SolidsPage() {
  const [query, setQuery] = useState('')
  const [foods, setFoods] = useState<string[]>([])
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const term = simplified(query)
  const matches = FOODS.filter(food => simplified(food.name).includes(term))
  function toggle(name: string) {
    setFoods(prev => prev.includes(name) ? prev.filter(item => item !== name) : [...prev, name])
    setQuery('')
  }
  return <CareForm kind="solids" disabled={!foods.length} label="Guardar sólidos" detail={foods.join(', ')}
    save={ids => dbHelpers.insertSolids({ ...ids, foods, amount: amount.trim() || 'Varios', observations: notes.trim() })}>
    <label>Alimentos
      <input type="search" maxLength={55} placeholder="Busca o añade un alimento" value={query} onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} />
    </label>
    {term && ![...foods, ...FOODS.map(f => f.name)].some(item => simplified(item) === term) &&
      <button type="button" className="lc-text" onClick={() => toggle(query.trim())}><Plus size={18} />Añadir «{query.trim()}»</button>}
    {foods.length > 0 && <div className="care-chips">{foods.map(name => <button type="button" key={name} aria-label={'Quitar ' + name} onClick={() => toggle(name)}>
      {name}<X size={14} /></button>)}</div>}
    <div className="care-foods">
      {matches.map(food => <button key={food.id} type="button" aria-pressed={foods.includes(food.name)} onClick={() => toggle(food.name)}>
        <span aria-hidden>{food.icon}</span>{food.name}{foods.includes(food.name) && <Check size={15} />}
      </button>)}
    </div>
    <label>Cantidad <span>(opcional)</span>
      <input maxLength={75} placeholder="Por ejemplo, 2 cucharadas" value={amount} onChange={e => setAmount(e.target.value)} />
    </label>
    <Notes value={notes} setValue={setNotes} />
  </CareForm>
}
