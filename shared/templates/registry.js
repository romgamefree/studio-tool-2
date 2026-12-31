import { avoidHeader } from './avoid.js';
import { emojiHeader, guessHeader, wordHeader, videoHeader } from './guess.js';
export const templates = {
  emoji: {label:'Nhìn emoji đoán đáp án',header:emojiHeader},
  guess: {label:'Đoán qua hình ảnh', header:guessHeader},
  video: {label:'Nhìn video đoán đáp án',header:videoHeader},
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
    else questions.push(make({text,ask,options,scores},index));
  });
  return {questions,errors};
}

export const factColumns=['kien_thuc','tim_video',...Array.from({length:5},(_,i)=>'tim_anh_'+(i+1))];

export function promptHeader(type,amount=5,facts=false,slideCount=3) {
  if(facts) return [promptHeader(type,amount),...factColumns.slice(0,2+slideCount)].join(';');
  if(type!=='popular') return templates[type].header;
  return templates.popular.header.split(';').slice(0,1+2*amount).join(';')+';loi_doc_cau_hoi';
}

// Start with two clues so even a one-question batch exercises the mixed format.
export const mixedPictures=[2,3,4,1];
function pictureSpec(word,amount,hints,en) {
  const n=amount||mixedPictures[0];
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
    ...(amount?['Tất cả các câu đều phải dùng đúng '+amount+' hình.']:[]),
    'Một hình mô tả trực tiếp đáp án. Với nhiều hình, mỗi hình là một manh mối độc lập cho một phần của từ, cụm từ hoặc thành ngữ. Ghép theo thứ tự ra đáp án. Nếu chủ đề hẹp, mở rộng thành cụm từ liên quan thay vì giảm số hình.',
    'hinh_1 đến hinh_4: mỗi ô là một từ khóa tìm ảnh cụ thể, không URL. Điền liên tiếp từ trái sang phải. Ô hình không dùng phải trống hoàn toàn, vẫn giữ đủ dấu phân cách.',
    'loi_doc_cau_hoi chỉ mời đoán, không đọc từ khóa. loi_doc_dap_an công bố đúng dap_an.'
  ];
  if(word) rules.push('vi_tri_goi_y: '+rule+' Chỉ ghi 0 nếu không mở chữ nào. Nếu có gợi ý, ghi các vị trí khác nhau theo thứ tự tăng dần, cách nhau bằng một dấu cách, không dùng dấu phẩy. Đếm từ 1, bỏ qua khoảng trắng, mỗi chữ có dấu tính một ô. Chỉ dùng chữ cái và khoảng trắng trong đáp án. Kiểm tra từng vị trí không vượt số chữ và luôn còn ít nhất một ô chưa mở.');
  return {rules,example};
}

