import {it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import request from 'supertest';
import {createApp} from '../src/app';
import type {Store} from '../src/db';
it('allows educator setup without choosing a paper header',async()=>{
 const db=new PGlite();try{
  for(const f of (await readdir(new URL('../migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL('../migrations/'+f,import.meta.url),'utf8'));
  const owner=randomUUID(),institution=randomUUID();await db.query('INSERT INTO teachers(id,display_name) VALUES($1,$2)',[owner,'Teacher']);
  const store:Store={query:(q,p)=>db.query(q,p),connect:async()=>({query:(q,p)=>db.query(q,p),release(){}})};
  const response=await request(createApp(store,owner)).put('/api/teaching/profile').send({revision:0,role:'TEACHER',onboardingCompleted:true,setupStep:5,defaultInstitutionId:institution,institutions:[{id:institution,name:'Test school',logoId:null,faculty:'',department:'',templateType:'CLEAN',header:null,assignments:[{id:randomUUID(),subjectName:'English',levelName:'S2'}]}]});
  expect(response.status).toBe(200);expect(response.body.onboardingCompleted).toBe(true);expect(response.body.institutions[0].header).toBeNull();
 }finally{await db.close();}
},30000);
