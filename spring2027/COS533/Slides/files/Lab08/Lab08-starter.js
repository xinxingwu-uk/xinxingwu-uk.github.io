// COS533 Lab 08 | The museum label
// Sort the supplied candidates from highest to lowest score. A question mark matches any single letter. Find the first word that fits every position, or return null.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: top, supported.

function solve({pattern,port,post,past}) {
  const candidates=[["PORT",port],["POST",post],["PAST",past]];
  candidates.sort((a,b)=>todo("Subtract the first score from the second for descending order."));
  const matches=word=>[...pattern].every((c,i)=>todo("Allow a question mark or the letter at position i."));
  const found=candidates.find(([word])=>matches(word));
  return {top:candidates[0][0],supported:found ? found[0] : null};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
