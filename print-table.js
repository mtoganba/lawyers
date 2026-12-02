// A shared logical grid for Word, HTML preview and PDF, including merged cells.
export function tableGrid(block){
 const raw=block.tableRows||[{header:true,cells:block.columns},...block.rows.map(cells=>({cells}))];
 const occupied=Array(block.widths.length).fill(-1);
 return raw.map((row,index)=>{
  let column=0;
  const cells=row.cells.map(value=>{
   while(occupied[column]>=index)column++;
   const cell=typeof value==='object'?{...value}:{text:String(value??'')};
   cell.column=column;cell.span||=1;cell.rowSpan||=1;
   for(let c=column;c<column+cell.span;c++)occupied[c]=index+cell.rowSpan-1;
   column+=cell.span;
   return cell;
  });
  return {...row,cells};
 });
}
