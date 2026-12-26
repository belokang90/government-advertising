import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {FileBlob,SpreadsheetFile} from '@oai/artifact-tool';
const root=fileURLToPath(new URL('..',import.meta.url));
const inPath=process.argv[2]??path.join(root,'docs/data/newspaper-summary.xlsx'),outPath=process.argv[3]??path.join(root,'docs/data/newspaper-summary-enriched.xlsx');
const w=await SpreadsheetFile.importXlsx(await FileBlob.load(inPath));
const s=w.worksheets.getItem('행별 조정');
const rows=JSON.parse(await fs.readFile((process.argv[4]??path.join(root,'adjustment_rows.json')),'utf8'));
const old=s.getRange('A2:D696').values;
for(let i=0;i<rows.length;i++){if(old[i][0]!==rows[i][0]||old[i][1]!==rows[i][1]||old[i][3]!==rows[i][5]||(old[i][2]??'집계 제외')!==rows[i][4])throw Error('row mismatch '+i);}
s.getRange('A1:I696').values=[['연도','원본 행','원본 매체명','매체구분','최종 귀속 매체','집계 처리','처리 사유','원본 광고명','광고비(원)'],...rows];
s.getRange('A1:I1').format={fill:'#12685B',font:{name:'Calibri',size:11,bold:true,color:'#FFFFFF'},wrapText:true,verticalAlignment:'center',rowHeight:30};
for(let i=0;i<9;i++){const c=String.fromCharCode(65+i);s.getRange(c+'1:'+c+'696').format.columnWidthPx=[76,96,184,99,162,96,430,480,117][i];}
s.getRange('A2:I696').format.verticalAlignment='center';
s.getRange('G2:H696').format.wrapText=true;
s.getRange('I2:I696').format.numberFormat='#,##0';
s.getRange('A2:B696').format.horizontalAlignment='right';
s.getRange('I2:I696').format.horizontalAlignment='right';
s.getRange('A2:I696').format.rowHeight=24;
for(let i=0;i<rows.length;i++){let text=String(rows[i][7]??'');if(text.length>45){s.getRange('A'+(i+2)+':I'+(i+2)).format.rowHeight=Math.min(80,Math.max(30,Math.ceil(text.length/38)*15));}}
for(let i=0;i<rows.length;i++){if(rows[i][5]==='제외'){s.getRange('F'+(i+2)).format.font.color='#A34E36';}}
s.freezePanes.freezeRows(1);
const info=w.worksheets.getItem('자료 안내');
if(info.getRange('A10').values[0][0]!=='행별 조정')throw Error('info sheet mismatch');
info.getRange('B10').values=[['695개 행의 기존 귀속·제외 판정을 원본 매체명·매체구분·광고명으로 대조했습니다. 포함 574건, 제외 121건(인터넷 93, 해외 17, 인쇄 11). 처리 사유는 원자료와 기존 분류 기준에 따라 표시했습니다.']];
info.getRange('B10').format.wrapText=true;info.getRange('A10:B10').format.rowHeight=57;
w.recalculate();
const check=await w.inspect({kind:'table',range:"행별 조정!A1:I6",include:"values,formulas",tableMaxRows:6,tableMaxCols:9});console.log(check.ndjson);
const image=await w.render({sheetName:'행별 조정',range:'A1:I8',scale:1,format:'png'});
await fs.writeFile(path.join(root,'adjustment-preview.png'),new Uint8Array(await image.arrayBuffer()));
await (await SpreadsheetFile.exportXlsx(w)).save(outPath);
