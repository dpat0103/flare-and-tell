import snapshot from './nhis.json' with { type: 'json' }

export const scale = 15
export const percent = (value: number) => value.toFixed(1) + '%'

export function validateSurvey(data: typeof snapshot) {
  if (data.year !== 2024 || data.published !== '2026-01-08' || data.checked !== '2026-12-12' ||
    data.provider !== 'CDC/NCHS' || data.survey !== 'National Health Interview Survey' ||
    data.measure !== 'Diagnosed eczema' || data.unit !== 'percent' ||
    data.population !== 'U.S. civilian noninstitutionalized population' || data.groups.length !== 2 ||
    !data.definition.trim()) throw new Error('Unexpected survey scope or dates')

  const cohorts = [['Adults 18+', '18–44', '45–64', '65–74', '75+'], ['Children 0–17', '0–5', '6–11', '12–17']]
  data.groups.forEach((group, index) => {
    const rows = [group.total, ...group.ages]
    if (group.brief !== 545 + index || group.url !== 'https://www.cdc.gov/nchs/products/databriefs/db' + group.brief + '.htm' ||
      !group.note.trim() || group.total.estimate > scale || rows.length !== cohorts[index]?.length) {
      throw new Error('Check brief, chart scale and age groups')
    }
    rows.forEach(({ age, estimate, low, high }, row) => {
      if (age !== cohorts[index]?.[row] || ![estimate, low, high].every(Number.isFinite) ||
        !(0 <= low && low <= estimate && estimate <= high && high <= 100)) throw new Error('Invalid cohort or interval')
    })
  })
  return data
}

export const survey = validateSurvey(snapshot)
