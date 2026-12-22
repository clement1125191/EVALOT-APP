import {it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import request from 'supertest';
import {createApp} from '../src/app';
import type {Store} from '../src/db';
it('keeps lesson plans private and requires an owned class before approval',async()=>{const db=new PGlite();try{
 for(const f of (await readdir(new URL('../migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL('../migrations/'+f,import.meta.url),'utf8'));
 const owner=randomUUID(),other=randomUUID(),institution=randomUUID(),assignment=randomUUID();await db.query('INSERT INTO teachers(id,display_name) VALUES($1,$2),($3,$4)',[owner,'Teacher',other,'Other']);await db.query('INSERT INTO educator_institutions(id,teacher_id,name) VALUES($1,$2,$3)',[institution,owner,'School']);await db.query('INSERT INTO teaching_assignments(id,institution_id,subject_name,level_name) VALUES($1,$2,$3,$4)',[assignment,institution,'Biology','S2']);
 const store:Store={query:(q,p)=>db.query(q,p),connect:async()=>({query:(q,p)=>db.query(q,p),release(){}})},app=createApp(store,owner),foreign=createApp(store,other),body={assignmentId:assignment,title:'Plants',lessonDate:'2026-12-01',objectives:'Explain roots',activities:'Discuss roots',assessment:'Ask a question'};
 expect((await request(foreign).post('/api/lesson-plans').send(body)).status).toBe(404);const created=await request(app).post('/api/lesson-plans').send(body);expect(created.status).toBe(201);expect(created.body.status).toBe('DRAFT');expect((await request(foreign).get('/api/lesson-plans')).body).toEqual([]);expect((await request(foreign).post(`/api/lesson-plans/${created.body.id}/approve`).send({revision:0})).status).toBe(404);expect((await request(app).put(`/api/lesson-plans/${created.body.id}`).send({...body,title:'Revised',revision:0})).status).toBe(200);expect((await request(app).put(`/api/lesson-plans/${created.body.id}`).send({...body,revision:0})).status).toBe(409);const approved=await request(app).post(`/api/lesson-plans/${created.body.id}/approve`).send({revision:1});expect(approved.body.status).toBe('APPROVED');expect((await request(app).put(`/api/lesson-plans/${created.body.id}`).send({...body,revision:2})).status).toBe(409);expect((await request(app).post(`/api/lesson-plans/${created.body.id}/approve`).send({revision:0})).status).toBe(409);
 }finally{await db.close();}},30000);