function promptSpec(type,amount,hints,en,count) {
  if(type==='emoji'){
    const n=amount||mixedPictures[0];
    const {example,rules}=pictureSpec(false,n,hints,en);
    const icons=(en?[['🐘'],['☀️','🌻'],['☀️','🌻','🌱'],['🌧️','🏹','🧈','🪰']]:[['🐘'],['🐟','🐴'],['🚲','🔋','⚡'],['👤','🐘','🔚','🐭']])[n-1];
    if(n===1 && !en){ example[0]='Voi'; example[7]='Đó là con voi!'; }
    example.splice(2,n,...icons);
    return {example,rules:[rules[0],
      'Ghép các emoji theo thứ tự để gợi ra đáp án rõ ràng, dễ suy luận. Mỗi ô từ emoji_1 đến emoji_4 chỉ ghi đúng một emoji Unicode phổ biến, không chữ, không URL hoặc dấu cộng. Điền liên tiếp từ trái sang phải, giữ trống ô không dùng.',
      amount?'Mỗi câu dùng đúng '+n+' emoji.':'BẮT BUỘC TRỘN: Lặp chu kỳ 2 → 3 → 4 → 1 emoji từ câu đầu. Số emoji từng câu: '+Array.from({length:Math.min(500,Number(count))},(_,i)=>mixedPictures[i%4]).join(', ')+'. Không tính ảnh kiến thức.',
      rules.at(-1)]};
  }
  if(type==='guess'||type==='word') return pictureSpec(type==='word',amount,hints,en);
  if(type==='video') return {
    rules:[
      'Mỗi câu cho người xem đoán một chủ thể qua một đoạn phim ngắn. dap_an là tên ngắn, cụ thể, dễ nhận diện từ chuyển động hoặc đặc điểm nhìn thấy, không lặp. do_kho chỉ ghi số nguyên từ 1 đến 4, xếp từ dễ đến khó.',
      'video_goi_y là cụm từ tiếng Anh 2–10 từ tìm cảnh quay thật, gồm chủ thể, hành động và bối cảnh. Không URL, không tên trang web. Chọn cảnh nhận diện được khi tắt âm thanh, không cần phụ đề. Đây là clip để đoán, khác tim_video minh họa kiến thức sau đáp án nếu có.',
      'loi_doc_cau_hoi chỉ mời người xem quan sát, không đọc từ khóa hoặc tiết lộ đáp án. loi_doc_dap_an công bố đúng tên ở dap_an.'
    ],
    example:en?['Elephant',1,'elephant walking across savanna','Which animal is this?','It is an elephant!']:
      ['Voi',1,'elephant walking across savanna','Đây là con vật nào?','Đó là con voi!']
  };
  if(type==='classic') return {
    rules:[
      'Tăng dần độ khó. Chỉ dùng câu hỏi có một đáp án đúng chắc chắn, tránh câu mơ hồ, thông tin dễ thay đổi hoặc chưa kiểm chứng.',
      'Điền đủ a, b, c, d với 4 lựa chọn khác nhau, không thêm tiền tố A., B., C., D. dap_an chỉ ghi một chữ in hoa A, B, C hoặc D tương ứng. Phân bố đáp án đúng cân đối.',
      'Chú ý thứ tự hai cột lời đọc: loi_doc_dap_an công bố nội dung lựa chọn đúng, sau đó loi_doc_cau_hoi chỉ đọc câu hỏi.'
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
      'Đặt câu hỏi mở về đời sống. Mỗi câu có đúng '+amount+' đáp án khác nhau. Điền lần lượt từng cặp dap_an_i và diem_i, không bỏ trống. loi_doc_cau_hoi chỉ đọc câu hỏi.',
      'Điểm mô phỏng, không tuyên bố đã khảo sát. Chỉ ghi số nguyên dương, không kèm % hay đơn vị. Xếp giảm dần. Cộng lại từng dòng, sửa cho tổng đúng 100.'
    ],
    example:[question,...scores.flatMap((score,i)=>[fruits[i],score]),question]
  };
}

