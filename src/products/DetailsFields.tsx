import { useId, type ReactNode } from 'react'
import { MAX_FIELD, statusNames, typeNames, type ProductDetails, type ProductType, type Status } from './product'

export function DetailsFields({ details, onChange, focus, underStatus }: {
  details: ProductDetails, onChange: (details: ProductDetails) => void, focus?: boolean, underStatus?: ReactNode,
}) {
  const id = useId()
  const text = (field: 'name' | 'brand' | 'size' | 'claims', label: string, hint?: string) => (
    <div>
      <label htmlFor={id + field}>{label}</label>
      {hint && <p className="field-hint" id={id + field + 'hint'}>{hint}</p>}
      <input id={id + field} value={details[field]} maxLength={MAX_FIELD} required={field === 'name'} autoComplete="off" autoFocus={focus && field === 'name'}
        aria-describedby={hint ? id + field + 'hint' : undefined} onChange={event => onChange({ ...details, [field]: event.target.value })} />
    </div>
  )
  return (
    <div className="product-fields">
      {text('name', 'Product name')}
      {text('brand', 'Brand (optional)')}
      <div>
        <label htmlFor={id + 'type'}>Type</label>
        <select id={id + 'type'} value={details.type} onChange={event => onChange({ ...details, type: event.target.value as ProductType })}>
          {Object.entries(typeNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={id + 'status'}>Status</label>
        <select id={id + 'status'} value={details.status} onChange={event => onChange({ ...details, status: event.target.value as Status })}>
          {Object.entries(statusNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </div>
      {underStatus}
      {text('size', 'Size (optional)')}
      {text('claims', 'Claims on the label (optional)', 'What the brand says, such as “fragrance free”. The app does not check claims.')}
      <label className="check-field">
        <input type="checkbox" checked={details.medicated} onChange={event => onChange({ ...details, medicated: event.target.checked })} />
        Prescription or medicated product
      </label>
    </div>
  )
}
