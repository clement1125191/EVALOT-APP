import {it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import request from 'supertest';
import {createApp} from '../src/app';
import type {Store} from '../src/db';
it('returns papers only for the educator’s selected teaching assignments',async()=>{const db=new PGlite();try{
 for(const f of (await readdir(new URL('../migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL('../migrations/'+f,import.meta.url),'utf8'));
 const owner=randomUUID(),other=randomUUID(),institution=randomUUID(),assignment=randomUUID(),paper=randomUUID();await db.query('INSERT INTO teachers(id,display_name) VALUES($1,$2),($3,$4)',[owner,'Teacher',other,'Other']);await db.query('INSERT INTO educator_institutions(id,teacher_id,name) VALUES($1,$2,$3)',[institution,owner,'School']);await db.query('INSERT INTO teaching_assignments(id,institution_id,subject_name,level_name) VALUES($1,$2,$3,$4)',[assignment,institution,'Biology','S2']);await db.query('INSERT INTO assessments(id,teacher_id,title,subject,class_name,total_marks) VALUES($1,$2,$3,$4,$5,$6)',[paper,owner,'CAT','Biology','S2',20]);await db.query('INSERT INTO assessment_contexts(assessment_id,teacher_id,institution_id,assignment_id,specification) VALUES($1,$2,$3,$4,$5)',[paper,owner,institution,assignment,'{}']);
 const store:Store={query:(q,p)=>db.query(q,p),connect:async()=>({query:(q,p)=>db.query(q,p),release(){}})},body={assignmentIds:[assignment]};const own=await request(createApp(store,owner)).post('/api/teaching/assessment-ids').send(body);expect(own.status).toBe(200);expect(own.body.ids).toEqual([paper]);expect((await request(createApp(store,other)).post('/api/teaching/assessment-ids').send(body)).status).toBe(404);
 }finally{await db.close();}},30000);
