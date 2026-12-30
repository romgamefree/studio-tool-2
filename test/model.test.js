import assert from 'node:assert/strict';
import test from 'node:test';
import { CSV_TEMPLATE, decodeText, defaultProject, matchImageName, normalizeProject, parseCsv, pickVoice, questionsFromCsv, sceneList, validateProject } from '../shared/model.js';

test('the default project is valid and survives normalising unchanged', () => {
  const p = defaultProject('Thử'), warned = validateProject(p); assert.deepEqual(warned.map(w => [w.level, w.scene]), [['warn', 'settings'], ['warn', 'settings']], 'only the sample channel name and logo are pointed out');
  assert.deepEqual(validateProject({ ...p, channel: { name: '', logo: { file: 'logo-0123456789ab.png' } } }), []);
  assert.deepEqual(normalizeProject(p), normalizeProject(normalizeProject(p)));
  assert.deepEqual(sceneList(p).map(s => s.kind), ['intro', 'question', 'question', 'question', 'question', 'rank', 'outro']);
});

test('normalising repairs hostile or broken input', () => {
  for (const bad of [null, 7, 'x', [], { questions: 'no' }, { palette: [] }]) assert.equal(typeof normalizeProject(bad).name, 'string');
  const p = normalizeProject({ questions: [{ id: '../../etc', text: 'a\u0000b', options: ['x'], answer: 99, image: { file: '../../../etc/passwd' } }, { id: 'same1', options: [] }, { id: 'same1', options: ['1', '2', '3', '4', '5'] }], media: { background: { dir: '../x' }, music: { file: 'music-0123456789ab.exe' } }, timing: { think: 1e9 }, outro: { seconds: 60 } });
  assert.match(p.questions[0].id, /^[a-z0-9]+$/); assert.equal(p.questions[0].text, 'ab'); assert.equal(p.questions[0].options.length, 2); assert.equal(p.questions[0].answer, 1); assert.equal(p.questions[0].image, null);
  assert.notEqual(p.questions[1].id, p.questions[2].id); assert.equal(p.questions[2].options.length, 4);
  assert.equal(p.media.background, null); assert.equal(p.media.music, null); assert.equal(p.timing.think, 60); assert.equal(p.outro.seconds, 20);
  assert.equal(normalizeProject({ name: 'Ho\u0302\u0300' }).name, 'Hồ'); // decomposed accents become single characters
});

test('validation reports blank and duplicate options', () => {
  const p = defaultProject(); p.questions[0].options = ['Huế', ' huế ', '']; p.questions[1].text = ' ';
  assert.deepEqual(validateProject(p).filter(x => x.scene !== 'settings').map(x => x.message), ['Câu 1: đáp án C đang trống.', 'Câu 1: có hai đáp án giống nhau.', 'Câu 2: chưa nhập câu hỏi.']);
  p.questions = []; assert.equal(validateProject(p)[0].level, 'error');
});

test('the CSV template imports cleanly, with commas inside quotes', () => {
  const { questions, errors } = questionsFromCsv(CSV_TEMPLATE); assert.deepEqual(errors, []);
  assert.equal(questions.length, 2); assert.equal(questions[0].options[questions[0].answer], 'Tokyo'); assert.equal(questions[0].say, 'Đó là Tokyo.');
  assert.equal(questions[1].text, 'Biển, hồ hay sông: đâu là nước mặn?'); assert.equal(questions[1].options.length, 3);
});

test('CSV accepts semicolons, tabs, accented headers and answers as letter, number or text', () => {
  assert.equal(questionsFromCsv('Câu hỏi;A;B;Đáp án đúng\n"1 + 1; bằng?";2;3;a').questions[0].text, '1 + 1; bằng?');
  const t = questionsFromCsv('cau_hoi\ta\tb\tc\tdap_an\nX?\tMột\tHai\tBa\tba\nY?\tMột\t\tBa\tC\nZ?\t3\t2\t1\t2\nW?\tMột\tHai\tBa\t2');
  assert.deepEqual(t.errors, []); assert.deepEqual(t.questions.map(q => q.options[q.answer]), ['Ba', 'Ba', '2', 'Hai']); // a gap in the options keeps the right answer
  assert.deepEqual(parseCsv('a,b\r\n"x ""y""\nz",2\r\n\r\n'), [['a', 'b'], ['x "y"\nz', '2']]);
});

test('CSV explains what is wrong, by row', () => {
  assert.match(questionsFromCsv('foo,bar\n1,2').errors[0], /thiếu cột: cau_hoi, a, b, dap_an/);
  const { questions, errors } = questionsFromCsv('cau_hoi,a,b,dap_an\n,1,2,A\nQ?,1,,A\nQ?,1,2,D\nQ?,1,2,');
  assert.equal(questions.length, 0); assert.deepEqual(errors.map(e => e.slice(0, 6)), ['Dòng 2', 'Dòng 3', 'Dòng 4', 'Dòng 5']);
});

test('spreadsheet encodings', () => {
  assert.equal(decodeText(new TextEncoder().encode('Huế')), 'Huế');
  assert.equal(decodeText(new Uint8Array([0xff, 0xfe, ...new Uint8Array(new Uint16Array([...'Huế'].map(c => c.charCodeAt(0))).buffer)])), 'Huế');
  assert.equal(decodeText(new Uint8Array([0xd0, 0xe0])), 'Đà'); // Windows-1258
});

test('bulk picture names', () => {
  for (const [name, want] of [['12.jpg', [11, 'image']], ['007.png', [6, 'image']], ['Câu 3.webp', [2, 'image']], ['3-dap-an.jpg', [2, 'answerImage']], ['3 đáp án.jpg', [2, 'answerImage']], ['cau_4_a.png', [3, 'answerImage']], ['0.jpg', null], ['IMG_2041.jpg', null], ['3-meo.jpg', null], ['anh.jpg', null]]) {
    const m = matchImageName(name); assert.deepEqual(m && [m.index, m.slot], want, name);
  }
});

test('voices: the first of the language by default, but a chosen voice is never swapped', () => {
  const list = [{ id: 'modal:Quỳnh Anh', lang: 'vi-VN' }, { id: 'google:vi-VN-Neural2-A', lang: 'vi-VN' }, { id: 'google:en-US-Neural2-C', lang: 'en-US' }], pick = (id, lang, voices = list) => pickVoice({ id, lang }, voices);
  assert.equal(pick('', 'vi-VN').id, 'modal:Quỳnh Anh'); assert.equal(pick('', 'en-GB').id, 'google:en-US-Neural2-C'); assert.equal(pick('google:vi-VN-Neural2-A', 'vi-VN').id, 'google:vi-VN-Neural2-A');
  const gone = pick('modal:Tên Cũ', 'vi-VN'); assert.deepEqual([gone.id, gone.source, gone.label, gone.missing], ['modal:Tên Cũ', 'modal', 'Tên Cũ', true]); assert.equal(pick('', 'vi-VN', []), undefined);
});

test('every question gets its own id, also when it came without one', () => {
  const ids = normalizeProject({ questions: [{}, { id: null }, { id: undefined }, { id: 'abcd1' }, { id: 'abcd1' }, { id: '../x' }] }).questions.map(q => q.id);
  assert.equal(new Set(ids).size, 6); assert.equal(ids[3], 'abcd1'); for (const id of ids) assert.match(id, /^[a-z0-9]{4,40}$/); assert.ok(!ids.includes('undefined') && !ids.includes('null'));
});
