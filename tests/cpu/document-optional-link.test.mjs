import assert from 'node:assert/strict'
import test from 'node:test'
import { documentRows, documentsModule } from '../../scripts/cpu-audit/fixtures.mjs'

const root = process.cwd()
const input = { nom_document: 'Document général des activités', id_type_document: 'PDF', type_entite_liee: 'ACTIVITE', id_entite_liee: '' }

test('create an activity-category document without requiring a particular activity or loading activities', async () => {
  const { namespace: data, state } = await documentsModule(root, documentRows(1))
  state.allowWrites = true
  const created = await data.createDocument(input)
  assert.equal(created.type_entite_liee, 'ACTIVITE')
  assert.equal(created.id_entite_liee, '')
  assert.equal(state.writes.length, 1)
  assert.equal(state.writes[0].row.type_objet_lie, 'ACTIVITE')
  assert.equal(state.writes[0].row.id_objet_lie, '')
  assert.equal(state.referenceCalls.length, 0)
})

test('an existing document can keep its activity category while clearing the specific activity', async () => {
  const rows = documentRows(1)
  rows[0].type_objet_lie = 'ACTIVITE'
  rows[0].id_objet_lie = 'A1'
  const { namespace: data, state } = await documentsModule(root, rows)
  state.allowWrites = true
  const updated = await data.updateDocument('DOC0', input)
  assert.equal(updated.type_entite_liee, 'ACTIVITE')
  assert.equal(updated.id_entite_liee, '')
  const updates = state.writes[0].updates
  assert.equal(updates.find(item => item.column === 'type_objet_lie').value, 'ACTIVITE')
  assert.equal(updates.find(item => item.column === 'id_objet_lie').value, '')
  assert.equal(state.referenceCalls.length, 0)
})

test('a supplied activity still must exist; an identifier without a category remains invalid', async () => {
  const { namespace: data, state } = await documentsModule(root, documentRows(1))
  state.allowWrites = true
  state.referenceValues = { activities: [{ id_activite: 'A1', nom_activite: 'Activité existante' }] }
  await data.createDocument({ ...input, id_entite_liee: 'A1' })
  assert.equal(state.writes.length, 1)
  await assert.rejects(data.createDocument({ ...input, id_entite_liee: 'UNKNOWN' }), /introuvable/)
  await assert.rejects(data.createDocument({ ...input, type_entite_liee: '', id_entite_liee: 'A1' }), /rattachement/)
  await assert.rejects(data.createDocument({ ...input, type_entite_liee: 'UNKNOWN' }), /non pris en charge/)
  assert.equal(state.writes.length, 1)
})
