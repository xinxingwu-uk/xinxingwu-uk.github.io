// COS533 Lab 12 | Can two badges match?
// For each badge x from 0 through the upper bound, compute the label 3x mod 15. Return the first pair sharing a label, or null. Then justify the corrected claim in words.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: unique, pair, label.

function solve({limit}) {
  const seen=new Map();
  for (let x=0; x<=limit; x++) {
    const label=todo("Take the remainder of three times x modulo 15.");
    if (seen.has(label)) {
      const pair=todo("Return an array containing the earlier badge and x.");
      return {unique:false,pair,label};
    }
    seen.set(label,x);
  }
  return {unique:true,pair:null,label:null};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}
