import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultProject, normalizeProject, questionsFromCsv, validateProject} from '../shared/model.js';
import {popularCsv, makePrompt} from '../shared/templates/registry.js';
import {sceneInput, buildScene} from '../shared/scenes.js';

test('old projects and popular CSV, prompt and points',()=>{
  assert.equal(normalizeProject({}).template,'classic');
  const p=defaultProject('Demo','popular');
  assert.deepEqual(normalizeProject(p),p);
  const result=questionsFromCsv(popularCsv,'popular');
  assert.deepEqual(result.errors,[]);
  assert.equal(result.questions.length,4);
  const header=makePrompt('popular','Vui',20,'Tiếng Việt','Mọi người',3).split('\n').at(-1);
  const csv=header+'\nTên quả?;Lê;20;Táo;50;Cam;30;';
  const parsed=questionsFromCsv(csv,'popular');
  assert.deepEqual(parsed.questions[0].options,['Táo','Cam','Lê']);
  assert.equal(questionsFromCsv(csv.replace('50','51'),'popular').errors.length,1);
  p.questions[0].scores[0]=0;
  assert.ok(validateProject(p).some(e=>e.level==='error'));
});

test('reverse reveal waits for speech, rank uses 100 points per round',()=>{
  const p=defaultProject('Demo','popular');
  p.board.reverse=p.board.readScores=true;
  const input=sceneInput(p,p.questions[0].id);
  assert.equal(input.say.row0,'Dưa hấu, 35 điểm.');
  const s=buildScene(input,{row4:5},{inSec:1,outSec:1});
  const cues=s.cues.filter(c=>c.src.startsWith('tts:row'));
  assert.equal(cues[0].src,'tts:row4');
  assert.ok(cues[1].at>=cues[0].at+5);
  assert.ok(s.marks.complete<s.end);
  assert.equal(sceneInput(p,'rank').total,400);
});