export function makePrompt(type,topic,count,language,audience,amount=type==='popular'?5:0,hints='auto',facts=false,slideCount=3) {
  const header=promptHeader(type,amount,facts,slideCount), columns=header.split(';').length;
  const {rules,example}=promptSpec(type,amount,hints,language==='Tiếng Anh',count);
  if((type==='guess'||type==='word') && !amount){
    const sequence=Array.from({length:Math.min(500,Number(count))},(_,i)=>mixedPictures[i%4]);
    rules.push(
      'BẮT BUỘC TRỘN HÌNH: không tự chọn số hình. Không tính dòng tiêu đề. Lặp chu kỳ 2 → 3 → 4 → 1, dừng ngay khi đủ câu.',
      'Số ô hinh có nội dung ở '+Math.min(12,sequence.length)+' câu đầu theo thứ tự: '+sequence.slice(0,12).join(', ')+'. Tổng cộng phải có '+sequence.reduce((a,b)=>a+b,0)+' từ khóa hình gợi ý.',
      'Cấu trúc riêng của bốn ô hinh_1;hinh_2;hinh_3;hinh_4: hai hình = Con cá;Con ngựa;; | ba hình = Chiếc xe;Bàn chân đạp;Tia điện; | bốn hình = Cái đầu;Con voi;Cái đuôi;Con chuột | một hình = Con voi;;; . Không ghi dấu | vào CSV. Kiểm tra từng dòng trước khi trả lời. Không tính ảnh kiến thức.'
    );
  }
  if(facts){
    rules.push('Sau các cột trên, thêm kien_thuc: một sự thật đáng nhớ liên quan trực tiếp đến đáp án hoặc chủ đề câu hỏi. Dùng thông tin chắc chắn, không suy đoán, không nhắc lại đáp án đơn thuần. Viết câu ngắn dễ đọc trong 4–7 giây, tối đa 160 ký tự.');
    const en=language==='Tiếng Anh';
    const pictureFacts=en?['Elephants use their trunks to smell and grasp objects.','A sunflower head contains many tiny flowers.','Sunflower seeds can be pressed to make oil.','Butterfly wings are covered in tiny scales.']:
      ['Voi dùng vòi để ngửi và cầm nắm đồ vật.','Cá ngựa đực mang trứng trong túi ấp và sinh con.','Xe đạp điện dùng động cơ điện để hỗ trợ chuyển động.','Đầu voi đuôi chuột chỉ việc khởi đầu rầm rộ nhưng kết thúc sơ sài.'];
    const fact={
      video:en?'Elephants can use their trunks to pick up small objects.':'Voi có thể dùng đầu vòi để nhặt những vật nhỏ.',
      classic:en?'Tokyo was once called Edo.':'Tokyo từng có tên là Edo.',
      avoid:en?'Waves move sand along the shore.':'Càng lên cao, áp suất không khí càng giảm.',
      popular:en?'Bananas are botanically berries.':'Theo thực vật học, chuối là một loại quả mọng.'
    };
    rules.push(
      'tim_video: một cụm từ tiếng Anh tìm cảnh quay thực tế dài 4–7 giây minh họa kiến thức, nêu rõ chủ thể, hành động và bối cảnh.',
      'tim_anh_1 đến tim_anh_'+slideCount+': điền đủ '+slideCount+' cụm từ tiếng Anh khác nhau theo trình tự trình chiếu. Mỗi cụm tự đủ nghĩa, có chủ thể cụ thể. Thay đổi góc nhìn từ toàn cảnh đến chi tiết liên quan đến kiến thức.',
      'Các từ khóa này chỉ dùng tìm tư liệu sau đáp án, không thay thế hình đố. Mỗi ô 2–10 từ, tối đa 120 ký tự. Không URL, hashtag, tên trang web hoặc danh sách từ khóa. Không đọc từ khóa thành tiếng.'
    );
    const subjects={
      video:'African elephant',classic:'Tokyo Japan',avoid:en?'ocean beach':'mountain summit',popular:'banana plant'
    };
    const subject=subjects[type]??(en?['African elephant','sunflower field','sunflower seeds','butterfly wings']:
      ['forest elephant','male seahorse','electric bicycle','elephant and mouse'])[(amount||2)-1];
    const examples={
      'ocean beach':['ocean waves washing sand along shoreline','sandy beach aerial view','shoreline breaking waves','beach wet sand ripples','wave foam sand close up','beach sandbar aerial view'],
      'mountain summit':['hikers climbing mountain summit','mountain range aerial view','steep mountain hiking trail','high altitude mountain camp','mountaineer oxygen mask','mountain summit above clouds'],
      'African elephant':['African elephant drinking with trunk','African elephant herd','elephant trunk raised','elephant trunk smelling grass','elephant trunk holding branch','elephant trunk tip close up'],
      'forest elephant':['forest elephant picking up branches','forest elephant habitat','forest elephant head','elephant trunk smelling leaves','elephant trunk gripping branch','elephant trunk close up'],
      'sunflower field':['bee pollinating sunflower macro','sunflower field summer','single sunflower head','sunflower petals close up','sunflower disc florets macro','sunflower pollen bee'],
      'sunflower seeds':['sunflower oil cold pressing machine','sunflower farm','ripe sunflower seeds','shelled sunflower kernels','sunflower seed oil press','sunflower oil bottle'],
      'butterfly wings':['butterfly slowly opening wings','butterfly on flower','butterfly wings overhead','butterfly wing pattern','butterfly wing scales macro','butterfly wing scales microscope'],
      'electric bicycle':['electric bike pedaling uphill','electric bicycle side view','electric bicycle pedals','electric bicycle hub motor','electric bike battery','electric bicycle handlebar display'],
      'elephant and mouse':['elephant walking through grass','elephant full body','elephant head close up','elephant mouse size comparison','small mouse side view','mouse tail close up'],
      'Tokyo Japan':['Tokyo streets day to night timelapse','Tokyo skyline Mount Fuji','Edo period Tokyo map','Edo castle ruins Tokyo','Tokyo Nihonbashi bridge','Tokyo modern street'],
      'male seahorse':['male seahorse giving birth underwater','seahorse underwater seagrass','male seahorse side view','seahorse brood pouch close up','pregnant male seahorse','newborn seahorse fry'],
      'banana plant':['banana fruit growing timelapse','banana plantation','banana plant flowers','young green banana bunch','ripe bananas','banana fruit cross section']
    };
    const media=examples[subject];
    example.push(fact[type]??pictureFacts[(amount||2)-1],...media.slice(0,slideCount+1));
  }
  return [
    'Tạo đúng '+count+' câu cho video “'+templates[type].label+'”. Chủ đề: '+topic.trim()+'. Đối tượng: '+audience.trim()+'. Viết nội dung hiển thị và lời đọc bằng '+language+', giữ nguyên tên cột.',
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
export function promptErrors(rows,type,{count,amount,hints,facts,slideCount=3}) {
  const header=promptHeader(type,amount,facts,slideCount), cols=header.split(';'), errors=[];
  if(rows[0]?.join(';')!==header || rows[0].length!==cols.length)
    return ['Dòng đầu không khớp prompt. Cần: '+header];
  if(rows.length-1!==count) errors.push('Prompt yêu cầu '+count+' câu, nhận được '+(rows.length-1)+'.');
  rows.slice(1).forEach((row,i)=>{
    const fail=message=>errors.push('Dòng '+(i+2)+': '+message);
    if(row.length!==cols.length) return fail('Cần '+cols.length+' cột, nhận được '+row.length+'. Kiểm tra dấu chấm phẩy.');
    const empty=cols.find((key,j)=>!row[j]&&!key.startsWith('hinh_')&&!key.startsWith('emoji_'));
    if(empty) return fail('Thiếu '+empty+'.');
    const get=key=>row[cols.indexOf(key)];
    if(facts){
      const terms=factColumns.slice(1,2+slideCount).map(get);
      if(terms.some(v=>v.length>120 || /https?:|www\.|^#|^(?:null|n\/a|-)$/i.test(v))) return fail('Cần từ khóa tìm tư liệu, không ghi URL hoặc ký hiệu thay thế.');
      if(terms.some(v=>v.split(/\s+/).length<2 || v.split(/\s+/).length>10)) return fail('Mỗi từ khóa tìm tư liệu cần 2–10 từ.');
      if(new Set(terms.slice(1).map(v=>v.toLowerCase().replace(/\s+/g,' '))).size!==slideCount) return fail('Từ khóa ảnh kiến thức bị trùng.');
    }
    if(type==='emoji'){
      const n=row.slice(2,6).filter(Boolean).length, required=amount||mixedPictures[i%4];
      if(n!==required) return fail('Cần '+required+' emoji, nhận được '+n+'.');
      if(!/^[1-4]$/.test(get('do_kho'))) return fail('do_kho phải từ 1 đến 4.');
    }
    if(type==='video'){
      const query=get('video_goi_y'), n=query.split(/\s+/).length;
      if(n<2 || n>10 || /https?:|www\./i.test(query)) return fail('video_goi_y cần 2–10 từ, không dùng URL.');
      if(!/^[1-4]$/.test(get('do_kho'))) return fail('do_kho phải từ 1 đến 4.');
    }
    if(type==='classic'){
      if(!/^[ABCD]$/.test(get('dap_an'))) return fail('dap_an phải là A, B, C hoặc D.');
      if(new Set(row.slice(1,5).map(v=>v.toLowerCase())).size!==4) return fail('Lựa chọn bị trùng.');
    }
    if(type==='word'||type==='guess'){
      const n=cols.filter((key,j)=>key.startsWith('hinh_')&&row[j]).length;
      const required=amount||mixedPictures[i%mixedPictures.length];
      if(n!==required) return fail('Cần '+required+' từ khóa hình, nhận được '+n+'. Điền lần lượt từ hinh_1.');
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
