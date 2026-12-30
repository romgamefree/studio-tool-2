import { avoidHeader } from './avoid.js';
import { guessHeader, wordHeader } from './guess.js';
export const templates = {
  guess: {label:'Đoán qua hình ảnh', header:guessHeader},
  word: {label:'Đoán ô chữ', header:wordHeader},
  classic: { label: 'Trắc nghiệm', header: 'cau_hoi;a;b;c;d;dap_an;loi_doc_dap_an;loi_doc_cau_hoi' },
  avoid: {label:'Đừng nói trùng tôi', header:avoidHeader},
  popular: { label: 'Popular Answers', header: 'cau_hoi;' + Array.from({length:8}, (_,i) => `dap_an_${i+1};diem_${i+1}`).join(';') + ';loi_doc_cau_hoi' },
};

export const samples = [
  ['Kể tên một loại trái cây thường được cắt lát.', 'Dưa hấu', 'Táo', 'Xoài', 'Cam', 'Dứa'],
  ['Bạn thường mang gì khi ra khỏi nhà?', 'Điện thoại', 'Chìa khóa', 'Ví', 'Khẩu trang', 'Tai nghe'],
  ['Kể tên một món ăn sáng ở Việt Nam.', 'Phở', 'Bánh mì', 'Xôi', 'Bún bò', 'Bánh cuốn'],
  ['Bạn làm gì khi trời bất chợt đổ mưa?', 'Tìm chỗ trú', 'Mặc áo mưa', 'Che ô', 'Chạy về nhà', 'Gọi xe'],
];
export const sampleScores = [35,28,20,10,7];
export const popularCsv = '\ufeff' + templates.popular.header + '\n' + samples.map(([q,...a]) =>
  [q,...a.flatMap((v,i)=>[v,sampleScores[i]]),...Array(7).fill('')].join(';')).join('\n');

export function scoreError(options, scores) {
  if (options.length < 3 || options.length > 8 || options.some(v=>!v.trim())) return 'Cần 3–8 đáp án có nội dung.';
  if (scores.length !== options.length || scores.some(n=>!Number.isInteger(n) || n < 1) || scores.reduce((a,b)=>a+b,0)!==100)
    return 'Điểm phải là số nguyên dương, tổng đúng 100.';
  if (new Set(options.map(v=>v.trim().toLowerCase())).size !== options.length) return 'Đáp án bị trùng.';
}

export function parsePopular([head,...rows], make) {
  const questions = [], errors = [];
  const cols = head?.map(v=>v.toLowerCase()) ?? [];
  if (!cols.includes('cau_hoi') || !cols.includes('diem_1') || cols.some(v=>!templates.popular.header.split(';').includes(v)) || new Set(cols).size!==cols.length)
    return {questions, errors:['Sai tên cột. Hãy dùng mẫu Popular Answers.']};
  rows.forEach((row,index)=>{
    const get = key=>row[cols.indexOf(key)] ?? '';
    const text = get('cau_hoi'), ask = get('loi_doc_cau_hoi'), pairs = [];
    for(let i=1;i<=8;i++){
      const label=get('dap_an_'+i), score=get('diem_'+i);
      if(label || score) pairs.push([label, Number(score)]);
    }
    pairs.sort((a,b)=>b[1]-a[1]);
    const options=pairs.map(a=>a[0]), scores=pairs.map(a=>a[1]);
    const error = row.length>cols.length ? 'Thừa cột.' : !text ? 'Thiếu câu hỏi.' :
      text.length>200 || ask.length>400 || options.some(v=>v.length>80) ? 'Nội dung quá dài.' : scoreError(options,scores);
    if(error) errors.push(`Dòng ${index+2}: ${error}`);
    else questions.push(make({text,ask,options,scores}));
  });
  return {questions,errors};
}

export function promptHeader(type,amount=5) {
  if(type!=='popular') return templates[type].header;
  return templates.popular.header.split(';').slice(0,1+2*amount).join(';')+';loi_doc_cau_hoi';
}

