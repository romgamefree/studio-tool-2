import { guessHeader } from './guess.js';
export const templates = {
  guess: {label:'Đoán qua hình ảnh', header:guessHeader},
  classic: { label: 'Trắc nghiệm', header: 'cau_hoi;a;b;c;d;dap_an;loi_doc_dap_an;loi_doc_cau_hoi' },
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

export function makePrompt(type,topic,count,language,audience,amount) {
  if (type==='guess') return `Tạo đúng ${count} câu nhìn ảnh đoán tên bằng ${language}, chủ đề ${topic}, cho ${audience}. Chọn đối tượng có thể nhận ra từ một hình duy nhất, tên chính xác, không trùng nhau, không đánh số. Mỗi dòng gồm tên đáp án ngắn, độ khó từ 1 đến 4 (dễ đến cực khó, tăng dần), lời hỏi ngắn không tiết lộ đáp án, lời công bố đáp án tự nhiên. Không thêm URL ảnh. Chỉ trả một khối code CSV, mỗi dòng đúng 4 cột, không có dấu chấm phẩy hay xuống dòng trong ô. Dòng đầu:
${guessHeader}`;
  const popular = type==='popular';
  const header = popular ? templates.popular.header.split(';').slice(0,1+2*amount).join(';')+';loi_doc_cau_hoi' : templates.classic.header;
  return `Tạo đúng ${count} câu đố video bằng ${language} về ${topic}, dành cho ${audience}. Mở đầu hấp dẫn, không lặp ý, câu hỏi dưới 90 ký tự, đáp án dưới 25 ký tự, không đánh số.
${popular ? 'Đặt câu hỏi mở về đời sống. Mỗi câu có '+amount+' đáp án khác biệt, tự nhiên, xếp theo điểm phổ biến giảm dần. Dùng điểm mô phỏng, không tuyên bố đã khảo sát. Điểm nguyên dương, tổng mỗi dòng đúng 100.' : 'Tăng dần độ khó. Mỗi câu có 4 lựa chọn khác nhau, chỉ một đáp án đúng đã kiểm chứng. Cột dap_an chỉ ghi A/B/C/D, phân bố đều. loi_doc_dap_an công bố đúng đáp án một cách tự nhiên.'}
loi_doc_cau_hoi chỉ đọc câu hỏi, viết số thành chữ. Chỉ trả một khối code CSV, mỗi dòng một câu, không dùng dấu chấm phẩy, dấu ngoặc kép hay xuống dòng trong ô. Kiểm tra từng dòng đủ ${header.split(';').length} cột. Dòng đầu chính xác:
${header}`;
}
