import { useState } from 'react'
import type { Key } from '../i18n'
import type { DiveAdvanced } from '../types'
import { useStore, useT } from '../store'
import { advancedGroups, advancedLists, cleanAdvanced, fields, listGroup, listGroups, scalarGroups, type AdvancedList } from '../lib/advanced'

type Field = (typeof fields)[keyof typeof fields][number]
const get = (row: unknown, key: string) => (row as Record<string, string | number> | undefined)?.[key]
const name = (key: string, prefix = '') => `adv.${prefix}${key}`

export function readAdvanced(form: FormData): DiveAdvanced | undefined {
  const raw = Object.fromEntries(scalarGroups.flatMap(group => fields[group].map(f => [f.key, form.get(name(f.key))])))
  for (const list of listGroups) {
    const rows = new Map<string, Record<string, FormDataEntryValue>>()
    const prefix = `adv.${list}.`
    for (const [k, value] of form) {
      if (!k.startsWith(prefix)) continue
      const [id, key] = k.slice(prefix.length).split('.')
      const row = rows.get(id) ?? {}
      row[key] = value
      rows.set(id, row)
    }
    Object.assign(raw, { [list]: [...rows.values()] })
  }
  return cleanAdvanced(raw as DiveAdvanced)
}

function Inputs({ spec, value, prefix }: { spec: Field[]; value?: unknown; prefix?: string }) {
  const t = useT()
  return <div className="adv-grid">{spec.map(f => <label key={f.key}>
    {t(f.label)}{'unit' in f && f.unit ? ` (${f.unit})` : ''}
    {'min' in f
      ? <input className="field" name={name(f.key, prefix)} type="number" step="any" min={f.min} max={f.max} inputMode="decimal" defaultValue={get(value, f.key)} />
      : <input className="field" name={name(f.key, prefix)} maxLength={120} defaultValue={get(value, f.key)} />}
  </label>)}</div>
}

function ListInputs({ list, initial }: { list: AdvancedList; initial?: unknown[] }) {
  const t = useT(), title = t(advancedLists[list])
  const [rows, setRows] = useState(() => (initial ?? []).map((value, i) => ({ id: String(i), value })))
  return <>
    {rows.map(({ id, value }, i) => <fieldset className="adv-item" key={id}>
      <legend>{title} {i + 1}</legend>
      <Inputs spec={fields[list]} prefix={`${list}.${id}.`} value={value} />
      <button type="button" className="btn" aria-label={`${t('remove')} · ${title} ${i + 1}`} onClick={() => setRows(rows.filter(r => r.id !== id))}>{t('remove')}</button>
    </fieldset>)}
    <button type="button" className="btn" data-adv-add={list} onClick={() => setRows([...rows, { id: crypto.randomUUID(), value: undefined }])}>{t('advAdd')} · {title}</button>
  </>
}

export function AdvancedInputs({ value }: { value?: DiveAdvanced }) {
  const t = useT()
  return <details className="wide advanced">
    <summary>{t('advanced')}</summary>
    {scalarGroups.map(group => <fieldset key={group} className="adv-group" onInvalid={e => { e.currentTarget.closest('details')!.open = true }}>
      <legend>{t(advancedGroups[group])}</legend>
      <Inputs spec={fields[group]} value={value} />
      {listGroups.filter(list => listGroup[list] === group).map(list => <ListInputs key={list} list={list} initial={value?.[list]} />)}
    </fieldset>)}
  </details>
}

function Facts({ spec, value }: { spec: Field[]; value: unknown }) {
  const t = useT(), lang = useStore(s => s.lang)
  const facts = spec.flatMap(f => {
    const val = get(value, f.key)
    if (val === undefined) return []
    const display = typeof val === 'number' ? val.toLocaleString(lang, { maximumFractionDigits: 3 }) : val
    return [{ label: f.label, display: 'unit' in f && f.unit ? `${display} ${f.unit}` : display }]
  })
  if (!facts.length) return null
  return <dl className="adv-facts">{facts.map(({ label, display }) => <div key={label}><dt>{t(label)}</dt><dd>{display}</dd></div>)}</dl>
}

export function AdvancedFacts({ value }: { value?: DiveAdvanced }) {
  const t = useT(), adv = cleanAdvanced(value)
  if (!adv) return null
  return <details className="advanced">
    <summary>{t('advanced')}</summary>
    {scalarGroups.map(group => {
      const lists = listGroups.filter(list => listGroup[list] === group && adv[list]?.length)
      if (!lists.length && !fields[group].some(f => get(adv, f.key) !== undefined)) return null
      const title: Key = advancedGroups[group]
      return <section className="adv-group" key={group}>
        <h3>{t(title)}</h3>
        <Facts spec={fields[group]} value={adv} />
        {lists.map(list => adv[list]!.map((row, i) => <section key={`${list}-${i}`} className="adv-item">
          <h4>{t(advancedLists[list])} {i + 1}</h4>
          <Facts spec={fields[list]} value={row} />
        </section>))}
      </section>
    })}
  </details>
}