function pictureSpec(word,amount,hints,en) {
  const n=amount||2;
  const [answer,...images]=(en?[
    ['Elephant','African elephant'],
    ['Sunflower','Sun','Flower'],
    ['Sunflower seed','Sun','Flower','Seed'],
    ['Rainbow butterfly','Rain','Bow','Butter','Fly']
  ]:[
    ['Voi rừng','Voi trong rừng'],
    ['Cá ngựa','Con cá','Con ngựa'],
    ['Xe đạp điện','Chiếc xe','Bàn chân đạp','Tia điện'],
    ['Đầu voi đuôi chuột','Cái đầu','Con voi','Cái đuôi','Con chuột']
  ])[n-1];
  const rule=hints==='auto'?'Mức 1 mở 3 chữ, mức 2 mở 2, mức 3 mở 1, mức 4 mở 0.':
    Number(hints)===0?'Ẩn hết chữ ở mọi câu, luôn ghi 0.':'Mỗi câu mở sẵn đúng '+hints+' chữ.';
  const positions=hints==='auto'?'1 3':Number(hints)===0?'0':[1,3,4,5].slice(0,Number(hints)).join(' ');
  const example=[answer,2,...(word?[positions]:[]),...images,...Array(4-n).fill(''),
    en?'Can you guess the answer?':'Bạn đoán ra chưa?',(en?'It is ':'Đó là ')+answer+'!'];
  const rules=[
    'dap_an: từ hoặc cụm từ ngắn, không lặp. do_kho: chỉ ghi số nguyên 1, 2, 3 hoặc 4, xếp từ dễ đến khó.',
    'Mỗi câu dùng '+(amount?'đúng '+amount:'từ 1 đến 4')+' hình. Một hình mô tả trực tiếp đáp án. Nhiều hình phải ghép theo thứ tự thành đáp án có nghĩa.',
    'hinh_1 đến hinh_4: mỗi ô là một từ khóa tìm ảnh cụ thể, không URL. Điền liên tiếp từ trái sang phải. Ô hình không dùng phải trống hoàn toàn, vẫn giữ đủ dấu phân cách.',
    'loi_doc_cau_hoi chỉ mời đoán, không đọc từ khóa. loi_doc_dap_an công bố đúng dap_an.'
  ];
  if(word) rules.push('vi_tri_goi_y: '+rule+' Chỉ ghi 0 nếu không mở chữ nào. Nếu có gợi ý, ghi các vị trí khác nhau theo thứ tự tăng dần, cách nhau bằng một dấu cách, không dùng dấu phẩy. Đếm từ 1, bỏ qua khoảng trắng, mỗi chữ có dấu tính một ô. Chỉ dùng chữ cái và khoảng trắng trong đáp án. Kiểm tra từng vị trí không vượt số chữ và luôn còn ít nhất một ô chưa mở.');
  return {rules,example};
}

function promptSpec(type,amount,hints,en) {
  if(type==='guess'||type==='word') return pictureSpec(type==='word',amount,hints,en);
  if(type==='classic') return {
    rules:[
      'Tăng dần độ khó. Chỉ dùng câu hỏi có một đáp án đúng chắc chắn, tránh câu mơ hồ, thông tin dễ thay đổi hoặc chưa kiểm chứng.',
      'Điền đủ a, b, c, d với 4 lựa chọn khác nhau, không thêm tiền tố A., B., C., D. dap_an chỉ ghi một chữ in hoa A, B, C hoặc D tương ứng. Phân bố đáp án đúng cân đối.',
      'Chú ý thứ tự hai cột cuối: loi_doc_dap_an công bố nội dung lựa chọn đúng, sau đó loi_doc_cau_hoi chỉ đọc câu hỏi.'
    ],
    example:en?['What is the capital of Japan?','Kyoto','Tokyo','Osaka','Nara','B','It is Tokyo!','What is the capital of Japan?']:
      ['Thủ đô Nhật Bản là gì?','Kyoto','Tokyo','Osaka','Nara','B','Đáp án là Tokyo!','Thủ đô Nhật Bản là gì?']
  };
  if(type==='avoid') return {
    rules:[
      'Người xem ghi điểm khi chọn khác người dẫn. Không có đáp án đúng sai. Trộn câu hỏi mở với câu có 2–3 lựa chọn viết ngay trong cau_hoi, thu hẹp lựa chọn dần.',
      'dap_an chỉ ghi tên một lựa chọn cụ thể của người dẫn. Nếu câu hỏi liệt kê lựa chọn, chép chính xác một lựa chọn đó. loi_doc_cau_hoi đọc đầy đủ câu hỏi. loi_doc_dap_an tiết lộ lựa chọn của người dẫn.'
    ],
    example:en?['Beach or mountains?','Beach','Beach or mountains?','I choose the beach!']:
      ['Đi biển hay leo núi?','Leo núi','Đi biển hay leo núi?','Mình chọn leo núi!']
  };
  const fruits=en?['Apple','Banana','Orange','Mango','Pear','Grape','Peach','Plum']:['Táo','Chuối','Cam','Xoài','Lê','Nho','Đào','Mận'];
  const question=en?'Name a fruit.':'Kể tên một loại trái cây.';
  const scores=[24,20,16,13,10,8,6,3].slice(0,amount);
  scores[0]+=100-scores.reduce((a,b)=>a+b,0);
  return {
    rules:[
      'Đặt câu hỏi mở về đời sống. Mỗi câu có đúng '+amount+' đáp án khác nhau. Điền lần lượt từng cặp dap_an_i và diem_i, không bỏ trống. Cột cuối chỉ đọc câu hỏi.',
      'Điểm mô phỏng, không tuyên bố đã khảo sát. Chỉ ghi số nguyên dương, không kèm % hay đơn vị. Xếp giảm dần. Cộng lại từng dòng, sửa cho tổng đúng 100.'
    ],
    example:[question,...scores.flatMap((score,i)=>[fruits[i],score]),question]
  };
}

