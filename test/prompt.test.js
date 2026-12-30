import test from 'node:test';
import assert from 'node:assert/strict';
import { makePrompt, templates } from '../shared/templates/registry.js';
import { questionsFromCsv } from '../shared/model.js';

for(const type of Object.keys(templates)) test('prompt examples import with exact settings: '+type,()=>{
  const amounts=type==='popular'?[3,4,5,6,7,8]:['word','guess'].includes(type)?[0,1,2,3,4]:[5];
  for(const language of ['Tiếng Việt','Tiếng Anh'])
    for(const amount of amounts)
      for(const hints of type==='word'?['auto','0','1','2','3','4']:['auto']){
        const settings={amount,hints,count:1};
        const lines=makePrompt(type,'Demo',1,language,'Mọi người',amount,hints).split('\n');
        const header=lines.at(-1), example=lines.at(-4);
        const csv=header+'\n'+example;
        const result=questionsFromCsv('```csv\r\n'+csv+'\r\n```',type,settings);
        assert.deepEqual(result.errors,[],csv);
        assert.equal(result.questions.length,1);
        assert.match(questionsFromCsv(csv+';extra',type,settings).errors[0],/Dòng 2: Cần/);
        assert.match(questionsFromCsv(csv,type,{...settings,count:2}).errors[0],/2 câu/);
      }
});

test('prompt settings reject the wrong number of hints or pictures without changing manual imports',()=>{
  const header=templates.word.header;
  const csv=header+'\nCá ngựa;2;1 3;Cá;Ngựa;;;Bạn đoán ra chưa?;Cá ngựa!';
  const settings={count:1,amount:2,hints:'0'};
  assert.match(questionsFromCsv(csv,'word',settings).errors[0],/ẩn hết/);
  assert.match(questionsFromCsv(csv,'word',{...settings,amount:1}).errors[0],/từ khóa/);
  assert.equal(questionsFromCsv(csv,'word').questions.length,1);
});
