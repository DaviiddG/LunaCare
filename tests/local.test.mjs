import test from 'node:test';
import assert from 'node:assert/strict';
import { openTab } from './storage.mjs';

const storage = openTab('local');
const { demoDb: db } = await import('../src/lib/demoDb.ts');
const { isLocal, isDemo, getDemoUser, preferences, resetDemo } = await import('../src/lib/demo.ts');
const user_id = getDemoUser().id;

test('el modo local empieza vacío y separa los registros de cada bebé', async () => {
    assert.ok(isLocal && isDemo);
    storage.setItem('lunacare:demo:records:v1', 'sample');
    assert.deepEqual((await db.getAllBabyProfiles(user_id)).data, []);
    const add = async name => (await db.upsertBabyProfile({ user_id, name, birth_date: '2024-03-01', height: 0, weight: 0 })).data[0];
    const baby = await add('A');
    const sibling = await add('B');
    await db.insertDiet({ baby_id: baby.id, user_id, amount: 80, type: 'bottle_formula', observations: '' });
    await db.insertAiMessage({ baby_id: baby.id, user_id, role: 'user', content: 'Prueba' });
    assert.deepEqual((await db.getDiets(sibling.id)).data, []);
    assert.equal((await db.getDiets(baby.id)).data[0].amount, 80);
    resetDemo();
    assert.equal((await db.getAllBabyProfiles(user_id)).data.length, 2);
    assert.equal(storage.getItem('lunacare:demo:records:v1'), 'sample');
    await db.deleteBabyProfile(baby.id, user_id);
    assert.deepEqual((await db.getAiConversations(baby.id)).data, []);
    assert.deepEqual((await db.getDiets(baby.id)).data, []);
    assert.deepEqual((await db.getAllBabyProfiles(user_id)).data, [sibling]);
});

test('informa un fallo de almacenamiento sin sobrescribir datos dañados', async () => {
    preferences.setItem('records:v1', '{');
    const { data, error } = await db.getAllBabyProfiles(user_id);
    assert.equal(data, null);
    assert.equal(error.code, 'LOCAL');
    assert.equal(preferences.getItem('records:v1'), '{');
});