export function makePrompt(type,topic,count,language,audience,amount=type==='popular'?5:0,hints='auto') {
  const header=promptHeader(type,amount), columns=header.split(';').length;
  const {rules,example}=promptSpec(type,amount,hints,language==='Tiếng Anh');
  return [
    'Tạo đúng '+count+' câu cho video “'+templates[type].label+'”. Chủ đề: '+topic.trim()+'. Đối tượng: '+audience.trim()+'. Viết toàn bộ nội dung bằng '+language+', giữ nguyên tên cột.',
    'Không đánh số, không lặp ý. Câu hỏi tối đa 100 ký tự, mỗi đáp án tối đa 40 ký tự. Lời đọc ngắn, tự nhiên, viết số thành chữ. Không tiết lộ đáp án trong lời hỏi.',
    ...rules,
    '',
    'ĐỊNH DẠNG BẮT BUỘC',
    'Chỉ trả về một khối mã csv duy nhất. Không lời dẫn, giải thích, bảng Markdown, dòng trống hoặc tổng kết.',
    'Trong khối mã phải có đúng '+(Number(count)+1)+' dòng: một dòng tiêu đề và '+count+' dòng dữ liệu. Mỗi dòng đúng '+columns+' cột, ngăn bởi đúng '+(columns-1)+' dấu chấm phẩy (;). Không thêm dấu phân cách ở cuối.',
    'Không dùng dấu chấm phẩy, dấu ngoặc kép, tab hoặc xuống dòng bên trong ô. Điền đủ mọi ô trừ các ô hình không dùng. Không ghi null, N/A hay dấu gạch thay ô trống.',
    'Ví dụ một dòng minh họa cấu trúc, không chép vào kết quả:',
    example.join(';'),
    'Trước khi trả lời, tự đếm dòng và dấu phân cách, đối chiếu từng giá trị với tên cột và sửa mọi lỗi. Không in bước kiểm tra.',
    'Dòng đầu tiên trong khối mã phải giống hệt dòng sau:',
    header
  ].join('\n');
}

// Extra checks only for a copied prompt. Manual spreadsheet imports retain their flexible columns.
export function promptErrors(rows,type,{count,amount,hints}) {
  const header=promptHeader(type,amount), cols=header.split(';'), errors=[];
  if(rows[0]?.join(';')!==header || rows[0].length!==cols.length)
    return ['Dòng đầu không khớp prompt. Cần: '+header];
  if(rows.length-1!==count) errors.push('Prompt yêu cầu '+count+' câu, nhận được '+(rows.length-1)+'.');
  rows.slice(1).forEach((row,i)=>{
    const fail=message=>errors.push('Dòng '+(i+2)+': '+message);
    if(row.length!==cols.length) return fail('Cần '+cols.length+' cột, nhận được '+row.length+'. Kiểm tra dấu chấm phẩy.');
    const empty=cols.find((key,j)=>!row[j]&&!key.startsWith('hinh_'));
    if(empty) return fail('Thiếu '+empty+'.');
    const get=key=>row[cols.indexOf(key)];
    if(type==='classic'){
      if(!/^[ABCD]$/.test(get('dap_an'))) return fail('dap_an phải là A, B, C hoặc D.');
      if(new Set(row.slice(1,5).map(v=>v.toLowerCase())).size!==4) return fail('Lựa chọn bị trùng.');
    }
    if(type==='word'||type==='guess'){
      const n=cols.filter((key,j)=>key.startsWith('hinh_')&&row[j]).length;
      if(!n || (amount && n!==amount)) return fail('Cần '+(amount||'1–4')+' từ khóa hình.');
      if(!/^[1-4]$/.test(get('do_kho'))) return fail('do_kho phải từ 1 đến 4.');
      if(type==='word'){
        const expected=hints==='auto'?4-Number(get('do_kho')):Number(hints);
        const raw=get('vi_tri_goi_y');
        if(expected===0?raw!=='0':!/^\d+( \d+)*$/.test(raw)||raw.split(' ').length!==expected)
          return fail(expected?'Cần mở sẵn '+expected+' chữ.':'Ghi 0 để ẩn hết chữ.');
      }
    }
  });
  return errors;
}
