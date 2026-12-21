import {it,expect} from 'vitest';
import {openAIPreparationChat} from '../src/preparation-chat';
it('uses OpenAI structured responses for preparation chat',async()=>{
 let sent:any;let url='';
 const chat=openAIPreparationChat('test-key','test-model',async(u,i)=>{url=String(u);sent=JSON.parse(String(i?.body));return new Response(JSON.stringify({output:[{type:'reasoning'},{content:[{type:'output_text',text:JSON.stringify({reply:'Hello',ready:false,title:'',subject:'',className:'',kind:'',totalMarks:0,questionCount:0,duration:'',instructions:'',coverage:''})}]}]}));});
 const result=await chat({messages:[{role:'user',text:'Hi'}],hasMaterials:false});
 expect(url).toBe('https://api.openai.com/v1/responses');expect(sent.text.format.type).toBe('json_schema');expect(sent.store).toBe(false);expect(result.ready).toBe(false);
});
